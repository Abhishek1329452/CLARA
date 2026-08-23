import { ExtractedMedicalEntities } from './medicalEntityExtractor.js';
import ClinicalTrialsService from './clinicalTrialsService.js';
import GeminiService from './geminiService.js';
import type { ClinicalTrial } from '../types/index.js';

export interface TrialMatchCriterion {
  criterion: string;
  patient_value: string;
  match_status: 'meets' | 'does_not_meet' | 'insufficient_data';
  confidence: number;
  reasoning: string;
}

export interface TrialMatchResult {
  trial: ClinicalTrial;
  overall_match_score: number;
  eligibility_status: 'eligible' | 'potentially_eligible' | 'not_eligible' | 'insufficient_data';
  met_criteria: TrialMatchCriterion[];
  unmet_criteria: TrialMatchCriterion[];
  missing_data: string[];
  recommendations: string[];
  ai_explanation: string;
}

export interface PatientTrialProfile {
  entities: ExtractedMedicalEntities;
  search_keywords: string[];
  primary_conditions: string[];
  key_biomarkers: string[];
  eligibility_summary: string;
}

export class TrialMatchingService {

  static async createPatientProfile(entities: ExtractedMedicalEntities): Promise<PatientTrialProfile> {
    console.log('👤 Creating patient trial profile...');

    // Extract search keywords from medical entities
    const searchKeywords = this.extractSearchKeywords(entities);
    const primaryConditions = this.extractPrimaryConditions(entities);
    const keyBiomarkers = this.extractKeyBiomarkers(entities);

    // Generate eligibility summary
    const eligibilitySummary = await this.generateEligibilitySummary(entities);

    return {
      entities,
      search_keywords: searchKeywords,
      primary_conditions: primaryConditions,
      key_biomarkers: keyBiomarkers,
      eligibility_summary: eligibilitySummary
    };
  }

  static async findMatchingTrials(
    patientProfile: PatientTrialProfile,
    maxResults: number = 10
  ): Promise<TrialMatchResult[]> {
    console.log('🔍 Finding matching clinical trials...');

    try {
      // Build search query from patient profile
      const searchQuery = this.buildSearchQuery(patientProfile);

      // Search for trials
      const searchResult = await ClinicalTrialsService.searchTrials({
        query: searchQuery,
        filters: {
          status: 'RECRUITING',
          condition: patientProfile.primary_conditions[0],
        },
        limit: maxResults * 3 // Get more results to filter and rank
      });

      if (searchResult.trials.length === 0) {
        console.log('No trials found for search criteria');
        return [];
      }

      // Analyze each trial for matching
      const matchingPromises = searchResult.trials.slice(0, maxResults * 2).map(trial =>
        this.analyzeTrialMatch(patientProfile, trial)
      );

      const allMatches = await Promise.allSettled(matchingPromises);

      // Filter successful matches and sort by score
      const validMatches = allMatches
        .filter((result): result is PromiseFulfilledResult<TrialMatchResult> =>
          result.status === 'fulfilled' && result.value !== null
        )
        .map(result => result.value)
        .filter(match => match.overall_match_score > 20) // Minimum viable match score
        .sort((a, b) => b.overall_match_score - a.overall_match_score)
        .slice(0, maxResults);

      console.log(`✅ Found ${validMatches.length} matching trials`);
      return validMatches;

    } catch (error) {
      console.error('Error finding matching trials:', error);
      return [];
    }
  }

  private static async analyzeTrialMatch(
    patientProfile: PatientTrialProfile,
    trial: ClinicalTrial
  ): Promise<TrialMatchResult> {
    try {
      // Use AI to analyze the match
      const matchAnalysis = await this.performAIMatchAnalysis(patientProfile, trial);

      // Calculate detailed matching criteria
      const detailedMatch = await this.calculateDetailedMatch(patientProfile, trial, matchAnalysis);

      // Generate recommendations
      const recommendations = this.generateRecommendations(detailedMatch, patientProfile);

      return {
        trial,
        overall_match_score: detailedMatch.overall_score,
        eligibility_status: detailedMatch.eligibility_status,
        met_criteria: detailedMatch.met_criteria,
        unmet_criteria: detailedMatch.unmet_criteria,
        missing_data: detailedMatch.missing_data,
        recommendations,
        ai_explanation: matchAnalysis.explanation
      };

    } catch (error) {
      console.error(`Error analyzing trial ${trial.nct_id}:`, error);

      // Return minimal match result
      return {
        trial,
        overall_match_score: 0,
        eligibility_status: 'insufficient_data',
        met_criteria: [],
        unmet_criteria: [],
        missing_data: ['Unable to analyze trial eligibility'],
        recommendations: ['Manual review recommended'],
        ai_explanation: 'Analysis failed - manual review needed'
      };
    }
  }

