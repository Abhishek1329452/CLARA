import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from './supabaseAdmin.js';
import { ExtractedMedicalEntities } from './medicalEntityExtractor.js';
import type { EnhancedOCRResult } from './enhancedOCRService.js';

export interface TrialMatchCriterion {
  criterion: string;
  patient_value: string | null;
  trial_requirement: string;
  match_status: 'meets' | 'does_not_meet' | 'insufficient_data' | 'unknown';
  confidence_percentage: number;
  importance_weight: number; // 1-10 scale
  reasoning: string;
}

export interface ComprehensiveTrialMatch {
  trial: {
    nct_id: string;
    title: string;
    official_title: string;
    phase: string;
    status: string;
    conditions: string[];
    eligibility_criteria: string;
    locations: any[];
    sponsors: any[];
    interventions: any[];
    enrollment: number;
    structured_criteria: any;
    external_url: string;
  };
  match_score: number; // 0-100
  confidence_percentage: number; // 0-100
  eligibility_status: 'highly_eligible' | 'eligible' | 'potentially_eligible' | 'likely_ineligible' | 'ineligible' | 'insufficient_data';
  risk_factors: {
    overall_risk_level: 'low' | 'moderate' | 'high';
    specific_risks: string[];
    risk_mitigation_strategies: string[];
    contraindications: string[];
  };
  detailed_criteria_analysis: {
    met_criteria: TrialMatchCriterion[];
    unmet_criteria: TrialMatchCriterion[];
    unclear_criteria: TrialMatchCriterion[];
    critical_missing_data: string[];
  };
  potential_benefits: string[];
  geographic_accessibility: {
    nearest_location: string | null;
    distance_estimate: string | null;
    accessibility_score: number; // 0-100
  };
  trial_characteristics: {
    phase_implications: string;
    expected_duration: string;
    visit_frequency: string;
    invasiveness_level: 'minimal' | 'moderate' | 'high';
  };
  recommendations: {
    next_steps: string[];
    questions_for_doctor: string[];
    additional_tests_needed: string[];
    timeline_recommendations: string;
  };
  ai_explanation: string;
  last_updated: string;
}

export interface ComprehensiveClaraReport {
  report_id: string;
  patient_summary: {
    extracted_data_summary: string;
    primary_diagnosis: string | null;
    key_biomarkers: Array<{
      name: string;
      result: string;
      positive: boolean;
      clinical_significance: string;
    }>;
    age: number | null;
    gender: string | null;
    performance_status: string | null;
    critical_lab_values: Array<{
      test: string;
      value: string;
      status: 'normal' | 'abnormal' | 'critical';
      reference_range?: string;
    }>;
  };
  trial_matching_results: {
    total_trials_analyzed: number;
    matching_trials: ComprehensiveTrialMatch[];
    overall_eligibility_assessment: string;
    eligibility_summary: {
      highly_eligible: number;
      eligible: number;
      potentially_eligible: number;
      ineligible: number;
      insufficient_data: number;
    };
    category_breakdown: {
      oncology_trials: number;
      neurology_trials: number;
      other_trials: number;
    };
  };
  risk_assessment: {
    overall_clinical_risk: 'low' | 'moderate' | 'high';
    specific_risk_factors: string[];
    urgent_concerns: string[];
    monitoring_recommendations: string[];
  };
  recommendations: {
    immediate_actions: string[];
    short_term_actions: string[];
    long_term_planning: string[];
    specialist_consultations: string[];
    additional_testing: string[];
  };
  data_quality_assessment: {
    extraction_confidence: number;
    ocr_quality: string;
    missing_critical_data: string[];
    data_completeness_score: number; // 0-100
  };
  report_metadata: {
    generated_date: string;
    processing_method: string;
    files_processed: number;
    total_processing_time: string;
    disclaimer: string;
  };
}

export class ComprehensiveTrialMatcher {
  private gemini: GoogleGenerativeAI;
  private model: any;

