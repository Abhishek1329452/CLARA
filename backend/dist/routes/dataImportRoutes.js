import express from 'express';
import { supabase } from '../config/supabase.js';
import { importAllData, importQuickDemo } from '../scripts/importAllData.js';
import { optionalAuth } from '../middleware/auth.js';
const router = express.Router();
// GET /api/data-import/stats - Get import statistics
router.get('/stats', optionalAuth, async (req, res) => {
    try {
        // Get counts from all imported data tables
        const [trialsResult, patientsResult, biomarkersResult, labsResult] = await Promise.allSettled([
            supabase.from('clinical_trials').select('count', { count: 'exact', head: true }),
            supabase.from('patients').select('count', { count: 'exact', head: true }),
            supabase.from('cancer_biomarkers').select('count', { count: 'exact', head: true }),
            supabase.from('lab_results').select('count', { count: 'exact', head: true })
        ]);
        // Get status breakdown for trials
        const { data: trialsByStatus } = await supabase
            .from('clinical_trials')
            .select('status')
            .then(result => {
            if (result.data) {
                const statusCounts = result.data.reduce((acc, trial) => {
                    acc[trial.status] = (acc[trial.status] || 0) + 1;
                    return acc;
                }, {});
                return { data: statusCounts };
            }
            return { data: {} };
        });
        // Get cancer type breakdown for patients
        const { data: patientsByCancer } = await supabase
            .from('patients')
            .select('medical_history')
            .then(result => {
            if (result.data) {
                const cancerCounts = result.data.reduce((acc, patient) => {
                    const cancerType = patient.medical_history?.cancer_type || 'Unknown';
                    acc[cancerType] = (acc[cancerType] || 0) + 1;
                    return acc;
                }, {});
                return { data: cancerCounts };
            }
            return { data: {} };
        });
        const stats = {
            summary: {
                clinical_trials: trialsResult.status === 'fulfilled' ? (trialsResult.value.count || 0) : 0,
                patients: patientsResult.status === 'fulfilled' ? (patientsResult.value.count || 0) : 0,
                biomarker_profiles: biomarkersResult.status === 'fulfilled' ? (biomarkersResult.value.count || 0) : 0,
                lab_results: labsResult.status === 'fulfilled' ? (labsResult.value.count || 0) : 0
            },
            breakdown: {
                trials_by_status: trialsByStatus || {},
                patients_by_cancer_type: patientsByCancer || {}
            },
            last_updated: new Date().toISOString()
        };
        res.json({
            success: true,
            data: stats
        });
    }
    catch (error) {
        console.error('Error getting import stats:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get import statistics',
            message: error.message
        });
    }
});
// GET /api/data-import/trials - Get all imported trials with pagination
router.get('/trials', optionalAuth, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const offset = (page - 1) * limit;
        const { data: trials, error, count } = await supabase
            .from('clinical_trials')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);
        if (error) {
            throw error;
        }
        res.json({
            success: true,
            data: {
                trials: trials || [],
                pagination: {
                    page,
                    limit,
                    total: count || 0,
                    total_pages: Math.ceil((count || 0) / limit)
                }
            }
        });
    }
    catch (error) {
        console.error('Error getting imported trials:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get imported trials',
            message: error.message
        });
    }
});
// GET /api/data-import/patients - Get all imported patients with pagination
router.get('/patients', optionalAuth, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const offset = (page - 1) * limit;
        const { data: patients, error, count } = await supabase
            .from('patients')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);
        if (error) {
            throw error;
        }
        res.json({
            success: true,
            data: {
                patients: patients || [],
                pagination: {
                    page,
                    limit,
                    total: count || 0,
                    total_pages: Math.ceil((count || 0) / limit)
                }
            }
        });
    }
    catch (error) {
        console.error('Error getting imported patients:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get imported patients',
            message: error.message
        });
    }
});
// POST /api/data-import/match - Match patient to trials using imported data
router.post('/match', optionalAuth, async (req, res) => {
    try {
        const { patient_id } = req.body;
        if (!patient_id) {
            return res.status(400).json({
                success: false,
                error: 'Missing patient_id',
                message: 'Patient ID is required'
            });
        }
        // Get patient data
        const { data: patient, error: patientError } = await supabase
            .from('patients')
            .select('*')
            .eq('patient_id', patient_id)
            .single();
        if (patientError || !patient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found',
                message: `Patient with ID ${patient_id} not found`
            });
        }
        // Get patient's biomarker data
        const { data: biomarkers } = await supabase
            .from('cancer_biomarkers')
            .select('*')
            .eq('patient_id', patient.id);
        // Simple matching logic based on cancer type
        const cancerType = patient.medical_history?.cancer_type?.toLowerCase() || '';
        let conditionFilter = '';
        if (cancerType.includes('breast'))
            conditionFilter = 'breast cancer';
        else if (cancerType.includes('lung') || cancerType.includes('nsclc'))
            conditionFilter = 'lung cancer';
        else if (cancerType.includes('glioblastoma') || cancerType.includes('brain'))
            conditionFilter = 'glioblastoma';
        else if (cancerType.includes('melanoma'))
            conditionFilter = 'melanoma';
        else if (cancerType.includes('pancreatic'))
            conditionFilter = 'pancreatic cancer';
        // Search for matching trials
        const { data: matchingTrials, error: trialsError } = await supabase
            .from('clinical_trials')
            .select('*')
            .or(`conditions.cs.{${conditionFilter}},title.ilike.%${conditionFilter}%`)
            .eq('status', 'RECRUITING')
            .limit(10);
        if (trialsError) {
            throw trialsError;
        }
        // Calculate simple match scores
        const matches = (matchingTrials || []).map(trial => {
            let score = 50; // Base score
            // Boost score for exact condition match
            if (trial.conditions?.some((condition) => condition.toLowerCase().includes(cancerType))) {
                score += 30;
            }
            // Boost for phase compatibility (avoid phase 1 unless early stage)
            if (trial.phase && !trial.phase.includes('1')) {
                score += 10;
            }
            // Random variation for demo purposes
            score += Math.floor(Math.random() * 10);
            return {
                trial,
                match_score: Math.min(score, 100),
                match_reasons: [
                    `Cancer type compatibility: ${cancerType}`,
                    `Trial status: ${trial.status}`,
                    trial.phase ? `Study phase: ${trial.phase}` : 'Phase not specified'
                ],
                compatibility: score > 70 ? 'High' : score > 50 ? 'Medium' : 'Low'
            };
        });
        // Sort by match score
        matches.sort((a, b) => b.match_score - a.match_score);
        res.json({
            success: true,
            data: {
                patient: {
                    patient_id: patient.patient_id,
                    cancer_type: cancerType,
                    demographics: patient.demographics
                },
                matches: matches.slice(0, 5), // Top 5 matches
                total_trials_searched: matchingTrials?.length || 0,
                biomarker_data_available: biomarkers?.length > 0
            }
        });
    }
    catch (error) {
        console.error('Error matching patient to trials:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to match patient to trials',
            message: error.message
        });
    }
});
// POST /api/data-import/run - Trigger data import (for demo purposes)
router.post('/run', optionalAuth, async (req, res) => {
    try {
        const { type = 'quick' } = req.body;
        // Start import in background
        const importPromise = type === 'full' ? importAllData() : importQuickDemo();
        // Don't wait for completion, return immediately
        res.json({
            success: true,
            message: `${type === 'full' ? 'Full' : 'Quick'} data import started`,
            estimated_duration: type === 'full' ? '30-60 minutes' : '5-10 minutes',
            note: 'Import is running in the background. Check /api/data-import/stats for progress.'
        });
        // Let import run in background
        importPromise
            .then(stats => {
            console.log('Background import completed:', stats);
        })
            .catch(error => {
            console.error('Background import failed:', error);
        });
    }
    catch (error) {
        console.error('Error starting data import:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to start data import',
            message: error.message
        });
    }
});
// GET /api/data-import/biomarkers/:patient_id - Get biomarker data for a patient
router.get('/biomarkers/:patient_id', optionalAuth, async (req, res) => {
    try {
        const { patient_id } = req.params;
        // First get the patient UUID
        const { data: patient } = await supabase
            .from('patients')
            .select('id')
            .eq('patient_id', patient_id)
            .single();
        if (!patient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found'
            });
        }
        // Get biomarker data
        const { data: biomarkers, error } = await supabase
            .from('cancer_biomarkers')
            .select('*')
            .eq('patient_id', patient.id);
        if (error) {
            throw error;
        }
        // Get lab results
        const { data: labResults } = await supabase
            .from('lab_results')
            .select('*')
            .eq('patient_id', patient.id)
            .order('test_date', { ascending: false });
        res.json({
            success: true,
            data: {
                patient_id,
                biomarkers: biomarkers || [],
                lab_results: labResults || [],
                summary: {
                    biomarker_profiles: biomarkers?.length || 0,
                    lab_tests: labResults?.length || 0,
                    last_test_date: labResults?.[0]?.test_date || null
                }
            }
        });
    }
    catch (error) {
        console.error('Error getting biomarker data:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get biomarker data',
            message: error.message
        });
    }
});
export default router;
