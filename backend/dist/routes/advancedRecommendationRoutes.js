import express from 'express';
import { AdvancedTrialRecommendationEngine } from '../services/advancedTrialRecommendationEngine.js';
const router = express.Router();
const recommendationEngine = new AdvancedTrialRecommendationEngine();
/**
 * POST /api/advanced-recommendations/analyze
 * Generate advanced trial recommendations for a patient
 */
router.post('/analyze', async (req, res) => {
    try {
        const patientProfile = req.body;
        // Validate required fields
        if (!patientProfile.demographics?.age || !patientProfile.conditions?.length) {
            return res.status(400).json({
                success: false,
                error: 'Missing required patient data',
                message: 'Patient demographics (age) and conditions are required'
            });
        }
        console.log(`🔍 Generating advanced recommendations for patient with ${patientProfile.conditions.length} conditions`);
        const recommendations = await recommendationEngine.generateRecommendations(patientProfile);
        res.json({
            success: true,
            data: recommendations,
            summary: {
                total_evaluated: recommendations.total_trials_evaluated,
                recommended_count: recommendations.recommended_trials.length,
                alternative_count: recommendations.alternative_trials.length,
                highest_score: recommendations.recommended_trials[0]?.overall_score || 0,
                urgent_priority: recommendations.recommended_trials.filter(t => t.recommendation_priority === 'urgent').length
            }
        });
    }
    catch (error) {
        console.error('Error generating advanced recommendations:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate recommendations',
            details: error.message
        });
    }
});
/**
 * POST /api/advanced-recommendations/score-trial
 * Score a specific trial against a patient profile
 */
router.post('/score-trial', async (req, res) => {
    try {
        const { patient_profile, trial_nct_id } = req.body;
        if (!patient_profile || !trial_nct_id) {
            return res.status(400).json({
                success: false,
                error: 'Missing required data',
                message: 'Both patient_profile and trial_nct_id are required'
            });
        }
        // Generate full recommendations to get the specific trial score
        const recommendations = await recommendationEngine.generateRecommendations(patient_profile);
        const targetTrial = [...recommendations.recommended_trials, ...recommendations.alternative_trials]
            .find(trial => trial.nct_id === trial_nct_id);
        if (!targetTrial) {
            return res.status(404).json({
                success: false,
                error: 'Trial not found or not eligible',
                message: `Trial ${trial_nct_id} was not found in eligible trials for this patient`
            });
        }
        res.json({
            success: true,
            data: {
                trial: targetTrial,
                interpretation: {
                    score_category: targetTrial.overall_score >= 0.8 ? 'Excellent Match' :
                        targetTrial.overall_score >= 0.6 ? 'Good Match' :
                            targetTrial.overall_score >= 0.4 ? 'Possible Match' : 'Poor Match',
                    key_strengths: targetTrial.match_reasoning,
                    potential_concerns: targetTrial.exclusion_risks,
                    recommendation: targetTrial.recommendation_priority === 'urgent' ? 'Contact immediately' :
                        targetTrial.recommendation_priority === 'high' ? 'High priority contact' :
                            targetTrial.recommendation_priority === 'medium' ? 'Consider contacting' :
                                'Lower priority option'
                }
            }
        });
    }
    catch (error) {
        console.error('Error scoring specific trial:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to score trial',
            details: error.message
        });
    }
});
/**
 * GET /api/advanced-recommendations/example-patient
 * Get an example patient profile for testing
 */
