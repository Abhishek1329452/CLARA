import express from 'express';
import { promises as fs } from 'fs';
import path from 'path';
const router = express.Router();
/**
 * GET /api/simple-trials/search
 * Search clinical trials from local dataset
 */
router.get('/search', async (req, res) => {
    try {
        const { q = '', cancer_type = '', phase = '', limit = '10' } = req.query;
        console.log(`🔍 Searching trials: query="${q}", cancer_type="${cancer_type}", phase="${phase}"`);
        // Load trials data
        const dataPath = path.join(process.cwd(), 'data', 'comprehensive_trials.json');
        try {
            await fs.access(dataPath);
        }
        catch {
            return res.status(503).json({
                success: false,
                error: 'Clinical trials database not available. Please run data import first.',
                help: 'Run: cd backend && node import-multiple-cancers.js'
            });
        }
        const trialsData = await fs.readFile(dataPath, 'utf-8');
        const allTrials = JSON.parse(trialsData);
        let results = allTrials;
        // Apply filters
        if (cancer_type) {
            results = results.filter(trial => trial.cancer_category.toLowerCase().includes(cancer_type.toString().toLowerCase()));
        }
        if (phase) {
            results = results.filter(trial => trial.phase.toLowerCase().includes(phase.toString().toLowerCase()));
        }
        // Apply text search
        if (q) {
            const searchTerm = q.toString().toLowerCase();
            results = results.filter(trial => trial.title.toLowerCase().includes(searchTerm) ||
                trial.conditions.some(condition => condition.toLowerCase().includes(searchTerm)) ||
                trial.eligibility_criteria.toLowerCase().includes(searchTerm) ||
                trial.nct_id.toLowerCase().includes(searchTerm) ||
                trial.sponsor.toLowerCase().includes(searchTerm));
        }
        // Apply limit
        const limitNum = parseInt(limit.toString()) || 10;
        const limitedResults = results.slice(0, limitNum);
        // Format results
        const formattedResults = limitedResults.map(trial => ({
            nct_id: trial.nct_id,
            title: trial.title,
            status: trial.status,
            cancer_type: trial.cancer_category,
            phase: trial.phase,
            conditions: trial.conditions,
            enrollment: trial.enrollment,
            sponsor: trial.sponsor,
            eligibility_preview: trial.eligibility_criteria.substring(0, 200) + '...',
            url: `https://clinicaltrials.gov/study/${trial.nct_id}`
        }));
        res.json({
            success: true,
            query: {
                search_term: q,
                cancer_type: cancer_type || null,
                phase: phase || null,
                limit: limitNum
            },
            results: {
                total_found: results.length,
                returned: formattedResults.length,
                trials: formattedResults
            }
        });
    }
    catch (error) {
        console.error('Error searching trials:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to search clinical trials',
            details: error.message
        });
    }
});
/**
 * GET /api/simple-trials/stats
 * Get database statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const dataPath = path.join(process.cwd(), 'data', 'comprehensive_trials.json');
        try {
            await fs.access(dataPath);
        }
        catch {
            return res.status(503).json({
                success: false,
                error: 'Clinical trials database not available'
            });
        }
        const trialsData = await fs.readFile(dataPath, 'utf-8');
        const trials = JSON.parse(trialsData);
        // Calculate statistics
        const byCategory = {};
        const byPhase = {};
        const byStatus = {};
        trials.forEach(trial => {
            byCategory[trial.cancer_category] = (byCategory[trial.cancer_category] || 0) + 1;
            byPhase[trial.phase] = (byPhase[trial.phase] || 0) + 1;
            byStatus[trial.status] = (byStatus[trial.status] || 0) + 1;
        });
        res.json({
            success: true,
            statistics: {
                total_trials: trials.length,
                last_updated: new Date().toISOString(),
                by_cancer_type: byCategory,
                by_phase: byPhase,
                by_status: byStatus
            }
        });
    }
    catch (error) {
        console.error('Error getting stats:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get trial statistics'
        });
    }
});
/**
 * GET /api/simple-trials/trial/:nctId
 * Get specific trial details
 */
