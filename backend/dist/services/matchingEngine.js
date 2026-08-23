import GeminiService from './geminiService.js';
import { saveMatchingResult, getTrialByNctId } from './supabaseAdmin.js';
import ClinicalTrialsService from './clinicalTrialsService.js';
export class MatchingEngine {
    static async analyzePatientTrialMatch(patientId, patientData, trialId) {
        try {
            // Get trial details
            const trial = await getTrialByNctId(trialId);
            if (!trial) {
                throw new Error(`Trial ${trialId} not found`);
            }
            // Extract structured criteria if not already done
            let structuredCriteria = trial.structured_criteria;
            if (!structuredCriteria) {
                const criteriaResult = await ClinicalTrialsService.extractAndStructureCriteria(trialId);
                structuredCriteria = criteriaResult.result;
            }
            // Perform AI-powered analysis
            const aiAnalysis = await GeminiService.analyzePatientEligibility(patientData, structuredCriteria);
            // Calculate detailed matching
            const detailedMatch = await this.performDetailedMatching(patientData, structuredCriteria, aiAnalysis.result);
            // Generate human-readable explanation
            const explanation = await GeminiService.generateMatchExplanation({
                patient: patientData,
                trial: trial,
                analysis: aiAnalysis.result,
                matching: detailedMatch
            });
            const matchingResult = {
                id: `${patientId}-${trialId}-${Date.now()}`,
                patient_id: patientId,
                trial_id: trial.id,
                confidence_score: this.calculateOverallConfidence(detailedMatch, aiAnalysis.result),
                matching_criteria: detailedMatch.matching,
                excluded_criteria: detailedMatch.excluded,
                ai_explanation: explanation,
                recommendation: this.determineRecommendation(detailedMatch, aiAnalysis.result),
                created_at: new Date().toISOString()
            };
            // Save result to database
            await saveMatchingResult(matchingResult);
            return matchingResult;
        }
        catch (error) {
            console.error('Error in analyzePatientTrialMatch:', error);
            throw new Error(`Matching analysis failed: ${error.message}`);
        }
    }
    static async findMatchingTrials(patientData, maxResults = 10, minConfidence = 0.3) {
        try {
            // Generate search query from patient data
            const searchQuery = this.generateSearchQueryFromPatient(patientData);
            // Search for relevant trials
            const searchResult = await ClinicalTrialsService.searchTrials({
                query: searchQuery,
                filters: {
                    status: 'RECRUITING',
                    condition: this.extractPrimaryCondition(patientData),
                    age_range: this.calculateAgeRange(patientData.demographics.age)
                },
                limit: maxResults * 2 // Get more results to filter later
            });
            // Analyze each trial for matching
            const matchingPromises = searchResult.trials.slice(0, maxResults * 2).map(async (trial) => {
                try {
                    return await this.analyzePatientTrialMatch(patientData.id, patientData, trial.nct_id);
                }
                catch (error) {
                    console.error(`Error analyzing trial ${trial.nct_id}:`, error);
                    return null;
                }
            });
            const allMatches = await Promise.allSettled(matchingPromises);
            // Filter successful matches and apply confidence threshold
            const validMatches = allMatches
                .filter((result) => result.status === 'fulfilled' && result.value !== null)
                .map(result => result.value)
                .filter(match => match.confidence_score >= minConfidence)
                .sort((a, b) => b.confidence_score - a.confidence_score)
                .slice(0, maxResults);
            return validMatches;
        }
        catch (error) {
            console.error('Error in findMatchingTrials:', error);
            throw new Error(`Trial matching failed: ${error.message}`);
        }
    }
    static async performDetailedMatching(patientData, trialCriteria, aiAnalysis) {
        const matching = [];
        const excluded = [];
        // Age matching
        if (trialCriteria.age_requirements) {
            const ageMatch = this.checkAgeEligibility(patientData.demographics.age, trialCriteria.age_requirements);
            if (ageMatch.meets) {
                matching.push({
                    criterion: 'Age requirement',
                    patient_value: `${patientData.demographics.age} years`,
                    match_type: 'range',
                    confidence: 1.0
                });
            }
            else {
                excluded.push({
                    criterion: 'Age requirement',
                    reason: ageMatch.reason,
                    severity: 'absolute'
                });
            }
        }
        // Performance status matching
        if (patientData.medical_history.performance_status && trialCriteria.performance_status) {
            const perfMatch = this.checkPerformanceStatus(patientData.medical_history.performance_status, trialCriteria.performance_status);
            if (perfMatch.meets) {
                matching.push({
                    criterion: 'Performance Status',
                    patient_value: `ECOG ${patientData.medical_history.performance_status.ecog_score}`,
                    match_type: 'range',
                    confidence: 0.95
                });
            }
            else {
                excluded.push({
                    criterion: 'Performance Status',
                    reason: perfMatch.reason,
                    severity: 'major'
                });
            }
        }
        // Medical conditions matching
        const conditionMatches = this.checkMedicalConditions(patientData.medical_history.conditions, trialCriteria.inclusion_criteria || []);
        matching.push(...conditionMatches.matching);
        excluded.push(...conditionMatches.excluded);
        // Laboratory values matching
        if (patientData.lab_results && patientData.lab_results.length > 0) {
            const labMatches = this.checkLabValues(patientData.lab_results, trialCriteria.inclusion_criteria || []);
            matching.push(...labMatches.matching);
            excluded.push(...labMatches.excluded);
        }
        // Use AI analysis to fill in semantic matches
        if (aiAnalysis.matching_criteria) {
            aiAnalysis.matching_criteria.forEach((criterion) => {
                if (criterion.status === 'meets') {
                    matching.push({
                        criterion: criterion.criterion,
                        patient_value: criterion.patient_value,
                        match_type: 'semantic',
                        confidence: criterion.confidence || 0.7
                    });
                }
                else if (criterion.status === 'does_not_meet') {
                    excluded.push({
                        criterion: criterion.criterion,
                        reason: criterion.explanation,
                        severity: this.assessSeverity(criterion.criterion)
                    });
                }
            });
        }
        return { matching, excluded };
    }
    static checkAgeEligibility(patientAge, ageReq) {
        if (ageReq.min_age && patientAge < ageReq.min_age) {
            return { meets: false, reason: `Patient age (${patientAge}) below minimum (${ageReq.min_age})` };
        }
        if (ageReq.max_age && patientAge > ageReq.max_age) {
            return { meets: false, reason: `Patient age (${patientAge}) above maximum (${ageReq.max_age})` };
        }
        return { meets: true };
    }
    static checkPerformanceStatus(patientPS, trialPS) {
        if (patientPS.ecog_score !== undefined && trialPS.ecog_max !== undefined) {
            if (patientPS.ecog_score > trialPS.ecog_max) {
                return {
                    meets: false,
                    reason: `ECOG score (${patientPS.ecog_score}) exceeds maximum (${trialPS.ecog_max})`
                };
            }
        }
        if (patientPS.karnofsky_score !== undefined && trialPS.karnofsky_min !== undefined) {
            if (patientPS.karnofsky_score < trialPS.karnofsky_min) {
                return {
                    meets: false,
                    reason: `Karnofsky score (${patientPS.karnofsky_score}) below minimum (${trialPS.karnofsky_min})`
                };
            }
        }
        return { meets: true };
    }
    static checkMedicalConditions(patientConditions, inclusionCriteria) {
        const matching = [];
        const excluded = [];
        const patientConditionNames = patientConditions.map(c => c.name.toLowerCase());
        inclusionCriteria.forEach(criterion => {
            if (criterion.category === 'condition') {
                const criterionLower = criterion.criterion.toLowerCase();
                const hasCondition = patientConditionNames.some(condition => condition.includes(criterionLower) || criterionLower.includes(condition));
                if (hasCondition) {
                    matching.push({
                        criterion: criterion.criterion,
                        patient_value: patientConditions.find(c => criterionLower.includes(c.name.toLowerCase()))?.name || 'Matching condition found',
                        match_type: 'exact',
                        confidence: 0.9
                    });
                }
            }
        });
        return { matching, excluded };
    }
    static checkLabValues(labResults, inclusionCriteria) {
        const matching = [];
        const excluded = [];
        inclusionCriteria
            .filter(criterion => criterion.category === 'laboratory')
            .forEach(criterion => {
            const testName = criterion.criterion.toLowerCase();
            const labResult = labResults.find(lab => lab.test_name.toLowerCase().includes(testName) ||
                testName.includes(lab.test_name.toLowerCase()));
            if (labResult) {
                const meetsRequirement = this.checkLabValueRequirement(labResult.value, criterion.operator, criterion.value);
                if (meetsRequirement) {
                    matching.push({
                        criterion: criterion.criterion,
                        patient_value: `${labResult.value} ${labResult.unit || ''}`,
                        match_type: 'range',
                        confidence: 0.85
                    });
                }
                else {
                    excluded.push({
                        criterion: criterion.criterion,
                        reason: `Lab value ${labResult.value} ${labResult.unit || ''} doesn't meet requirement`,
                        severity: 'major'
                    });
                }
            }
        });
        return { matching, excluded };
    }
    static checkLabValueRequirement(patientValue, operator, requiredValue) {
        const numPatientValue = Number(patientValue);
        const numRequiredValue = Number(requiredValue);
        if (isNaN(numPatientValue) || isNaN(numRequiredValue)) {
            return false;
        }
        switch (operator) {
            case '>=': return numPatientValue >= numRequiredValue;
            case '<=': return numPatientValue <= numRequiredValue;
            case '>': return numPatientValue > numRequiredValue;
            case '<': return numPatientValue < numRequiredValue;
            case '=': return Math.abs(numPatientValue - numRequiredValue) < 0.01;
            default: return false;
        }
    }
    static calculateOverallConfidence(detailedMatch, aiAnalysis) {
        const { matching, excluded } = detailedMatch;
        // Start with AI confidence if available
        let baseConfidence = aiAnalysis.confidence_score || 0.5;
        // Adjust based on exclusions
        const absoluteExclusions = excluded.filter(e => e.severity === 'absolute').length;
        const majorExclusions = excluded.filter(e => e.severity === 'major').length;
        const minorExclusions = excluded.filter(e => e.severity === 'minor').length;
        if (absoluteExclusions > 0) {
            return 0.0; // Cannot participate
        }
        // Penalty for exclusions
        baseConfidence -= (majorExclusions * 0.3 + minorExclusions * 0.1);
        // Bonus for strong matches
        const strongMatches = matching.filter(m => m.confidence >= 0.9).length;
        const goodMatches = matching.filter(m => m.confidence >= 0.7 && m.confidence < 0.9).length;
        baseConfidence += (strongMatches * 0.1 + goodMatches * 0.05);
        // Ensure confidence is between 0 and 1
        return Math.max(0, Math.min(1, baseConfidence));
    }
    static determineRecommendation(detailedMatch, aiAnalysis) {
        const confidence = this.calculateOverallConfidence(detailedMatch, aiAnalysis);
        const { excluded } = detailedMatch;
        const absoluteExclusions = excluded.filter(e => e.severity === 'absolute').length;
        const majorExclusions = excluded.filter(e => e.severity === 'major').length;
        if (absoluteExclusions > 0) {
            return 'not_suitable';
        }
        if (confidence >= 0.8 && majorExclusions === 0) {
            return 'highly_suitable';
        }
        if (confidence >= 0.6 && majorExclusions <= 1) {
            return 'suitable';
        }
        if (confidence >= 0.3) {
            return 'marginal';
        }
        return 'not_suitable';
    }
    static generateSearchQueryFromPatient(patient) {
        const conditions = patient.medical_history.conditions.map(c => c.name);
        const primaryCondition = conditions[0] || '';
        let query = primaryCondition;
        // Add demographic info to query
        if (patient.demographics.age > 65) {
            query += ' elderly';
        }
        else if (patient.demographics.age < 18) {
            query += ' pediatric';
        }
        return query;
    }
    static extractPrimaryCondition(patient) {
        const conditions = patient.medical_history.conditions;
        if (conditions.length === 0)
            return '';
        // Find the most recent active condition
        const activeConditions = conditions.filter(c => c.status === 'active');
        if (activeConditions.length > 0) {
            return activeConditions[0].name;
        }
        return conditions[0].name;
    }
    static calculateAgeRange(patientAge) {
        // Create a reasonable age range around the patient's age
        const minAge = Math.max(0, patientAge - 10);
        const maxAge = patientAge + 10;
        return [minAge, maxAge];
    }
    static assessSeverity(criterion) {
        const criterionLower = criterion.toLowerCase();
        if (criterionLower.includes('age') ||
            criterionLower.includes('pregnancy') ||
            criterionLower.includes('contraindication')) {
            return 'absolute';
        }
        if (criterionLower.includes('performance') ||
            criterionLower.includes('organ function') ||
            criterionLower.includes('laboratory')) {
            return 'major';
        }
        return 'minor';
    }
}
export default MatchingEngine;
