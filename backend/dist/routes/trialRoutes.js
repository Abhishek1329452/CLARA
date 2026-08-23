import express from 'express';
import ClinicalTrialsService from '../services/clinicalTrialsService.js';
import { validateRequest, SearchTrialsSchema } from '../middleware/validation.js';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
import { saveSearchHistory, supabaseAdmin } from '../services/supabaseAdmin.js';
const router = express.Router();
// GET /api/trials/search - Search clinical trials
router.get('/search', optionalAuth, validateRequest(SearchTrialsSchema), async (req, res) => {
    try {
        const { q, condition, phase, status, location, limit, offset } = req.query;
        const userId = extractUserId(req);
        const searchQuery = {
            query: q || '',
            filters: {
                condition,
                phase,
                status: status || 'RECRUITING',
                location
            },
            limit: limit || 50,
            offset: offset || 0
        };
        const result = await ClinicalTrialsService.searchTrials(searchQuery);
        // Save search history if user is authenticated
        if (userId && q) {
            await saveSearchHistory(userId, q, 'trial_search', result.total_count);
        }
        res.json({
            success: true,
            data: result,
            query_info: {
                query: searchQuery.query,
                filters_applied: searchQuery.filters,
                results_returned: result.trials.length,
                total_available: result.total_count,
                query_time_ms: result.query_time
            }
        });
    }
    catch (error) {
        console.error('Error in trial search:', error);
        res.status(500).json({
            success: false,
            error: 'Search failed',
            message: error.message
        });
    }
});
// GET /api/trials/:nctId - Get comprehensive trial details
router.get('/:nctId', optionalAuth, async (req, res) => {
    try {
        const { nctId } = req.params;
        if (!nctId || !nctId.match(/^NCT\d{8}$/)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid NCT ID',
                message: 'NCT ID must be in format NCTxxxxxxxx'
            });
        }
        // Get trial from CLARA database
        const { data: trial, error } = await supabaseAdmin
            .from('clinical_trials')
            .select('*')
            .eq('nct_id', nctId)
            .single();
        if (error || !trial) {
            // Try to fetch from ClinicalTrials.gov API as fallback
            console.log(`Trial ${nctId} not found in CLARA database, fetching from ClinicalTrials.gov API...`);
            try {
                const response = await fetch(`https://clinicaltrials.gov/api/v2/studies/${nctId}?format=json`);
                if (response.ok) {
                    const apiData = await response.json();
                    const protocol = apiData.protocolSection;
                    // Basic trial data from API
                    const apiTrial = {
                        nct_id: nctId,
                        title: protocol?.identificationModule?.briefTitle || 'Unknown Title',
                        official_title: protocol?.identificationModule?.officialTitle || '',
                        brief_summary: protocol?.descriptionModule?.briefSummary || '',
                        detailed_description: protocol?.descriptionModule?.detailedDescription || '',
                        status: protocol?.statusModule?.overallStatus || 'UNKNOWN',
                        conditions: protocol?.conditionsModule?.conditions || [],
                        phase: protocol?.designModule?.phases?.join(', ') || 'Not Specified',
                        study_type: protocol?.designModule?.studyType || 'INTERVENTIONAL',
                        eligibility_criteria: protocol?.eligibilityModule?.eligibilityCriteria || '',
                        min_age: protocol?.eligibilityModule?.minimumAge || null,
                        max_age: protocol?.eligibilityModule?.maximumAge || null,
                        sex: protocol?.eligibilityModule?.sex || null,
                        locations: protocol?.contactsLocationsModule?.locations || [],
                        sponsor: protocol?.sponsorCollaboratorsModule?.leadSponsor?.name || 'Unknown',
                        external_url: `https://clinicaltrials.gov/study/${nctId}`,
                        last_updated: new Date().toISOString()
                    };
                    return res.json({
                        success: true,
                        data: apiTrial,
                        metadata: {
                            source: 'ClinicalTrials.gov API (Live)',
                            last_updated: new Date().toISOString(),
                            external_reference: apiTrial.external_url
                        }
                    });
                }
            }
            catch (apiError) {
                console.error('API fallback failed:', apiError);
            }
            return res.status(404).json({
                success: false,
                error: 'Trial not found',
                message: `Trial with NCT ID ${nctId} not found in CLARA database or ClinicalTrials.gov`
            });
        }
        // Parse JSON fields and extract comprehensive data
        let category = 'unknown';
        let parsedStructuredCriteria = {};
        let briefSummary = '';
        try {
            parsedStructuredCriteria = typeof trial.structured_criteria === 'string'
                ? JSON.parse(trial.structured_criteria || '{}')
                : trial.structured_criteria || {};
            category = parsedStructuredCriteria.category || 'unknown';
            briefSummary = parsedStructuredCriteria.briefSummary || '';
        }
        catch (e) {
            // Skip parsing errors
        }
        const enhancedTrial = {
            ...trial,
            // Parse all JSON fields if they're strings
            conditions: Array.isArray(trial.conditions) ? trial.conditions :
                (typeof trial.conditions === 'string' ? JSON.parse(trial.conditions || '[]') : []),
            keywords: Array.isArray(trial.keywords) ? trial.keywords :
                (typeof trial.keywords === 'string' ? JSON.parse(trial.keywords || '[]') : []),
            locations: Array.isArray(trial.locations) ? trial.locations :
                (typeof trial.locations === 'string' ? JSON.parse(trial.locations || '[]') : []),
            sponsors: Array.isArray(trial.sponsors) ? trial.sponsors :
                (typeof trial.sponsors === 'string' ? JSON.parse(trial.sponsors || '[]') : []),
            interventions: Array.isArray(trial.interventions) ? trial.interventions :
                (typeof trial.interventions === 'string' ? JSON.parse(trial.interventions || '[]') : []),
            study_arms: Array.isArray(trial.study_arms) ? trial.study_arms :
                (typeof trial.study_arms === 'string' ? JSON.parse(trial.study_arms || '[]') : []),
            primary_outcomes: Array.isArray(trial.primary_outcomes) ? trial.primary_outcomes :
                (typeof trial.primary_outcomes === 'string' ? JSON.parse(trial.primary_outcomes || '[]') : []),
            secondary_outcomes: Array.isArray(trial.secondary_outcomes) ? trial.secondary_outcomes :
                (typeof trial.secondary_outcomes === 'string' ? JSON.parse(trial.secondary_outcomes || '[]') : []),
            // Structured criteria with all available data
            structured_criteria: parsedStructuredCriteria,
            design_info: typeof trial.design_info === 'object' ? trial.design_info :
                (typeof trial.design_info === 'string' ? JSON.parse(trial.design_info || '{}') : {}),
            // Additional fields for reference (empty for compatibility)
            references: {},
            study_docs: [],
            // Ensure all required fields exist with fallbacks
            brief_summary: trial.brief_summary || briefSummary || trial.detailed_description?.substring(0, 500) || '',
            detailed_description: trial.detailed_description || briefSummary || '',
            official_title: trial.official_title || trial.title || '',
            external_url: trial.external_url || trial.url || `https://clinicaltrials.gov/study/${trial.nct_id}`,
            url: trial.external_url || trial.url || `https://clinicaltrials.gov/study/${trial.nct_id}`,
            // CLARA-specific fields
            category: category,
            enrollment: trial.enrollment || 0,
            enrollment_type: trial.enrollment_type || 'Estimated',
            // Computed fields for better display
            has_detailed_info: !!(trial.detailed_description || trial.eligibility_criteria ||
                (trial.primary_outcomes && JSON.parse(trial.primary_outcomes || '[]').length > 0)),
            total_outcomes: (Array.isArray(trial.primary_outcomes) ? trial.primary_outcomes.length :
                (typeof trial.primary_outcomes === 'string' ? JSON.parse(trial.primary_outcomes || '[]').length : 0)) +
                (Array.isArray(trial.secondary_outcomes) ? trial.secondary_outcomes.length :
                    (typeof trial.secondary_outcomes === 'string' ? JSON.parse(trial.secondary_outcomes || '[]').length : 0)),
            location_count: Array.isArray(trial.locations) ? trial.locations.length :
                (typeof trial.locations === 'string' ? JSON.parse(trial.locations || '[]').length : 0)
        };
        res.json({
            success: true,
            data: enhancedTrial,
            metadata: {
                source: 'Local Database',
                last_updated: trial.last_updated,
                external_reference: trial.external_url
            }
        });
    }
    catch (error) {
        console.error('Error fetching trial details:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch trial',
            message: error.message
        });
    }
});
// POST /api/trials/extract-criteria - Extract and structure trial criteria
router.post('/extract-criteria', optionalAuth, async (req, res) => {
    try {
        const { nct_id, text } = req.body;
        if (!nct_id && !text) {
            return res.status(400).json({
                success: false,
                error: 'Missing required data',
                message: 'Either nct_id or text is required'
            });
        }
        let result;
        if (nct_id) {
            result = await ClinicalTrialsService.extractAndStructureCriteria(nct_id);
        }
        else {
            // Direct text processing - would need to implement this method
            return res.status(501).json({
                success: false,
                error: 'Not implemented',
                message: 'Direct text criteria extraction not yet implemented'
            });
        }
        res.json({
            success: true,
            data: result
        });
    }
    catch (error) {
        console.error('Error extracting criteria:', error);
        res.status(500).json({
            success: false,
            error: 'Criteria extraction failed',
            message: error.message
        });
    }
});
// GET /api/trials/:nctId/similar - Find similar trials
router.get('/:nctId/similar', optionalAuth, async (req, res) => {
    try {
        const { nctId } = req.params;
        const limit = parseInt(req.query.limit) || 5;
        // Get the source trial
        const sourceTrial = await ClinicalTrialsService.getTrialDetails(nctId);
        if (!sourceTrial) {
            return res.status(404).json({
                success: false,
                error: 'Source trial not found'
            });
        }
        // Find similar trials based on conditions
        const primaryCondition = sourceTrial.conditions[0];
        if (!primaryCondition) {
            return res.json({
                success: true,
                data: {
                    similar_trials: [],
                    total_count: 0
                }
            });
        }
        const searchResult = await ClinicalTrialsService.searchTrials({
            query: primaryCondition,
            filters: {
                condition: primaryCondition,
                status: 'RECRUITING',
                phase: sourceTrial.phase
            },
            limit: limit + 1 // Get one extra to exclude the source trial
        });
        // Remove the source trial from results
        const similarTrials = searchResult.trials.filter(trial => trial.nct_id !== nctId);
        res.json({
            success: true,
            data: {
                similar_trials: similarTrials.slice(0, limit),
                total_count: Math.max(0, searchResult.total_count - 1),
                based_on: {
                    condition: primaryCondition,
                    phase: sourceTrial.phase,
                    source_trial: nctId
                }
            }
        });
    }
    catch (error) {
        console.error('Error finding similar trials:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to find similar trials',
            message: error.message
        });
    }
});
// GET /api/trials/categories/popular - Get popular trial categories
router.get('/categories/popular', optionalAuth, async (req, res) => {
    try {
        // This would typically come from analytics data
        // For now, return common oncology categories
        const popularCategories = [
            {
                category: 'Breast Cancer',
                count: 1247,
                active_count: 342,
                trending: true
            },
            {
                category: 'Lung Cancer',
                count: 1156,
                active_count: 298,
                trending: false
            },
            {
                category: 'Immunotherapy',
                count: 892,
                active_count: 267,
                trending: true
            },
            {
                category: 'CAR-T Therapy',
                count: 234,
                active_count: 89,
                trending: true
            },
            {
                category: 'Alzheimer\'s Disease',
                count: 445,
                active_count: 123,
                trending: false
            },
            {
                category: 'Type 2 Diabetes',
                count: 678,
                active_count: 156,
                trending: false
            }
        ];
        res.json({
            success: true,
            data: {
                categories: popularCategories,
                last_updated: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error fetching popular categories:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch categories',
            message: error.message
        });
    }
});
export default router;
