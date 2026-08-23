import express from 'express';
import { validateRequest } from '../middleware/validation.js';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
import ClaraDataService from '../services/realDataService.js';
import { z } from 'zod';
const router = express.Router();
// Validation schemas
const PatientMatchingSchema = z.object({
    body: z.object({
        patient: z.object({
            demographics: z.object({
                age: z.number().min(0).max(120),
                gender: z.enum(['male', 'female', 'other']),
            }),
            conditions: z.array(z.string()).min(1),
            biomarkers: z.record(z.string()).optional(),
            lab_results: z.record(z.union([z.number(), z.string()])).optional(),
            performance_status: z.object({
                ecog_score: z.number().min(0).max(5).optional(),
                karnofsky_score: z.number().min(0).max(100).optional(),
            }).optional(),
            prior_treatments: z.array(z.string()).optional(),
            contraindications: z.array(z.string()).optional(),
        }),
        preferences: z.object({
            max_distance: z.number().optional(),
            preferred_locations: z.array(z.string()).optional(),
            trial_phases: z.array(z.string()).optional(),
            exclude_placebo: z.boolean().optional(),
        }).optional(),
    })
});
// POST /api/intelligent-matching/match - Perform intelligent trial matching
router.post('/match', optionalAuth, validateRequest(PatientMatchingSchema), async (req, res) => {
    try {
        const { patient, preferences } = req.body;
        const userId = extractUserId(req);
        console.log('Starting intelligent trial matching for patient with conditions:', patient.conditions);
        // Perform matching using the CLARA data service
        const matchingResult = await ClaraDataService.performMatching(patient);
        // Add additional insights
        const insights = generateMatchingInsights(patient, matchingResult.matches);
        // Prepare response
        const response = {
            success: true,
            data: {
                patient_summary: {
                    primary_condition: patient.conditions[0],
                    age: patient.demographics.age,
                    gender: patient.demographics.gender,
                    biomarker_profile: patient.biomarkers || {},
                    eligibility_factors: {
                        age_range: getAgeEligibilityRange(patient.demographics.age),
                        performance_status: patient.performance_status?.ecog_score || 'Not specified',
                        key_biomarkers: Object.keys(patient.biomarkers || {})
                    }
                },
                matching_results: {
                    total_matches: matchingResult.matches.length,
                    high_confidence: matchingResult.matches.filter((m) => m.matchScore >= 80).length,
                    medium_confidence: matchingResult.matches.filter((m) => m.matchScore >= 60 && m.matchScore < 80).length,
                    low_confidence: matchingResult.matches.filter((m) => m.matchScore < 60).length,
                    matches: matchingResult.matches.map((match) => ({
                        trial: {
                            nct_id: match.trial.nct_id,
                            title: match.trial.title,
                            status: match.trial.status,
                            phase: match.trial.phase,
                            conditions: match.trial.conditions,
                            locations: match.trial.locations?.slice(0, 3) || [], // Limit to top 3 locations
                            brief_summary: match.trial.brief_summary,
                            url: match.trial.url
                        },
                        match_analysis: {
                            confidence_score: match.matchScore,
                            confidence_level: getConfidenceLevel(match.matchScore),
                            match_reasons: match.matchReasons || [],
                            potential_barriers: identifyPotentialBarriers(patient, match.trial),
                            biomarker_compatibility: match.biomarkerCompatibility || { compatible: [], incompatible: [], unknown: [] }
                        },
                        recommendation: {
                            priority: getPriorityLevel(match.matchScore),
                            next_steps: generateNextSteps(match.matchScore, match.trial),
                            discussion_points: generateDiscussionPoints(patient, match.trial)
                        }
                    }))
                },
                matching_insights: insights,
                metadata: {
                    matching_algorithm: 'CLARA Intelligent Matching v2.0',
                    data_sources: ['ClinicalTrials.gov API v2', 'Real-time eligibility analysis'],
                    generated_at: new Date().toISOString(),
                    total_trials_analyzed: matchingResult.totalTrialsConsidered || 0
                }
            }
        };
        res.json(response);
    }
    catch (error) {
        console.error('Error in intelligent matching:', error);
        res.status(500).json({
            success: false,
            error: 'Matching failed',
            message: error.message
        });
    }
});
// GET /api/intelligent-matching/sample-patients - Get sample patient profiles for demo
router.get('/sample-patients', optionalAuth, async (req, res) => {
    try {
        const samplePatients = await ClaraDataService.getSyntheticPatients();
        res.json({
            success: true,
            data: {
                patients: samplePatients,
                source: 'Synthea Synthetic Patient Data',
                note: 'These are realistic but synthetic patient profiles for demonstration purposes'
            }
        });
    }
    catch (error) {
        console.error('Error fetching sample patients:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch sample patients',
            message: error.message
        });
    }
});
// GET /api/intelligent-matching/biomarker-data/:patientId - Get biomarker data for patient
router.get('/biomarker-data/:patientId', optionalAuth, async (req, res) => {
    try {
        const { patientId } = req.params;
        const biomarkerData = await ClaraDataService.getCancerBiomarkers(patientId);
        res.json({
            success: true,
            data: biomarkerData,
            source: 'TCIA Cancer Biomarker Database (Simulated)'
        });
    }
    catch (error) {
        console.error('Error fetching biomarker data:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch biomarker data',
            message: error.message
        });
    }
});
// POST /api/intelligent-matching/explain - Get AI explanation of matching results
router.post('/explain', optionalAuth, async (req, res) => {
    try {
        const { patient, trial, match_score } = req.body;
        // Generate AI explanation (in production, this would use Gemini AI)
        const explanation = generateAIExplanation(patient, trial, match_score);
        res.json({
            success: true,
            data: {
                explanation,
                generated_at: new Date().toISOString(),
                ai_model: 'CLARA Matching Explainer v1.0'
            }
        });
    }
    catch (error) {
        console.error('Error generating explanation:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate explanation',
            message: error.message
        });
    }
});
// Helper functions
function generateMatchingInsights(patient, matches) {
    const topMatch = matches[0];
    const avgScore = matches.reduce((sum, m) => sum + m.matchScore, 0) / matches.length;
    return {
        summary: {
            best_match_score: topMatch?.matchScore || 0,
            average_score: Math.round(avgScore),
            matching_trials: matches.length,
            recommended_action: topMatch?.matchScore >= 80 ? 'Highly recommended for discussion with oncologist' :
                topMatch?.matchScore >= 60 ? 'Consider discussing with healthcare team' :
                    'Additional evaluation may be needed'
        },
        key_findings: [
            `Primary condition "${patient.conditions[0]}" matched ${matches.length} recruiting trials`,
            `Age ${patient.demographics.age} is eligible for ${matches.filter((m) => m.matchReasons.some((r) => r.includes('age'))).length} trials`,
            `${matches.filter((m) => m.matchScore >= 80).length} trials show high compatibility`,
            patient.biomarkers ? `Biomarker profile matches ${matches.filter((m) => m.biomarkerCompatibility.compatible.length > 0).length} trials` : 'No biomarker data available for enhanced matching'
        ],
        recommendations: [
            'Discuss top-ranked trials with your oncologist',
            'Consider geographic proximity when selecting trials',
            'Review biomarker requirements with your medical team',
            'Ask about trial timeline and treatment schedule'
        ]
    };
}
function getConfidenceLevel(score) {
    if (score >= 80)
        return 'High';
    if (score >= 60)
        return 'Medium';
    return 'Low';
}
function getPriorityLevel(score) {
    if (score >= 80)
        return 'high';
    if (score >= 60)
        return 'medium';
    return 'low';
}
function identifyPotentialBarriers(patient, trial) {
    const barriers = [];
    // Age barriers
    if (patient.demographics.age > 75) {
        barriers.push('Age may be a limiting factor for some trials');
    }
    // Performance status barriers
    if (patient.performance_status?.ecog_score > 2) {
        barriers.push('Performance status may limit eligibility');
    }
    // Geographic barriers
    if (trial.locations && trial.locations.length === 0) {
        barriers.push('No location information available');
    }
    // Prior treatment barriers
    if (patient.prior_treatments && patient.prior_treatments.length > 3) {
        barriers.push('Extensive prior treatments may affect eligibility');
    }
    return barriers;
}
function generateNextSteps(score, trial) {
    const steps = [];
    if (score >= 80) {
        steps.push('Schedule consultation with trial coordinator');
        steps.push('Gather required medical records and test results');
        steps.push('Discuss trial participation with oncologist');
    }
    else if (score >= 60) {
        steps.push('Review detailed eligibility criteria with medical team');
        steps.push('Consider additional biomarker testing if needed');
        steps.push('Evaluate trial logistics and timeline');
    }
    else {
        steps.push('Consider alternative trials with higher compatibility');
        steps.push('Discuss with healthcare team about improving eligibility');
        steps.push('Monitor for similar trials that may open in the future');
    }
    return steps;
}
function generateDiscussionPoints(patient, trial) {
    return [
        `How does this ${trial.phase} trial compare to current standard treatment?`,
        'What are the potential benefits and risks of participation?',
        'What is the time commitment and visit schedule?',
        'Are there any biomarker tests needed for eligibility?',
        'What happens if the treatment doesn\'t work or causes side effects?'
    ];
}
function getAgeEligibilityRange(age) {
    if (age < 18)
        return 'Pediatric trials only';
    if (age < 65)
        return 'Adult trials (18-65)';
    if (age < 75)
        return 'Adult trials (65-75)';
    return 'Geriatric considerations (75+)';
}
function generateAIExplanation(patient, trial, matchScore) {
    // This would use Gemini AI in production
    return `Based on the patient's profile with ${patient.conditions?.[0] || 'the specified condition'} and the trial "${trial.title}", ` +
        `the match score of ${matchScore}% indicates ${getConfidenceLevel(matchScore).toLowerCase()} compatibility. ` +
        `Key matching factors include age eligibility (${patient.demographics?.age} years), ` +
        `condition alignment, and performance status. ` +
        (matchScore >= 80 ? 'This trial shows excellent compatibility and warrants immediate discussion with the healthcare team.' :
            matchScore >= 60 ? 'This trial shows moderate compatibility and may be worth considering alongside other options.' :
                'This trial shows limited compatibility and alternative options should be prioritized.');
}
export default router;