  private static async performAIMatchAnalysis(
    patientProfile: PatientTrialProfile,
    trial: ClinicalTrial
  ): Promise<{ score: number; eligibility: string; explanation: string; criteria_analysis: any[] }> {
    const analysisPrompt = `
You are a clinical trial matching expert. Analyze how well this patient matches the given clinical trial.

PATIENT PROFILE:
Primary Diagnosis: ${patientProfile.entities.clinical_status.primary_diagnosis || 'Not specified'}
Age: ${patientProfile.entities.demographics.age || 'Not specified'}
Gender: ${patientProfile.entities.demographics.gender || 'Not specified'}
Disease Stage: ${patientProfile.entities.clinical_status.disease_stage || 'Not specified'}
ECOG Score: ${patientProfile.entities.clinical_status.ecog_score || 'Not specified'}
Biomarkers: ${patientProfile.key_biomarkers.join(', ') || 'None specified'}
Key Lab Results: ${patientProfile.entities.lab_results.map(lab => `${lab.test_name}: ${lab.value} ${lab.unit || ''}`).slice(0, 5).join(', ')}

CLINICAL TRIAL:
Title: ${trial.title}
NCT ID: ${trial.nct_id}
Conditions: ${trial.conditions.join(', ')}
Phase: ${trial.phase || 'Not specified'}
Status: ${trial.status}
Eligibility Criteria: ${trial.eligibility_criteria || 'Not available'}

Analyze the match and return JSON format:
{
  "overall_match_score": number (0-100),
  "eligibility_status": "eligible" | "potentially_eligible" | "not_eligible" | "insufficient_data",
  "explanation": "detailed explanation of why patient matches or doesn't match",
  "criteria_analysis": [
    {
      "criterion": "specific requirement",
      "patient_value": "patient's relevant value",
      "match_status": "meets" | "does_not_meet" | "insufficient_data",
      "confidence": number (0-100),
      "reasoning": "why this criterion is met or not"
    }
  ],
  "key_matching_factors": ["factor1", "factor2"],
  "potential_barriers": ["barrier1", "barrier2"],
  "missing_information": ["info1", "info2"]
}

Focus on:
- Age eligibility
- Disease type and stage matching
- Performance status requirements
- Biomarker requirements
- Previous treatment history
- Laboratory value requirements

Return only valid JSON.`;

    try {
      const result = await GeminiService.generateContent(analysisPrompt);

      if (!result.success) {
        throw new Error('AI analysis failed');
      }

      let cleanedText = result.result
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();

      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cleanedText = jsonMatch[0];
      }

      const analysis = JSON.parse(cleanedText);

      return {
        score: Math.min(100, Math.max(0, analysis.overall_match_score || 0)),
        eligibility: analysis.eligibility_status || 'insufficient_data',
        explanation: analysis.explanation || 'No explanation provided',
        criteria_analysis: analysis.criteria_analysis || []
      };

    } catch (error) {
      console.error('AI match analysis failed:', error);
      return {
        score: 0,
        eligibility: 'insufficient_data',
        explanation: 'Analysis could not be completed',
        criteria_analysis: []
      };
    }
  }

  private static async calculateDetailedMatch(
    patientProfile: PatientTrialProfile,
    trial: ClinicalTrial,
    aiAnalysis: any
  ) {
    const metCriteria: TrialMatchCriterion[] = [];
    const unmetCriteria: TrialMatchCriterion[] = [];
    const missingData: string[] = [];

    // Process AI analysis results
    if (aiAnalysis.criteria_analysis) {
      for (const criterion of aiAnalysis.criteria_analysis) {
        const matchCriterion: TrialMatchCriterion = {
          criterion: criterion.criterion,
          patient_value: criterion.patient_value || 'Not available',
          match_status: criterion.match_status || 'insufficient_data',
          confidence: criterion.confidence || 50,
          reasoning: criterion.reasoning || 'No reasoning provided'
        };

        if (matchCriterion.match_status === 'meets') {
          metCriteria.push(matchCriterion);
        } else if (matchCriterion.match_status === 'does_not_meet') {
          unmetCriteria.push(matchCriterion);
        } else {
          missingData.push(matchCriterion.criterion);
        }
      }
    }

    // Add basic demographic matching
    if (patientProfile.entities.demographics.age) {
      metCriteria.push({
        criterion: 'Age requirement',
        patient_value: `${patientProfile.entities.demographics.age} years`,
        match_status: 'meets',
        confidence: 95,
        reasoning: 'Age information available'
      });
    } else {
      missingData.push('Patient age');
    }

    // Calculate overall eligibility status
    const eligibilityStatus = this.determineEligibilityStatus(
      aiAnalysis.eligibility,
      metCriteria.length,
      unmetCriteria.length,
      missingData.length
    );

    return {
      overall_score: aiAnalysis.score,
      eligibility_status: eligibilityStatus,
      met_criteria: metCriteria,
      unmet_criteria: unmetCriteria,
      missing_data: missingData
    };
  }

  private static determineEligibilityStatus(
    aiEligibility: string,
    metCount: number,
    unmetCount: number,
    missingCount: number
  ): 'eligible' | 'potentially_eligible' | 'not_eligible' | 'insufficient_data' {
    if (unmetCount > 2) return 'not_eligible';
    if (missingCount > 3) return 'insufficient_data';
    if (aiEligibility === 'eligible' && metCount >= 3) return 'eligible';
    if (metCount > unmetCount) return 'potentially_eligible';
    return 'insufficient_data';
  }

  private static generateRecommendations(
    matchResult: any,
    patientProfile: PatientTrialProfile
  ): string[] {
    const recommendations: string[] = [];

    if (matchResult.eligibility_status === 'eligible') {
      recommendations.push('Highly recommended - contact trial coordinator immediately');
      recommendations.push('Prepare medical records for screening appointment');
    } else if (matchResult.eligibility_status === 'potentially_eligible') {
      recommendations.push('Discuss with oncologist - may be eligible with additional testing');
      recommendations.push('Consider getting updated lab work and imaging');
    } else if (matchResult.missing_data.length > 0) {
      recommendations.push('Additional medical information needed for accurate matching');
      recommendations.push(`Missing: ${matchResult.missing_data.slice(0, 3).join(', ')}`);
    } else {
      recommendations.push('May not meet current eligibility criteria');
      recommendations.push('Keep monitoring for similar trials with different requirements');
    }

    return recommendations;
  }

  // Helper methods for patient profile creation
  private static extractSearchKeywords(entities: ExtractedMedicalEntities): string[] {
    const keywords = new Set<string>();

    // Add primary diagnosis
    if (entities.clinical_status.primary_diagnosis) {
      keywords.add(entities.clinical_status.primary_diagnosis);
    }

    // Add biomarker names
    entities.biomarkers.forEach(bio => keywords.add(bio.name));

    // Add key conditions from medical history
    entities.medical_history.forEach(condition => {
      if (condition.length < 50) { // Avoid adding long descriptions
        keywords.add(condition);
      }
    });

    // Add medication indications
    entities.medications.forEach(med => {
      if (med.indication) keywords.add(med.indication);
    });

    return Array.from(keywords).slice(0, 10); // Limit to top 10
  }

  private static extractPrimaryConditions(entities: ExtractedMedicalEntities): string[] {
    const conditions: string[] = [];

    if (entities.clinical_status.primary_diagnosis) {
      conditions.push(entities.clinical_status.primary_diagnosis);
    }

    // Add conditions from medical history that look like diagnoses
    entities.medical_history.forEach(condition => {
      if (condition.toLowerCase().includes('cancer') ||
          condition.toLowerCase().includes('carcinoma') ||
          condition.toLowerCase().includes('sarcoma') ||
          condition.toLowerCase().includes('lymphoma')) {
        conditions.push(condition);
      }
    });

    return conditions.slice(0, 3);
  }

  private static extractKeyBiomarkers(entities: ExtractedMedicalEntities): string[] {
    return entities.biomarkers.map(bio =>
      bio.positive ? `${bio.name} positive` : `${bio.name} negative`
    );
  }

  private static async generateEligibilitySummary(entities: ExtractedMedicalEntities): Promise<string> {
    const summaryItems: string[] = [];

    if (entities.demographics.age) {
      summaryItems.push(`Age: ${entities.demographics.age} years`);
    }

    if (entities.demographics.gender) {
      summaryItems.push(`Gender: ${entities.demographics.gender}`);
    }

    if (entities.clinical_status.primary_diagnosis) {
      summaryItems.push(`Diagnosis: ${entities.clinical_status.primary_diagnosis}`);
    }

    if (entities.clinical_status.disease_stage) {
      summaryItems.push(`Stage: ${entities.clinical_status.disease_stage}`);
    }

    if (entities.clinical_status.ecog_score !== undefined) {
      summaryItems.push(`ECOG: ${entities.clinical_status.ecog_score}`);
    }

    if (entities.biomarkers.length > 0) {
      const biomarkerSummary = entities.biomarkers.slice(0, 3).map(bio =>
        `${bio.name}(${bio.result})`
      ).join(', ');
      summaryItems.push(`Key biomarkers: ${biomarkerSummary}`);
    }

    return summaryItems.join(' • ');
  }

  private static buildSearchQuery(patientProfile: PatientTrialProfile): string {
    const queryParts: string[] = [];

    // Add primary condition
    if (patientProfile.primary_conditions.length > 0) {
      queryParts.push(patientProfile.primary_conditions[0]);
    }

    // Add key biomarkers
    if (patientProfile.key_biomarkers.length > 0) {
      queryParts.push(patientProfile.key_biomarkers[0]);
    }

    // Add disease stage if available
    if (patientProfile.entities.clinical_status.disease_stage) {
      queryParts.push(patientProfile.entities.clinical_status.disease_stage);
    }

    return queryParts.join(' ').trim() || 'oncology';
  }
}

export default TrialMatchingService;