router.get('/trial/:nctId', async (req, res) => {
    try {
        const { nctId } = req.params;
        const dataPath = path.join(process.cwd(), 'data', 'comprehensive_trials.json');
        const trialsData = await fs.readFile(dataPath, 'utf-8');
        const trials = JSON.parse(trialsData);
        const trial = trials.find(t => t.nct_id.toLowerCase() === nctId.toLowerCase());
        if (!trial) {
            return res.status(404).json({
                success: false,
                error: `Trial ${nctId} not found in database`
            });
        }
        res.json({
            success: true,
            trial: {
                ...trial,
                url: `https://clinicaltrials.gov/study/${trial.nct_id}`,
                conditions_count: trial.conditions.length,
                eligibility_word_count: trial.eligibility_criteria.split(' ').length
            }
        });
    }
    catch (error) {
        console.error('Error getting trial details:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get trial details'
        });
    }
});
/**
 * GET /api/simple-trials/cancer-types
 * Get available cancer types
 */
router.get('/cancer-types', async (req, res) => {
    try {
        const dataPath = path.join(process.cwd(), 'data', 'comprehensive_trials.json');
        const trialsData = await fs.readFile(dataPath, 'utf-8');
        const trials = JSON.parse(trialsData);
        const cancerTypes = [...new Set(trials.map(t => t.cancer_category))];
        res.json({
            success: true,
            cancer_types: cancerTypes.map(type => ({
                name: type,
                count: trials.filter(t => t.cancer_category === type).length
            }))
        });
    }
    catch (error) {
        console.error('Error getting cancer types:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get cancer types'
        });
    }
});
// Create an alias for the main search endpoint at /search (without prefix)
router.get('/', async (req, res) => {
    // Redirect to the search endpoint
    const queryParams = new URLSearchParams(req.query).toString();
    const searchUrl = `/search${queryParams ? '?' + queryParams : ''}`;
    // Forward the request to the search endpoint
    try {
        // Re-use the search logic
        const { q = '', cancer_type = '', phase = '', limit = '10' } = req.query;
        console.log(`🔍 Searching trials via alias: query="${q}", cancer_type="${cancer_type}", phase="${phase}"`);
        // Load trials data
        const dataPath = path.join(process.cwd(), 'data', 'comprehensive_trials.json');
        try {
            await fs.access(dataPath);
        }
        catch {
            return res.status(503).json({
                success: false,
                error: 'Clinical trials database not available. Please run data import first.',
                help: 'Run: cd backend && node import-multiple-cancers.js'
            });
        }
        const trialsData = await fs.readFile(dataPath, 'utf-8');
        const allTrials = JSON.parse(trialsData);
        let results = allTrials;
        // Apply filters
        if (cancer_type) {
            results = results.filter(trial => trial.cancer_category.toLowerCase().includes(cancer_type.toString().toLowerCase()));
        }
        if (phase) {
            results = results.filter(trial => trial.phase.toLowerCase().includes(phase.toString().toLowerCase()));
        }
        // Apply text search
        if (q) {
            const searchTerm = q.toString().toLowerCase();
            results = results.filter(trial => trial.title.toLowerCase().includes(searchTerm) ||
                trial.conditions.some(condition => condition.toLowerCase().includes(searchTerm)) ||
                trial.eligibility_criteria.toLowerCase().includes(searchTerm) ||
                trial.nct_id.toLowerCase().includes(searchTerm) ||
                trial.sponsor.toLowerCase().includes(searchTerm));
        }
        // Apply limit
        const limitNum = parseInt(limit.toString()) || 10;
        const limitedResults = results.slice(0, limitNum);
        // Format results to match frontend expectations
        const formattedResults = limitedResults.map(trial => ({
            id: trial.nct_id, // Add id field
            nct_id: trial.nct_id,
            title: trial.title,
            status: trial.status,
            conditions: trial.conditions,
            phase: trial.phase,
            enrollment: trial.enrollment,
            sponsors: [{ name: trial.sponsor }], // Convert to array format
            url: `https://clinicaltrials.gov/study/${trial.nct_id}`,
            eligibility_criteria: trial.eligibility_criteria,
            study_type: 'Interventional', // Default value
            last_updated: new Date().toISOString(),
            locations: [], // Empty for now
            interventions: [] // Empty for now
        }));
        res.json({
            success: true,
            data: {
                trials: formattedResults,
                total_count: results.length,
                query: {
                    search_term: q,
                    cancer_type: cancer_type || null,
                    phase: phase || null,
                    limit: limitNum
                }
            }
        });
    }
    catch (error) {
        console.error('Error in alias search:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to search clinical trials',
            details: error.message
        });
    }
});
export default router;
