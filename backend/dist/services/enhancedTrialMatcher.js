import { GeminiService } from './geminiService.js';
import { supabase } from '../config/supabase.js';
export class EnhancedTrialMatcher {
    /**
     * Find matching clinical trials with enhanced AI-powered matching
     */
    static async findEnhancedMatches(entities, maxResults = 10) {
        try {
            console.log('🔍 Starting enhanced clinical trial matching...');
            // Step 1: Get relevant trials from database based on broad criteria
            const candidateTrials = await this.getCandidateTrials(entities);
            console.log(`📊 Found ${candidateTrials.length} candidate trials`);
            if (candidateTrials.length === 0) {
                console.log('⚠️ No candidate trials found');
                return [];
            }
            // Step 2: Perform detailed AI-powered matching for each trial
            const matches = [];
            for (const trial of candidateTrials.slice(0, maxResults * 2)) { // Process more to get better matches
                try {
                    const match = await this.evaluateTrialMatch(entities, trial);
                    if (match.match_score > 30) { // Only include reasonable matches
                        matches.push(match);
                    }
                }
                catch (error) {
                    console.warn(`Failed to evaluate trial ${trial.nct_id}:`, error.message);
                }
            }
            // Step 3: Sort by match score and return top results
            const sortedMatches = matches
                .sort((a, b) => b.match_score - a.match_score)
                .slice(0, maxResults);
            console.log(`✅ Generated ${sortedMatches.length} enhanced trial matches`);
            return sortedMatches;
        }
        catch (error) {
            console.error('Error in enhanced trial matching:', error);
            return [];
        }
    }
    /**
     * Get candidate trials from database based on basic criteria
     */
    static async getCandidateTrials(entities) {
        try {
            // Extract key search terms
            const diagnosis = entities.clinical_status.primary_diagnosis || '';
            const searchTerms = this.extractSearchTerms(diagnosis);
            console.log('🔎 Searching with terms:', searchTerms);
            let query = supabase
                .from('clinical_trials')
                .select('*')
                .eq('overall_status', 'RECRUITING')
                .limit(50);
            // Add condition-based filtering if we have a diagnosis
            if (searchTerms.length > 0) {
                const conditionFilters = searchTerms.map(term => `brief_title.ilike.%${term}%,condition.ilike.%${term}%,keywords.ilike.%${term}%`).join(',');
                query = query.or(conditionFilters);
            }
            const { data: trials, error } = await query;
            if (error) {
                console.error('Database query error:', error);
                return [];
            }
            return trials || [];
        }
        catch (error) {
            console.error('Error getting candidate trials:', error);
            return [];
        }
    }
    /**
     * Extract search terms from diagnosis
     */
    static extractSearchTerms(diagnosis) {
        if (!diagnosis)
            return ['cancer', 'oncology'];
        const terms = [];
        const lowerDiagnosis = diagnosis.toLowerCase();
        // Cancer type keywords
        const cancerTypes = ['breast', 'lung', 'prostate', 'colon', 'pancreatic', 'ovarian', 'kidney', 'liver', 'stomach', 'bladder'];
        cancerTypes.forEach(type => {
            if (lowerDiagnosis.includes(type)) {
                terms.push(type);
            }
        });
        // Histology keywords
        const histologies = ['ductal', 'lobular', 'squamous', 'adenocarcinoma', 'carcinoma', 'sarcoma'];
        histologies.forEach(hist => {
            if (lowerDiagnosis.includes(hist)) {
                terms.push(hist);
            }
        });
        // Add general cancer terms if no specific terms found
        if (terms.length === 0) {
            terms.push('cancer', 'oncology', 'neoplasm');
        }
        return [...new Set(terms)]; // Remove duplicates
    }
    /**
     * Evaluate how well a patient matches a specific trial using AI
     */
    static async evaluateTrialMatch(entities, trial) {
        try {
            // Prepare patient profile for AI analysis
            const patientProfile = this.createPatientProfile(entities);
            // Use AI to analyze the match
            const aiAnalysis = await this.performAIMatching(patientProfile, trial);
            // Create the enhanced match result
            const match = {
                trial: {
                    nct_id: trial.nct_id,
                    title: trial.brief_title || trial.official_title || 'Title not available',
                    phase: trial.phase || 'Unknown',
                    status: trial.overall_status,
                    condition: trial.condition,
                    intervention: trial.intervention || 'Not specified',
                    location: this.extractLocation(trial),
                    eligibility_criteria: trial.eligibility || 'Not available',
                    brief_summary: trial.brief_summary || '',
                    detailed_description: trial.detailed_description || ''
                },
                match_score: aiAnalysis.match_score,
                eligibility_status: aiAnalysis.eligibility_status,
                matched_criteria: aiAnalysis.matched_criteria,
                unmatched_criteria: aiAnalysis.unmatched_criteria,
                biomarker_match: aiAnalysis.biomarker_match,
                demographic_match: aiAnalysis.demographic_match,
                condition_match: aiAnalysis.condition_match,
                performance_status_match: aiAnalysis.performance_status_match,
                ai_explanation: aiAnalysis.explanation,
                recommendation_priority: this.calculatePriority(aiAnalysis.match_score, aiAnalysis.eligibility_status)
            };
            return match;
        }
        catch (error) {
            console.error(`Error evaluating trial match for ${trial.nct_id}:`, error);
            // Return a basic match with low score on error
            return {
                trial: {
                    nct_id: trial.nct_id,
                    title: trial.brief_title || 'Title not available',
                    phase: trial.phase || 'Unknown',
                    status: trial.overall_status,
                    condition: trial.condition,
                    intervention: trial.intervention || 'Not specified',
                    location: this.extractLocation(trial),
                    eligibility_criteria: trial.eligibility || 'Not available',
                    brief_summary: trial.brief_summary || '',
                    detailed_description: trial.detailed_description || ''
                },
                match_score: 25,
                eligibility_status: 'needs_evaluation',
                matched_criteria: [],
                unmatched_criteria: ['Unable to evaluate due to processing error'],
                biomarker_match: false,
                demographic_match: false,
                condition_match: false,
                performance_status_match: false,
                ai_explanation: `Error occurred during evaluation: ${error.message}`,
                recommendation_priority: 'low'
            };
        }
    }
    /**
     * Create a structured patient profile for AI analysis
     */
    static createPatientProfile(entities) {
        return {
            demographics: {
                age: entities.demographics.age,
                gender: entities.demographics.gender,
                ethnicity: entities.demographics.ethnicity
            },
            diagnosis: {
                primary: entities.clinical_status.primary_diagnosis,
                stage: entities.clinical_status.disease_stage,
                histology: entities.clinical_status.histology,
                grade: entities.clinical_status.grade
            },
            biomarkers: entities.biomarkers.map(b => ({
                name: b.name,
                result: b.result,
                positive: b.positive,
                percentage: b.percentage
            })),
            molecular_testing: entities.molecular_testing || [],
            performance_status: {
                ecog: entities.clinical_status.ecog_score,
                karnofsky: entities.clinical_status.karnofsky_score,
                description: entities.clinical_status.performance_status
            },
            lab_results: entities.lab_results.map(lab => ({
                test: lab.test_name,
                value: lab.value,
                status: lab.status,
                unit: lab.unit
            })),
            current_treatments: entities.medications.map(med => ({
                name: med.name,
                dosage: med.dosage,
                frequency: med.frequency
            })),
            treatment_history: entities.treatment_history || []
        };
    }
    /**
     * Use AI to perform detailed matching analysis
     */
    static async performAIMatching(patientProfile, trial) {
        const prompt = `
You are a clinical trial matching expert. Analyze how well this patient matches the given clinical trial.

PATIENT PROFILE:
${JSON.stringify(patientProfile, null, 2)}

CLINICAL TRIAL:
NCT ID: ${trial.nct_id}
Title: ${trial.brief_title}
Phase: ${trial.phase}
Condition: ${trial.condition}
Intervention: ${trial.intervention}
Eligibility Criteria: ${trial.eligibility}
Summary: ${trial.brief_summary}

ANALYSIS REQUIREMENTS:
1. Evaluate patient eligibility based on available criteria
2. Consider biomarker requirements and patient's biomarker status
3. Assess demographic compatibility (age, gender)
4. Evaluate disease stage and type compatibility
5. Consider performance status requirements
6. Identify specific inclusion/exclusion criteria matches

Provide your analysis in JSON format:
{
  "match_score": number (0-100),
  "eligibility_status": "eligible" | "potentially_eligible" | "not_eligible" | "needs_evaluation",
  "matched_criteria": ["specific criteria that the patient meets"],
  "unmatched_criteria": ["criteria that may exclude the patient"],
  "biomarker_match": boolean,
  "demographic_match": boolean,
  "condition_match": boolean,
  "performance_status_match": boolean,
  "explanation": "detailed explanation of the match assessment and recommendation",
  "key_considerations": ["important factors to consider"],
  "missing_information": ["what additional info would improve matching"]
}

Be thorough but practical in your assessment.`;
        try {
            const response = await GeminiService.generateContent(prompt);
            if (!response.success) {
                throw new Error(response.error || 'AI analysis failed');
            }
            // Clean and parse the JSON response
            const cleanedText = response.result
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            return JSON.parse(cleanedText);
        }
        catch (error) {
            console.error('AI matching analysis failed:', error);
            // Return fallback analysis
            return {
                match_score: 40,
                eligibility_status: 'needs_evaluation',
                matched_criteria: ['Manual review required'],
                unmatched_criteria: ['AI analysis unavailable'],
                biomarker_match: false,
                demographic_match: true,
                condition_match: true,
                performance_status_match: true,
                explanation: `AI analysis failed: ${error.message}. Manual review recommended.`,
                key_considerations: ['Professional medical evaluation needed'],
                missing_information: ['Complete eligibility assessment']
            };
        }
    }
    /**
     * Extract location information from trial data
     */
    static extractLocation(trial) {
        if (trial.location_countries) {
            return Array.isArray(trial.location_countries)
                ? trial.location_countries.join(', ')
                : trial.location_countries;
        }
        if (trial.location) {
            return trial.location;
        }
        return 'Location not specified';
    }
    /**
     * Calculate recommendation priority based on match score and eligibility
     */
    static calculatePriority(matchScore, eligibilityStatus) {
        if (eligibilityStatus === 'eligible' && matchScore >= 80) {
            return 'high';
        }
        else if (eligibilityStatus === 'eligible' || (eligibilityStatus === 'potentially_eligible' && matchScore >= 70)) {
            return 'medium';
        }
        else {
            return 'low';
        }
    }
    /**
     * Get trial statistics for reporting
     */
    static async getTrialStatistics(entities) {
        try {
            const matches = await this.findEnhancedMatches(entities, 20);
            const stats = {
                total_matches: matches.length,
                eligible_trials: matches.filter(m => m.eligibility_status === 'eligible').length,
                potentially_eligible: matches.filter(m => m.eligibility_status === 'potentially_eligible').length,
                high_priority: matches.filter(m => m.recommendation_priority === 'high').length,
                biomarker_matched: matches.filter(m => m.biomarker_match).length,
                phase_distribution: this.analyzePhaseDistribution(matches),
                top_conditions: this.analyzeTopConditions(matches),
                average_match_score: matches.length > 0
                    ? Math.round(matches.reduce((sum, m) => sum + m.match_score, 0) / matches.length)
                    : 0
            };
            return stats;
        }
        catch (error) {
            console.error('Error generating trial statistics:', error);
            return {
                total_matches: 0,
                eligible_trials: 0,
                potentially_eligible: 0,
                high_priority: 0,
                biomarker_matched: 0,
                phase_distribution: {},
                top_conditions: [],
                average_match_score: 0
            };
        }
    }
    /**
     * Analyze phase distribution of matched trials
     */
    static analyzePhaseDistribution(matches) {
        const distribution = {};
        matches.forEach(match => {
            const phase = match.trial.phase || 'Unknown';
            distribution[phase] = (distribution[phase] || 0) + 1;
        });
        return distribution;
    }
    /**
     * Analyze top conditions in matched trials
     */
    static analyzeTopConditions(matches) {
        const conditionCounts = {};
        matches.forEach(match => {
            const condition = match.trial.condition || 'Not specified';
            conditionCounts[condition] = (conditionCounts[condition] || 0) + 1;
        });
        return Object.entries(conditionCounts)
            .map(([condition, count]) => ({ condition, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
    }
}
export default EnhancedTrialMatcher;