router.get('/example-patient', (req, res) => {
    const examplePatient = {
        demographics: {
            age: 58,
            gender: 'male',
            bmi: 27.5
        },
        conditions: [
            {
                name: 'Glioblastoma',
                status: 'active',
                severity: 'severe',
                stage: 'IV',
                biomarkers: {
                    mgmt: 'methylated',
                    idh1: 'wild-type'
                }
            }
        ],
        medications: [
            {
                name: 'Temozolomide',
                dosage: '150 mg/m2',
                status: 'active',
                class: 'alkylating_agent'
            },
            {
                name: 'Dexamethasone',
                dosage: '4 mg',
                status: 'active',
                class: 'corticosteroid'
            }
        ],
        labs: [
            {
                name: 'Hemoglobin',
                value: 11.2,
                unit: 'g/dL',
                status: 'abnormal',
                date: new Date().toISOString()
            },
            {
                name: 'Creatinine',
                value: 1.1,
                unit: 'mg/dL',
                status: 'normal',
                date: new Date().toISOString()
            }
        ],
        performance_status: {
            ecog: 1,
            karnofsky: 80
        },
        prior_treatments: [
            {
                type: 'surgery',
                status: 'completed',
                response: 'partial_resection'
            },
            {
                type: 'radiation',
                status: 'completed',
                response: 'stable_disease'
            }
        ],
        biomarkers: {
            mgmt: 'methylated',
            idh1: 'wild-type',
            egfr: 'amplified',
            tp53: 'mutated'
        }
    };
    res.json({
        success: true,
        data: examplePatient,
        description: 'Example glioblastoma patient profile for testing the recommendation engine',
        usage: 'POST this patient profile to /api/advanced-recommendations/analyze'
    });
});
/**
 * GET /api/advanced-recommendations/patient-schema
 * Get the patient profile schema
 */
router.get('/patient-schema', (req, res) => {
    const schema = {
        demographics: {
            age: 'number (required)',
            gender: 'string: male|female|other (required)',
            bmi: 'number (optional)'
        },
        conditions: {
            type: 'array (required, at least one)',
            structure: {
                name: 'string (required)',
                status: 'string: active|resolved|chronic (required)',
                severity: 'string (optional)',
                stage: 'string (optional)',
                biomarkers: 'object (optional)'
            }
        },
        medications: {
            type: 'array (optional)',
            structure: {
                name: 'string (required)',
                dosage: 'string (optional)',
                status: 'string: active|stopped (required)',
                class: 'string (optional)'
            }
        },
        labs: {
            type: 'array (optional)',
            structure: {
                name: 'string (required)',
                value: 'number (required)',
                unit: 'string (required)',
                status: 'string: normal|abnormal|critical (required)',
                date: 'string ISO date (required)'
            }
        },
        performance_status: {
            type: 'object (optional)',
            ecog: 'number 0-4 (optional)',
            karnofsky: 'number 0-100 (optional)'
        },
        prior_treatments: {
            type: 'array (optional)',
            structure: {
                type: 'string: surgery|chemotherapy|radiation|immunotherapy (required)',
                status: 'string: completed|ongoing|failed (required)',
                response: 'string (optional)'
            }
        },
        biomarkers: {
            type: 'object (optional)',
            description: 'Key-value pairs of biomarker names and values'
        }
    };
    res.json({
        success: true,
        data: schema,
        description: 'Complete schema for patient profile structure'
    });
});
/**
 * GET /api/advanced-recommendations/stats
 * Get recommendation engine statistics
 */
router.get('/stats', async (req, res) => {
    try {
        // This would normally come from the engine, but we'll simulate for now
        const stats = {
            total_trials_loaded: 75, // From our imported data
            engine_version: '1.0.0',
            supported_cancer_types: [
                'glioblastoma',
                'breast cancer',
                'lung cancer',
                'melanoma',
                'prostate cancer'
            ],
            scoring_factors: [
                'demographics_match',
                'condition_compatibility',
                'biomarker_alignment',
                'eligibility_criteria',
                'stage_compatibility',
                'treatment_history',
                'lab_compatibility',
                'performance_status'
            ],
            confidence_levels: ['high', 'medium', 'low'],
            priority_levels: ['urgent', 'high', 'medium', 'low'],
            last_updated: new Date().toISOString()
        };
        res.json({
            success: true,
            data: stats
        });
    }
    catch (error) {
        console.error('Error getting recommendation stats:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get stats',
            details: error.message
        });
    }
});
export default router;