  constructor() {
    this.gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    this.model = this.gemini.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        temperature: 0.2,
        topK: 1,
        topP: 0.9,
        maxOutputTokens: 4096,
      }
    });
  }

  async generateComprehensiveReport(
    ocrResults: EnhancedOCRResult[],
    extractedEntities: ExtractedMedicalEntities,
    maxTrials: number = 10
  ): Promise<ComprehensiveClaraReport> {
    const startTime = Date.now();
    console.log('🔬 Generating comprehensive CLARA report...');

    try {
      // Step 1: Analyze patient data quality
      const dataQuality = this.assessDataQuality(ocrResults, extractedEntities);

      // Step 2: Create patient summary
      const patientSummary = await this.createPatientSummary(extractedEntities, ocrResults);

      // Step 3: Find and analyze matching trials
      const trialMatches = await this.findAndAnalyzeTrials(extractedEntities, maxTrials);

      // Step 4: Perform comprehensive risk assessment
      const riskAssessment = await this.performRiskAssessment(extractedEntities, trialMatches);

      // Step 5: Generate actionable recommendations
      const recommendations = await this.generateRecommendations(
        extractedEntities,
        trialMatches,
        riskAssessment
      );

      const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`;

      const report: ComprehensiveClaraReport = {
        report_id: `CLARA-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        patient_summary: patientSummary,
        trial_matching_results: {
          total_trials_analyzed: trialMatches.total_analyzed,
          matching_trials: trialMatches.matches,
          overall_eligibility_assessment: trialMatches.overall_assessment,
          eligibility_summary: trialMatches.eligibility_breakdown,
          category_breakdown: trialMatches.category_breakdown
        },
        risk_assessment: riskAssessment,
        recommendations: recommendations,
        data_quality_assessment: dataQuality,
        report_metadata: {
          generated_date: new Date().toISOString(),
          processing_method: `Enhanced OCR + AI Analysis (${ocrResults.map(r => r.processing_method).join(', ')})`,
          files_processed: ocrResults.length,
          total_processing_time: processingTime,
          disclaimer: 'This AI-generated report is for informational purposes only. All treatment decisions should be made in consultation with qualified healthcare professionals. Clinical trial eligibility requires formal medical evaluation.'
        }
      };

      console.log(`✅ Comprehensive CLARA report generated in ${processingTime}`);
      return report;

    } catch (error) {
      console.error('Error generating comprehensive report:', error);
      throw new Error(`Failed to generate comprehensive CLARA report: ${error.message}`);
    }
  }

  private async findAndAnalyzeTrials(
    entities: ExtractedMedicalEntities,
    maxTrials: number
  ): Promise<{
    matches: ComprehensiveTrialMatch[];
    total_analyzed: number;
    overall_assessment: string;
    eligibility_breakdown: any;
    category_breakdown: any;
  }> {
    console.log('🔍 Finding and analyzing clinical trials...');

    try {
      // Build comprehensive search strategy
      const searchStrategies = this.buildSearchStrategies(entities);

      // Search trials using multiple strategies
      const allTrials = new Set();

      for (const strategy of searchStrategies) {
        const { data: trials } = await supabaseAdmin
          .from('clinical_trials')
          .select('*')
          .or(strategy.query)
          .eq('status', 'RECRUITING')
          .limit(50);

        if (trials) {
          trials.forEach(trial => allTrials.add(JSON.stringify(trial)));
        }
      }

      // Convert back to array and parse
      const uniqueTrials = Array.from(allTrials)
        .map(trialStr => JSON.parse(trialStr as string))
        .slice(0, maxTrials * 2); // Get more for analysis

      console.log(`📊 Found ${uniqueTrials.length} potential trials for analysis`);

      // Analyze each trial
      const analysisPromises = uniqueTrials.map(trial =>
        this.analyzeTrialMatch(entities, trial)
      );

      const allMatches = await Promise.allSettled(analysisPromises);

      const validMatches = allMatches
        .filter((result): result is PromiseFulfilledResult<ComprehensiveTrialMatch> =>
          result.status === 'fulfilled' && result.value.match_score > 20
        )
        .map(result => result.value)
        .sort((a, b) => b.match_score - a.match_score)
        .slice(0, maxTrials);

      // Calculate summary statistics
      const eligibilityBreakdown = this.calculateEligibilityBreakdown(validMatches);
      const categoryBreakdown = this.calculateCategoryBreakdown(validMatches);
      const overallAssessment = await this.generateOverallAssessment(entities, validMatches);

      return {
        matches: validMatches,
        total_analyzed: uniqueTrials.length,
        overall_assessment: overallAssessment,
        eligibility_breakdown: eligibilityBreakdown,
        category_breakdown: categoryBreakdown
      };

    } catch (error) {
      console.error('Error in trial analysis:', error);
      return {
        matches: [],
        total_analyzed: 0,
        overall_assessment: 'Unable to analyze trials due to technical error',
        eligibility_breakdown: {
          highly_eligible: 0,
          eligible: 0,
          potentially_eligible: 0,
          ineligible: 0,
          insufficient_data: 0
        },
        category_breakdown: {
          oncology_trials: 0,
          neurology_trials: 0,
          other_trials: 0
        }
      };
    }
  }

  private buildSearchStrategies(entities: ExtractedMedicalEntities): Array<{ query: string; weight: number }> {
    const strategies = [];

    // Strategy 1: Primary diagnosis search with broader terms
    if (entities.clinical_status.primary_diagnosis) {
      const diagnosis = entities.clinical_status.primary_diagnosis.toLowerCase();

      // Extract cancer-related terms for better matching
      if (diagnosis.includes('carcinoma') || diagnosis.includes('cancer')) {
        strategies.push({
          query: `title.ilike.%cancer%,title.ilike.%carcinoma%,title.ilike.%breast%`,
          weight: 1.0
        });

        // Also search oncology category
        strategies.push({
          query: `structured_criteria.like.%"category":"oncology"%`,
          weight: 0.9
        });
      } else {
        strategies.push({
          query: `title.ilike.%${diagnosis}%,detailed_description.ilike.%${diagnosis}%`,
          weight: 1.0
        });
      }
    }

    // Strategy 2: Biomarker-based search
    if (entities.biomarkers.length > 0) {
      entities.biomarkers.forEach(biomarker => {
        const biomarkerName = biomarker.name.toLowerCase();
        strategies.push({
          query: `title.ilike.%${biomarkerName}%,detailed_description.ilike.%${biomarkerName}%`,
          weight: 0.8
        });
      });
    }

    // Strategy 3: Cancer type search (if applicable)
    const cancerKeywords = ['cancer', 'carcinoma', 'tumor', 'neoplasm', 'malignancy', 'breast'];
    const hasCancer = entities.clinical_status.primary_diagnosis &&
      cancerKeywords.some(keyword => entities.clinical_status.primary_diagnosis!.toLowerCase().includes(keyword));

    if (hasCancer) {
      strategies.push({
        query: `structured_criteria.like.%"category":"oncology"%`,
        weight: 0.9
      });
    }

    // Strategy 4: Neurological condition search
    const neuroKeywords = ['alzheimer', 'parkinson', 'dementia', 'epilepsy', 'brain', 'neurological'];
    const hasNeurological = entities.clinical_status.primary_diagnosis &&
      neuroKeywords.some(keyword => entities.clinical_status.primary_diagnosis!.toLowerCase().includes(keyword));

    if (hasNeurological) {
      strategies.push({
        query: `structured_criteria.like.%"category":"neurology"%`,
        weight: 0.9
      });
    }

    // Strategy 5: Broad cancer search if no specific matches
    if (strategies.length === 0 && entities.clinical_status.primary_diagnosis) {
      strategies.push({
        query: `structured_criteria.like.%"category":"oncology"%`,
        weight: 0.7
      });
    }

    // Default strategy if no specific matches
    if (strategies.length === 0) {
      strategies.push({
        query: `status.eq.RECRUITING`,
        weight: 0.5
      });
    }

    return strategies;
  }

  private async analyzeTrialMatch(
    entities: ExtractedMedicalEntities,
    trial: any
  ): Promise<ComprehensiveTrialMatch> {
    try {
      // Perform AI-powered analysis
      const aiAnalysis = await this.performAITrialAnalysis(entities, trial);

      // Calculate detailed criteria matching
      const criteriaAnalysis = await this.analyzeCriteriaMatch(entities, trial, aiAnalysis);

      // Assess geographic accessibility
      const geoAccessibility = this.assessGeographicAccessibility(trial);

      // Generate trial characteristics
      const trialCharacteristics = this.analyzeTrialCharacteristics(trial);

      // Calculate risk factors
      const riskFactors = await this.calculateTrialRiskFactors(entities, trial, aiAnalysis);

      // Generate recommendations
      const recommendations = this.generateTrialRecommendations(
        entities,
        trial,
        aiAnalysis,
        criteriaAnalysis
      );

      const match: ComprehensiveTrialMatch = {
        trial: {
          nct_id: trial.nct_id,
          title: trial.title,
          official_title: trial.official_title || trial.title,
          phase: trial.phase || 'Not specified',
          status: trial.status,
          conditions: Array.isArray(trial.conditions) ? trial.conditions :
                     (typeof trial.conditions === 'string' ? JSON.parse(trial.conditions || '[]') : []),
          eligibility_criteria: trial.eligibility_criteria || '',
          locations: Array.isArray(trial.locations) ? trial.locations :
                    (typeof trial.locations === 'string' ? JSON.parse(trial.locations || '[]') : []),
          sponsors: Array.isArray(trial.sponsors) ? trial.sponsors :
                   (typeof trial.sponsors === 'string' ? JSON.parse(trial.sponsors || '[]') : []),
          interventions: Array.isArray(trial.interventions) ? trial.interventions :
                        (typeof trial.interventions === 'string' ? JSON.parse(trial.interventions || '[]') : []),
          enrollment: trial.enrollment || 0,
          structured_criteria: trial.structured_criteria || {},
          external_url: trial.external_url || trial.url || `https://clinicaltrials.gov/study/${trial.nct_id}`
        },
        match_score: aiAnalysis.match_score,
        confidence_percentage: aiAnalysis.confidence_percentage,
        eligibility_status: aiAnalysis.eligibility_status,
        risk_factors: riskFactors,
        detailed_criteria_analysis: criteriaAnalysis,
        potential_benefits: aiAnalysis.potential_benefits || [],
        geographic_accessibility: geoAccessibility,
        trial_characteristics: trialCharacteristics,
        recommendations: recommendations,
        ai_explanation: aiAnalysis.explanation,
        last_updated: new Date().toISOString()
      };

      return match;

    } catch (error) {
      console.error(`Error analyzing trial ${trial.nct_id}:`, error);

      // Return minimal match for failed analysis
      return {
        trial: {
          nct_id: trial.nct_id,
          title: trial.title || 'Unknown title',
          official_title: trial.official_title || trial.title || 'Unknown title',
          phase: trial.phase || 'Unknown',
          status: trial.status || 'Unknown',
          conditions: [],
          eligibility_criteria: trial.eligibility_criteria || '',
          locations: [],
          sponsors: [],
          interventions: [],
          enrollment: trial.enrollment || 0,
          structured_criteria: {},
          external_url: trial.external_url || `https://clinicaltrials.gov/study/${trial.nct_id}`
        },
        match_score: 0,
        confidence_percentage: 0,
        eligibility_status: 'insufficient_data',
        risk_factors: {
          overall_risk_level: 'moderate',
          specific_risks: ['Unable to assess due to analysis error'],
          risk_mitigation_strategies: [],
          contraindications: []
        },
        detailed_criteria_analysis: {
          met_criteria: [],
          unmet_criteria: [],
          unclear_criteria: [],
          critical_missing_data: ['Analysis failed']
        },
        potential_benefits: [],
        geographic_accessibility: {
          nearest_location: null,
          distance_estimate: null,
          accessibility_score: 0
        },
        trial_characteristics: {
          phase_implications: 'Unknown',
          expected_duration: 'Unknown',
          visit_frequency: 'Unknown',
          invasiveness_level: 'moderate'
        },
        recommendations: {
          next_steps: ['Manual review recommended'],
          questions_for_doctor: [],
          additional_tests_needed: [],
          timeline_recommendations: 'Consult with healthcare provider'
        },
        ai_explanation: 'Analysis could not be completed due to technical error',
        last_updated: new Date().toISOString()
      };
    }
  }

  private async performAITrialAnalysis(
    entities: ExtractedMedicalEntities,
    trial: any
  ): Promise<{
    match_score: number;
    confidence_percentage: number;
    eligibility_status: 'highly_eligible' | 'eligible' | 'potentially_eligible' | 'likely_ineligible' | 'ineligible' | 'insufficient_data';
    explanation: string;
    potential_benefits: string[];
    key_matching_factors: string[];
    potential_barriers: string[];
  }> {
    const analysisPrompt = `
You are a clinical trial matching expert. Analyze how well this patient profile matches the given clinical trial and provide comprehensive scoring.

PATIENT PROFILE:
Primary Diagnosis: ${entities.clinical_status.primary_diagnosis || 'Not specified'}
Age: ${entities.demographics.age || 'Not specified'}
Gender: ${entities.demographics.gender || 'Not specified'}
Disease Stage: ${entities.clinical_status.disease_stage || 'Not specified'}
ECOG Performance Status: ${entities.clinical_status.ecog_score || 'Not specified'}

Key Biomarkers:
${entities.biomarkers.map(bio => `- ${bio.name}: ${bio.result} (${bio.positive ? 'Positive' : 'Negative'})`).join('\n') || 'None specified'}

Key Lab Results:
${entities.lab_results.slice(0, 5).map(lab => `- ${lab.test_name}: ${lab.value} ${lab.unit || ''} (${lab.status || 'status unknown'})`).join('\n') || 'None available'}

Current Medications:
${entities.medications.map(med => `- ${med.name}${med.dosage ? ` (${med.dosage})` : ''}`).join('\n') || 'None listed'}

Medical History:
${entities.medical_history.slice(0, 3).join(', ') || 'Not available'}

CLINICAL TRIAL DETAILS:
Title: ${trial.title}
NCT ID: ${trial.nct_id}
Phase: ${trial.phase || 'Not specified'}
Conditions: ${Array.isArray(trial.conditions) ? trial.conditions.join(', ') : 'Not specified'}
Status: ${trial.status}

Eligibility Criteria:
${trial.eligibility_criteria || 'Not available'}

Study Interventions:
${Array.isArray(trial.interventions) ? trial.interventions.map(i => i.name || i).join(', ') : 'Not specified'}

ANALYSIS REQUIREMENTS:
1. Provide match score (0-100) based on how well patient meets trial criteria
2. Assess confidence percentage (0-100) in your analysis
3. Determine eligibility status with specific reasoning
4. Identify key matching factors and potential barriers
5. List potential benefits for this specific patient

Return analysis in this JSON format:
{
  "match_score": number (0-100),
  "confidence_percentage": number (0-100),
  "eligibility_status": "highly_eligible" | "eligible" | "potentially_eligible" | "likely_ineligible" | "ineligible" | "insufficient_data",
  "explanation": "detailed explanation of match analysis, scoring rationale, and eligibility determination",
  "potential_benefits": ["benefit1", "benefit2", "benefit3"],
  "key_matching_factors": ["factor1", "factor2", "factor3"],
  "potential_barriers": ["barrier1", "barrier2"],
  "confidence_reasoning": "explanation of why confidence is high/medium/low"
}

Focus on:
- Exact diagnosis match with trial conditions
- Age eligibility and appropriateness
- Performance status requirements
- Biomarker requirements and implications
- Required lab values and ranges
- Prior treatment history compatibility
- Geographic accessibility of trial locations
- Phase appropriateness for patient's condition stage

Return only valid JSON.`;

    try {
      const result = await this.model.generateContent(analysisPrompt);
      const response = await result.response;
      let analysisText = response.text();

      // Clean the response
      analysisText = analysisText
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();

      // Extract JSON from response
      const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisText = jsonMatch[0];
      }

      const analysis = JSON.parse(analysisText);

      // Validate and sanitize the analysis
      return {
        match_score: Math.min(100, Math.max(0, analysis.match_score || 0)),
        confidence_percentage: Math.min(100, Math.max(0, analysis.confidence_percentage || 50)),
        eligibility_status: analysis.eligibility_status || 'insufficient_data',
        explanation: analysis.explanation || 'No explanation provided',
        potential_benefits: Array.isArray(analysis.potential_benefits) ? analysis.potential_benefits : [],
        key_matching_factors: Array.isArray(analysis.key_matching_factors) ? analysis.key_matching_factors : [],
        potential_barriers: Array.isArray(analysis.potential_barriers) ? analysis.potential_barriers : []
      };

    } catch (error) {
      console.error('AI trial analysis failed:', error);
      return {
        match_score: 0,
        confidence_percentage: 0,
        eligibility_status: 'insufficient_data',
        explanation: 'Analysis could not be completed due to technical error',
        potential_benefits: [],
        key_matching_factors: [],
        potential_barriers: ['Analysis failed']
      };
    }
  }

  // Continue with other methods in the next part...
  private async analyzeCriteriaMatch(
    entities: ExtractedMedicalEntities,
    trial: any,
    aiAnalysis: any
  ) {
    // Implementation for detailed criteria analysis
    const metCriteria: TrialMatchCriterion[] = [];
    const unmetCriteria: TrialMatchCriterion[] = [];
    const unclearCriteria: TrialMatchCriterion[] = [];
    const criticalMissingData: string[] = [];

    // Age criterion
    if (entities.demographics.age) {
      metCriteria.push({
        criterion: 'Age requirement',
        patient_value: `${entities.demographics.age} years`,
        trial_requirement: 'Adults 18+ years',
        match_status: entities.demographics.age >= 18 ? 'meets' : 'does_not_meet',
        confidence_percentage: 95,
        importance_weight: 8,
        reasoning: `Patient age is ${entities.demographics.age} years`
      });
    } else {
      criticalMissingData.push('Patient age');
    }

    // Primary diagnosis criterion
    if (entities.clinical_status.primary_diagnosis) {
      // Parse conditions from database format
      const trialConditions = Array.isArray(trial.conditions) ? trial.conditions :
                             (typeof trial.conditions === 'string' ? JSON.parse(trial.conditions || '[]') : []);

      const diagnosisMatch = trialConditions.some((condition: string) =>
        condition.toLowerCase().includes(entities.clinical_status.primary_diagnosis!.toLowerCase()) ||
        entities.clinical_status.primary_diagnosis!.toLowerCase().includes(condition.toLowerCase())
      );

      const criterion: TrialMatchCriterion = {
        criterion: 'Primary diagnosis match',
        patient_value: entities.clinical_status.primary_diagnosis,
        trial_requirement: trialConditions.join(', ') || 'Not specified',
        match_status: diagnosisMatch ? 'meets' : 'does_not_meet',
        confidence_percentage: 80,
        importance_weight: 10,
        reasoning: diagnosisMatch ? 'Diagnosis matches trial condition' : 'Diagnosis does not match trial conditions'
      };

      if (diagnosisMatch) {
        metCriteria.push(criterion);
      } else {
        unmetCriteria.push(criterion);
      }
    } else {
      criticalMissingData.push('Primary diagnosis');
    }

    return {
      met_criteria: metCriteria,
      unmet_criteria: unmetCriteria,
      unclear_criteria: unclearCriteria,
      critical_missing_data: criticalMissingData
    };
  }

  private assessGeographicAccessibility(trial: any) {
    const locations = Array.isArray(trial.locations) ? trial.locations :
                     (typeof trial.locations === 'string' ? JSON.parse(trial.locations || '[]') : []);

    if (locations.length === 0) {
      return {
        nearest_location: null,
        distance_estimate: null,
        accessibility_score: 0
      };
    }

    // For now, just return the first location
    const firstLocation = locations[0];
    return {
      nearest_location: firstLocation.facility || 'Location not specified',
      distance_estimate: 'Distance calculation not available',
      accessibility_score: 60 // Default moderate accessibility
    };
  }

  private analyzeTrialCharacteristics(trial: any) {
    const phase = trial.phase || 'Not specified';
    let phaseImplications = 'Unknown phase implications';
    let invasivenessLevel: 'minimal' | 'moderate' | 'high' = 'moderate';

    if (phase.includes('1')) {
      phaseImplications = 'Early-phase trial testing safety and dosage';
      invasivenessLevel = 'high';
    } else if (phase.includes('2')) {
      phaseImplications = 'Mid-phase trial testing effectiveness';
      invasivenessLevel = 'moderate';
    } else if (phase.includes('3')) {
      phaseImplications = 'Late-phase trial comparing to standard treatment';
      invasivenessLevel = 'moderate';
    }

    return {
      phase_implications: phaseImplications,
      expected_duration: 'Duration varies by protocol',
      visit_frequency: 'Typically every 2-4 weeks',
      invasiveness_level: invasivenessLevel
    };
  }

  private async calculateTrialRiskFactors(
    entities: ExtractedMedicalEntities,
    trial: any,
    aiAnalysis: any
  ) {
    const risks: string[] = [];
    const contraindications: string[] = [];
    const mitigationStrategies: string[] = [];

    // Phase-based risk assessment
    const phase = trial.phase || '';
    if (phase.includes('1')) {
      risks.push('Early-phase trial with unknown side effects');
      mitigationStrategies.push('Close monitoring for unexpected adverse events');
    }

    // Performance status risk
    if (entities.clinical_status.ecog_score && entities.clinical_status.ecog_score >= 2) {
      risks.push('Reduced performance status may increase treatment toxicity');
      mitigationStrategies.push('Enhanced supportive care measures');
    }

    // Age-related risks
    if (entities.demographics.age && entities.demographics.age > 70) {
      risks.push('Advanced age may increase treatment-related complications');
      mitigationStrategies.push('Geriatric assessment and dose modifications as needed');
    }

    const overallRiskLevel = risks.length >= 3 ? 'high' : risks.length >= 1 ? 'moderate' : 'low';

    return {
      overall_risk_level: overallRiskLevel,
      specific_risks: risks,
      risk_mitigation_strategies: mitigationStrategies,
      contraindications: contraindications
    };
  }

  private generateTrialRecommendations(
    entities: ExtractedMedicalEntities,
    trial: any,
    aiAnalysis: any,
    criteriaAnalysis: any
  ) {
    const nextSteps: string[] = [];
    const questionsForDoctor: string[] = [];
    const additionalTests: string[] = [];

    if (aiAnalysis.eligibility_status === 'highly_eligible' || aiAnalysis.eligibility_status === 'eligible') {
      nextSteps.push('Contact trial coordinator to discuss enrollment');
      nextSteps.push('Schedule screening appointment');
      questionsForDoctor.push('Am I a good candidate for this trial?');
      questionsForDoctor.push('What are the potential benefits and risks?');
    } else if (aiAnalysis.eligibility_status === 'potentially_eligible') {
      nextSteps.push('Discuss trial with oncologist');
      nextSteps.push('Consider additional testing to clarify eligibility');
      additionalTests.push('Updated imaging studies');
      additionalTests.push('Recent laboratory work');
    }

    // Add missing data recommendations
    if (criteriaAnalysis.critical_missing_data.length > 0) {
      additionalTests.push(...criteriaAnalysis.critical_missing_data.map(item =>
        `Obtain ${item.toLowerCase()}`
      ));
    }

    questionsForDoctor.push('How does this trial compare to standard treatment options?');
    questionsForDoctor.push('What is the expected time commitment?');

    return {
      next_steps: nextSteps,
      questions_for_doctor: questionsForDoctor,
      additional_tests_needed: additionalTests,
      timeline_recommendations: 'Discuss with healthcare team within 1-2 weeks'
    };
  }

  private calculateEligibilityBreakdown(matches: ComprehensiveTrialMatch[]) {
    return {
      highly_eligible: matches.filter(m => m.eligibility_status === 'highly_eligible').length,
      eligible: matches.filter(m => m.eligibility_status === 'eligible').length,
      potentially_eligible: matches.filter(m => m.eligibility_status === 'potentially_eligible').length,
      ineligible: matches.filter(m => m.eligibility_status === 'ineligible' || m.eligibility_status === 'likely_ineligible').length,
      insufficient_data: matches.filter(m => m.eligibility_status === 'insufficient_data').length
    };
  }

  private calculateCategoryBreakdown(matches: ComprehensiveTrialMatch[]) {
    const categories = {
      oncology_trials: 0,
      neurology_trials: 0,
      other_trials: 0
    };

    matches.forEach(match => {
      const structuredCriteria = match.trial.structured_criteria;
      if (typeof structuredCriteria === 'object' && structuredCriteria.category) {
        if (structuredCriteria.category === 'oncology') {
          categories.oncology_trials++;
        } else if (structuredCriteria.category === 'neurology') {
          categories.neurology_trials++;
        } else {
          categories.other_trials++;
        }
      } else {
        categories.other_trials++;
      }
    });

    return categories;
  }

  private async generateOverallAssessment(
    entities: ExtractedMedicalEntities,
    matches: ComprehensiveTrialMatch[]
  ): Promise<string> {
    if (matches.length === 0) {
      return 'No suitable clinical trials found based on available patient data. Consider broader search criteria or additional medical information.';
    }

    const highlyEligible = matches.filter(m => m.eligibility_status === 'highly_eligible').length;
    const eligible = matches.filter(m => m.eligibility_status === 'eligible').length;
    const avgMatchScore = Math.round(matches.reduce((sum, m) => sum + m.match_score, 0) / matches.length);

    if (highlyEligible >= 2) {
      return `Excellent trial options available. ${highlyEligible} highly eligible trials identified with average match score of ${avgMatchScore}%. Recommend immediate consultation with healthcare team.`;
    } else if (eligible >= 2 || highlyEligible >= 1) {
      return `Good trial options available. ${eligible + highlyEligible} eligible trials identified with average match score of ${avgMatchScore}%. Recommend discussion with oncologist.`;
    } else {
      return `Limited trial options identified. Average match score of ${avgMatchScore}%. May benefit from additional medical information or broader search criteria.`;
    }
  }

  private async createPatientSummary(
    entities: ExtractedMedicalEntities,
    ocrResults: EnhancedOCRResult[]
  ) {
    const extractedDataSummary = `Processed ${ocrResults.length} medical document(s) with ${Math.round(ocrResults.reduce((sum, r) => sum + r.confidence, 0) / ocrResults.length)}% average OCR confidence. Detected ${entities.biomarkers.length} biomarkers, ${entities.lab_results.length} lab results, and ${entities.medications.length} medications.`;

    return {
      extracted_data_summary: extractedDataSummary,
      primary_diagnosis: entities.clinical_status.primary_diagnosis,
      key_biomarkers: entities.biomarkers.map(bio => ({
        name: bio.name,
        result: bio.result,
        positive: bio.positive,
        clinical_significance: bio.positive ? 'May indicate targeted therapy options' : 'Standard treatment approach indicated'
      })),
      age: entities.demographics.age,
      gender: entities.demographics.gender,
      performance_status: entities.clinical_status.performance_status,
      critical_lab_values: entities.lab_results
        .filter(lab => lab.status === 'critical' || lab.status === 'abnormal')
        .map(lab => ({
          test: lab.test_name,
          value: `${lab.value} ${lab.unit || ''}`,
          status: lab.status as 'normal' | 'abnormal' | 'critical',
          reference_range: lab.reference_range
        }))
    };
  }

  private async performRiskAssessment(
    entities: ExtractedMedicalEntities,
    trialMatches: any
  ) {
    const risks: string[] = [];
    const urgentConcerns: string[] = [];

    // Clinical risk factors
    if (entities.clinical_status.ecog_score && entities.clinical_status.ecog_score >= 3) {
      risks.push('Poor performance status (ECOG ≥3)');
      urgentConcerns.push('Performance status evaluation needed');
    }

    // Lab-based risks
    entities.lab_results.forEach(lab => {
      if (lab.status === 'critical') {
        risks.push(`Critical lab value: ${lab.test_name}`);
        urgentConcerns.push(`Immediate evaluation needed for ${lab.test_name}`);
      }
    });

    // Age-related risks
    if (entities.demographics.age && entities.demographics.age > 75) {
      risks.push('Advanced age may affect treatment tolerance');
    }

    const overallRisk = urgentConcerns.length > 0 ? 'high' : risks.length >= 3 ? 'moderate' : 'low';

    return {
      overall_clinical_risk: overallRisk,
      specific_risk_factors: risks,
      urgent_concerns: urgentConcerns,
      monitoring_recommendations: [
        'Regular oncology follow-up',
        'Performance status monitoring',
        'Laboratory value tracking',
        'Symptom assessment'
      ]
    };
  }

  private async generateRecommendations(
    entities: ExtractedMedicalEntities,
    trialMatches: any,
    riskAssessment: any
  ) {
    return {
      immediate_actions: [
        'Review trial options with healthcare team',
        'Obtain updated medical records',
        'Consider second opinion if appropriate'
      ],
      short_term_actions: [
        'Complete any recommended additional testing',
        'Research trial locations and logistics',
        'Prepare questions for healthcare providers'
      ],
      long_term_planning: [
        'Develop comprehensive treatment strategy',
        'Consider quality of life factors',
        'Plan for ongoing medical care'
      ],
      specialist_consultations: [
        'Medical oncology',
        'Clinical trial coordinator',
        'Patient navigator if available'
      ],
      additional_testing: [
        'Updated imaging studies',
        'Recent laboratory work',
        'Performance status evaluation',
        'Biomarker testing if not current'
      ]
    };
  }

  private assessDataQuality(
    ocrResults: EnhancedOCRResult[],
    entities: ExtractedMedicalEntities
  ) {
    const avgOCRConfidence = ocrResults.length > 0
      ? Math.round(ocrResults.reduce((sum, r) => sum + r.confidence, 0) / ocrResults.length)
      : 0;

    const avgExtractionQuality = ocrResults.filter(r => r.extraction_quality === 'excellent').length / ocrResults.length;

    const missingCriticalData: string[] = [];
    if (!entities.demographics.age) missingCriticalData.push('Patient age');
    if (!entities.clinical_status.primary_diagnosis) missingCriticalData.push('Primary diagnosis');
    if (entities.biomarkers.length === 0) missingCriticalData.push('Biomarker results');

    let completenessScore = 50; // Base score
    if (entities.demographics.age) completenessScore += 15;
    if (entities.clinical_status.primary_diagnosis) completenessScore += 20;
    if (entities.biomarkers.length > 0) completenessScore += 10;
    if (entities.lab_results.length > 2) completenessScore += 5;

    return {
      extraction_confidence: entities.extraction_confidence || avgOCRConfidence,
      ocr_quality: avgExtractionQuality > 0.7 ? 'excellent' : avgExtractionQuality > 0.4 ? 'good' : 'fair',
      missing_critical_data: missingCriticalData,
      data_completeness_score: Math.min(100, completenessScore)
    };
  }
}

export default ComprehensiveTrialMatcher;