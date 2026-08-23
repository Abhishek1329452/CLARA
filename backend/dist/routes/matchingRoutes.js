import express from 'express';
import MatchingEngine from '../services/matchingEngine.js';
import { validateRequest, MatchingAnalysisSchema } from '../middleware/validation.js';
import { requireAuth, extractUserId } from '../middleware/auth.js';
import { getMatchingResults, getPatientsByUserId } from '../services/supabaseAdmin.js';
const router = express.Router();
// POST /api/matching/analyze - Analyze patient-trial match
router.post('/analyze', requireAuth, validateRequest(MatchingAnalysisSchema), async (req, res) => {
    try {
        const { patient_id, trial_id, include_explanation } = req.body;
        const userId = extractUserId(req);
        // Verify patient belongs to user
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patient_id);
        if (!patient) {
            return res.status(403).json({
                success: false,
                error: 'Access denied',
                message: 'Patient not found or access denied'
            });
        }
        const matchingResult = await MatchingEngine.analyzePatientTrialMatch(patient_id, patient, trial_id);
        // Remove sensitive data if needed
        const responseData = {
            ...matchingResult,
            ai_explanation: include_explanation !== false ? matchingResult.ai_explanation : undefined
        };
        res.json({
            success: true,
            data: responseData,
            metadata: {
                analysis_time: new Date().toISOString(),
                confidence_level: matchingResult.confidence_score >= 0.7 ? 'high' :
                    matchingResult.confidence_score >= 0.4 ? 'medium' : 'low'
            }
        });
    }
    catch (error) {
        console.error('Error in matching analysis:', error);
        res.status(500).json({
            success: false,
            error: 'Matching analysis failed',
            message: error.message
        });
    }
});
// POST /api/matching/find-trials - Find matching trials for a patient
router.post('/find-trials', requireAuth, async (req, res) => {
    try {
        const { patient_id, max_results = 10, min_confidence = 0.3 } = req.body;
        const userId = extractUserId(req);
        // Verify patient belongs to user
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patient_id);
        if (!patient) {
            return res.status(403).json({
                success: false,
                error: 'Access denied',
                message: 'Patient not found or access denied'
            });
        }
        const matchingResults = await MatchingEngine.findMatchingTrials(patient, max_results, min_confidence);
        res.json({
            success: true,
            data: {
                matches: matchingResults,
                total_found: matchingResults.length,
                search_criteria: {
                    min_confidence,
                    max_results,
                    patient_conditions: patient.medical_history.conditions.map(c => c.name)
                }
            },
            metadata: {
                search_time: new Date().toISOString(),
                patient_age: patient.demographics.age,
                patient_gender: patient.demographics.gender
            }
        });
    }
    catch (error) {
        console.error('Error finding matching trials:', error);
        res.status(500).json({
            success: false,
            error: 'Trial matching failed',
            message: error.message
        });
    }
});
// GET /api/matching/history/:patientId - Get matching history for a patient
router.get('/history/:patientId', requireAuth, async (req, res) => {
    try {
        const { patientId } = req.params;
        const limit = parseInt(req.query.limit) || 20;
        const userId = extractUserId(req);
        // Verify patient belongs to user
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patientId);
        if (!patient) {
            return res.status(403).json({
                success: false,
                error: 'Access denied',
                message: 'Patient not found or access denied'
            });
        }
        const matchingHistory = await getMatchingResults(patientId, limit);
        res.json({
            success: true,
            data: {
                matching_history: matchingHistory,
                total_count: matchingHistory.length,
                patient_info: {
                    id: patient.id,
                    patient_id: patient.patient_id,
                    age: patient.demographics.age,
                    conditions: patient.medical_history.conditions.length
                }
            }
        });
    }
    catch (error) {
        console.error('Error fetching matching history:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch matching history',
            message: error.message
        });
    }
});
// POST /api/matching/bulk-analyze - Analyze multiple patient-trial combinations
router.post('/bulk-analyze', requireAuth, async (req, res) => {
    try {
        const { patient_id, trial_ids } = req.body;
        const userId = extractUserId(req);
        if (!Array.isArray(trial_ids) || trial_ids.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid input',
                message: 'trial_ids must be a non-empty array'
            });
        }
        if (trial_ids.length > 20) {
            return res.status(400).json({
                success: false,
                error: 'Too many trials',
                message: 'Maximum 20 trials allowed per bulk analysis'
            });
        }
        // Verify patient belongs to user
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patient_id);
        if (!patient) {
            return res.status(403).json({
                success: false,
                error: 'Access denied',
                message: 'Patient not found or access denied'
            });
        }
        // Analyze each trial
        const analysisPromises = trial_ids.map(async (trialId) => {
            try {
                const result = await MatchingEngine.analyzePatientTrialMatch(patient_id, patient, trialId);
                return {
                    trial_id: trialId,
                    success: true,
                    result: result
                };
            }
            catch (error) {
                return {
                    trial_id: trialId,
                    success: false,
                    error: error.message
                };
            }
        });
        const analysisResults = await Promise.allSettled(analysisPromises);
        const successfulAnalyses = analysisResults
            .filter((result) => result.status === 'fulfilled')
            .map(result => result.value)
            .filter(analysis => analysis.success);
        const failedAnalyses = analysisResults
            .filter((result) => result.status === 'fulfilled')
            .map(result => result.value)
            .filter(analysis => !analysis.success);
        // Sort successful analyses by confidence score
        successfulAnalyses.sort((a, b) => b.result.confidence_score - a.result.confidence_score);
        res.json({
            success: true,
            data: {
                analyses: successfulAnalyses,
                failed_analyses: failedAnalyses,
                summary: {
                    total_requested: trial_ids.length,
                    successful: successfulAnalyses.length,
                    failed: failedAnalyses.length,
                    highly_suitable: successfulAnalyses.filter(a => a.result.recommendation === 'highly_suitable').length,
                    suitable: successfulAnalyses.filter(a => a.result.recommendation === 'suitable').length,
                    marginal: successfulAnalyses.filter(a => a.result.recommendation === 'marginal').length,
                    not_suitable: successfulAnalyses.filter(a => a.result.recommendation === 'not_suitable').length
                }
            }
        });
    }
    catch (error) {
        console.error('Error in bulk matching analysis:', error);
        res.status(500).json({
            success: false,
            error: 'Bulk analysis failed',
            message: error.message
        });
    }
});
// GET /api/matching/statistics/:patientId - Get matching statistics for a patient
router.get('/statistics/:patientId', requireAuth, async (req, res) => {
    try {
        const { patientId } = req.params;
        const userId = extractUserId(req);
        // Verify patient belongs to user
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patientId);
        if (!patient) {
            return res.status(403).json({
                success: false,
                error: 'Access denied',
                message: 'Patient not found or access denied'
            });
        }
        const matchingHistory = await getMatchingResults(patientId, 100); // Get more for statistics
        if (matchingHistory.length === 0) {
            return res.json({
                success: true,
                data: {
                    total_analyses: 0,
                    average_confidence: 0,
                    recommendation_breakdown: {},
                    recent_trends: []
                }
            });
        }
        const totalAnalyses = matchingHistory.length;
        const averageConfidence = matchingHistory.reduce((sum, match) => sum + match.confidence_score, 0) / totalAnalyses;
        const recommendationBreakdown = matchingHistory.reduce((acc, match) => {
            acc[match.recommendation] = (acc[match.recommendation] || 0) + 1;
            return acc;
        }, {});
        // Recent trends (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const recentMatches = matchingHistory.filter(match => new Date(match.created_at) > thirtyDaysAgo);
        res.json({
            success: true,
            data: {
                total_analyses: totalAnalyses,
                average_confidence: Math.round(averageConfidence * 100) / 100,
                recommendation_breakdown: recommendationBreakdown,
                recent_activity: {
                    last_30_days: recentMatches.length,
                    average_recent_confidence: recentMatches.length > 0
                        ? Math.round((recentMatches.reduce((sum, match) => sum + match.confidence_score, 0) / recentMatches.length) * 100) / 100
                        : 0
                },
                best_matches: matchingHistory
                    .filter(match => match.confidence_score >= 0.7)
                    .slice(0, 5)
                    .map(match => ({
                    trial_id: match.trial_id,
                    confidence_score: match.confidence_score,
                    recommendation: match.recommendation,
                    created_at: match.created_at
                }))
            }
        });
    }
    catch (error) {
        console.error('Error fetching matching statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch statistics',
            message: error.message
        });
    }
});
export default router;
