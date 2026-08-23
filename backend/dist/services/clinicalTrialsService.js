import axios from 'axios';
import NodeCache from 'node-cache';
import { saveTrial, getTrialByNctId, supabaseAdmin } from './supabaseAdmin.js';
import GeminiService from './geminiService.js';
import ClaraDataService from './realDataService.js';
// Cache for 30 minutes
const cache = new NodeCache({ stdTTL: 1800 });
const CT_API_BASE_URL = 'https://clinicaltrials.gov/api/v2';
export class ClinicalTrialsService {
    static async searchTrials(query) {
        const startTime = Date.now();
        const cacheKey = `search:${JSON.stringify(query)}`;
        // Check cache first
        const cached = cache.get(cacheKey);
        if (cached) {
            console.log('Returning cached search results');
            return cached;
        }
        try {
            // Search CLARA database first
            console.log('Searching CLARA clinical trials database');
            const claraResults = await this.searchClaraDatabase(query);
            // If we have good CLARA results, use them
            if (claraResults.trials.length > 0) {
                const result = {
                    trials: claraResults.trials,
                    total_count: claraResults.total_count,
                    query_time: Date.now() - startTime,
                    suggestions: this.generateSearchSuggestions(query.query || ''),
                    source: 'CLARA Database (Oncology & Neurology)'
                };
                cache.set(cacheKey, result);
                return result;
            }
            // If no local results, try live API as fallback
            console.log('No local results found, fetching from ClinicalTrials.gov API v2');
            const realDataResult = await ClaraDataService.searchTrials(query.query || '', query.filters || {});
            // Store new trials in database for future reference
            await this.storeTrialsInDatabase(realDataResult.trials);
            const result = {
                trials: realDataResult.trials,
                total_count: realDataResult.totalCount,
                query_time: Date.now() - startTime,
                suggestions: this.generateSearchSuggestions(query.query || ''),
                source: 'ClinicalTrials.gov API v2 (Live Fallback)'
            };
            cache.set(cacheKey, result);
            return result;
        }
        catch (error) {
            console.error('Both local database and real API failed:', error);
            // Return sample data if everything fails - for development/demo purposes
            const sampleTrials = this.getSampleTrials(query.query || '', query.filters || {});
            const result = {
                trials: sampleTrials,
                total_count: sampleTrials.length,
                query_time: Date.now() - startTime,
                suggestions: this.generateSearchSuggestions(query.query || ''),
                source: 'Sample Data (Demo Mode)'
            };
            return result;
        }
    }
    static async getTrialDetails(nctId) {
        const cacheKey = `trial:${nctId}`;
        // Check cache
        const cached = cache.get(cacheKey);
        if (cached) {
            return cached;
        }
        try {
            // Try real API first for latest data
            console.log(`Fetching trial ${nctId} from ClinicalTrials.gov API v2`);
            const realTrial = await ClaraDataService.getTrialByNctId(nctId);
            if (realTrial) {
                // Store in database for future reference
                await saveTrial(realTrial);
                cache.set(cacheKey, realTrial);
                return realTrial;
            }
            // Fallback to database if not found in API
            let trial = await getTrialByNctId(nctId);
            if (!trial) {
                // Fetch from API if not in database
                trial = await this.fetchTrialFromAPI(nctId);
                if (trial) {
                    // Store in database for future use
                    await saveTrial(trial);
                }
            }
            if (trial) {
                cache.set(cacheKey, trial);
            }
            return trial;
        }
        catch (error) {
            console.error(`Error fetching trial ${nctId}:`, error);
            return null;
        }
    }
    static async extractAndStructureCriteria(nctId) {
        const trial = await this.getTrialDetails(nctId);
        if (!trial || !trial.eligibility_criteria) {
            throw new Error('Trial not found or has no eligibility criteria');
        }
        const cacheKey = `criteria:${nctId}`;
        const cached = cache.get(cacheKey);
        if (cached) {
            return cached;
        }
        try {
            const structuredCriteria = await GeminiService.extractCriteria(trial.eligibility_criteria);
            // Update trial with structured criteria
            await saveTrial({
                ...trial,
                structured_criteria: structuredCriteria.result
            });
            cache.set(cacheKey, structuredCriteria);
            return structuredCriteria;
        }
        catch (error) {
            console.error(`Error extracting criteria for trial ${nctId}:`, error);
            throw error;
        }
    }
    static async fetchFromClinicalTrialsAPI(query) {
        const params = new URLSearchParams();
        // Build query string
        let queryString = query.query || '';
        if (query.filters?.condition) {
            queryString += ` AND AREA[ConditionSearch]${query.filters.condition}`;
        }
        if (query.filters?.phase) {
            queryString += ` AND AREA[Phase]${query.filters.phase}`;
        }
        if (query.filters?.status) {
            queryString += ` AND AREA[OverallStatus]${query.filters.status}`;
        }
        params.append('query.cond', queryString);
        params.append('query.locn', query.filters?.location || '');
        params.append('filter.overallStatus', query.filters?.status || 'RECRUITING');
        params.append('aggFilters', 'ages:child,adult,older_adult');
        params.append('countTotal', 'true');
        params.append('pageSize', String(query.limit || 50));
        params.append('pageToken', String(query.offset || 0));
        const response = await axios.get(`${CT_API_BASE_URL}/studies`, {
            params,
            timeout: 30000,
            headers: {
                'User-Agent': 'CLARA-Medical-AI/1.0',
            }
        });
        const studies = response.data.studies || [];
        const totalCount = response.data.totalCount || 0;
        const trials = studies.map(this.transformAPIStudyToTrial);
        return { trials, total_count: totalCount };
    }
    static async fetchTrialFromAPI(nctId) {
        try {
            const response = await axios.get(`${CT_API_BASE_URL}/studies/${nctId}`, {
                timeout: 15000,
                headers: {
                    'User-Agent': 'CLARA-Medical-AI/1.0',
                }
            });
            if (!response.data.protocolSection) {
                return null;
            }
            return this.transformAPIStudyToTrial(response.data);
        }
        catch (error) {
            console.error(`Error fetching trial ${nctId} from API:`, error);
            return null;
        }
    }
    static transformAPIStudyToTrial(apiStudy) {
        const protocol = apiStudy.protocolSection;
        const identification = protocol?.identificationModule;
        const status = protocol?.statusModule;
        const description = protocol?.descriptionModule;
        const conditions = protocol?.conditionsModule;
        const design = protocol?.designModule;
        const eligibility = protocol?.eligibilityModule;
        const contacts = protocol?.contactsModule;
        const sponsors = protocol?.sponsorCollaboratorsModule;
        return {
            id: identification?.nctId || '',
            nct_id: identification?.nctId || '',
            title: identification?.briefTitle || '',
            status: status?.overallStatus || 'UNKNOWN',
            conditions: conditions?.conditions || [],
            interventions: this.extractInterventions(protocol?.armsInterventionsModule),
            eligibility_criteria: eligibility ? this.formatEligibilityCriteria(eligibility) : '',
            locations: this.extractLocations(contacts?.locationModule),
            sponsors: this.extractSponsors(sponsors),
            study_type: design?.studyType || 'INTERVENTIONAL',
            phase: design?.phases?.[0] || null,
            enrollment: status?.enrollmentInfo?.count || 0,
            last_updated: status?.lastUpdateSubmitDate || new Date().toISOString(),
            url: `https://clinicaltrials.gov/study/${identification?.nctId}`
        };
    }
    static extractInterventions(armsModule) {
        if (!armsModule?.interventions)
            return [];
        return armsModule.interventions.map((intervention) => `${intervention.type}: ${intervention.name}`);
    }
    static formatEligibilityCriteria(eligibility) {
        const criteria = [];
        if (eligibility.eligibilityCriteria) {
            criteria.push(eligibility.eligibilityCriteria);
        }
        if (eligibility.healthyVolunteers) {
            criteria.push(`Healthy volunteers: ${eligibility.healthyVolunteers}`);
        }
        if (eligibility.sex) {
            criteria.push(`Gender: ${eligibility.sex}`);
        }
        if (eligibility.minimumAge || eligibility.maximumAge) {
            criteria.push(`Age: ${eligibility.minimumAge || 'No minimum'} - ${eligibility.maximumAge || 'No maximum'}`);
        }
        return criteria.join('\n\n');
    }
    static extractLocations(locationModule) {
        if (!locationModule?.locations)
            return [];
        return locationModule.locations.map((location) => ({
            facility: location.facility || 'Unknown',
            city: location.city || '',
            state: location.state || '',
            country: location.country || '',
            status: location.status || 'UNKNOWN',
            contact: location.contacts?.[0] ? {
                name: location.contacts[0].name,
                phone: location.contacts[0].phone,
                email: location.contacts[0].email
            } : undefined
        }));
    }
    static extractSponsors(sponsorsModule) {
        const sponsors = [];
        if (sponsorsModule?.leadSponsor) {
            sponsors.push({
                name: sponsorsModule.leadSponsor.name,
                type: 'lead'
            });
        }
        if (sponsorsModule?.collaborators) {
            sponsorsModule.collaborators.forEach((collab) => {
                sponsors.push({
                    name: collab.name,
                    type: 'collaborator'
                });
            });
        }
        return sponsors;
    }
    static async storeTrialsInDatabase(trials) {
        const promises = trials.map(trial => saveTrial(trial).catch(error => {
            console.error(`Failed to store trial ${trial.nct_id}:`, error);
        }));
        await Promise.allSettled(promises);
    }
    static async searchClaraDatabase(query) {
        try {
            // Start with base query - show ALL trials, not just recruiting
            let dbQuery = supabaseAdmin
                .from('clinical_trials')
                .select('*');
            // Apply text search across multiple fields
            if (query.query) {
                const searchTerm = query.query.toLowerCase();
                dbQuery = dbQuery.or(`title.ilike.%${searchTerm}%,` +
                    `detailed_description.ilike.%${searchTerm}%,` +
                    `official_title.ilike.%${searchTerm}%,` +
                    `eligibility_criteria.ilike.%${searchTerm}%`);
            }
            // Apply status filter (default to active trials if no specific query)
            if (query.filters?.status) {
                dbQuery = dbQuery.eq('status', query.filters.status);
            }
            else if (!query.query) {
                // If no search term, show active trials by default
                dbQuery = dbQuery.in('status', ['RECRUITING', 'NOT_YET_RECRUITING', 'ACTIVE_NOT_RECRUITING']);
            }
            // Apply phase filter
            if (query.filters?.phase) {
                dbQuery = dbQuery.ilike('phase', `%${query.filters.phase}%`);
            }
            // Apply category filter based on condition
            if (query.filters?.condition) {
                const condition = query.filters.condition.toLowerCase();
                if (condition.includes('cancer') || condition.includes('tumor') || condition.includes('oncology')) {
                    dbQuery = dbQuery.like('structured_criteria', '%"category":"oncology"%');
                }
                else if (condition.includes('alzheimer') || condition.includes('neuro') || condition.includes('brain') || condition.includes('parkinson')) {
                    dbQuery = dbQuery.like('structured_criteria', '%"category":"neurology"%');
                }
            }
            // Apply limit with higher default to show more trials
            const limit = query.limit || 100;
            dbQuery = dbQuery.limit(limit);
            const { data, error } = await dbQuery;
            if (error) {
                console.error('CLARA database search error:', error);
                return { trials: [], total_count: 0 };
            }
            // Transform to expected format
            const trials = (data || []).map(trial => {
                // Extract category and other data from structured_criteria
                let category = 'unknown';
                let structuredCriteria = {};
                try {
                    structuredCriteria = typeof trial.structured_criteria === 'string'
                        ? JSON.parse(trial.structured_criteria || '{}')
                        : trial.structured_criteria || {};
                    category = structuredCriteria.category || 'unknown';
                }
                catch (e) {
                    // Skip parsing errors
                }
                return {
                    id: trial.id,
                    nct_id: trial.nct_id,
                    title: trial.title,
                    official_title: trial.official_title,
                    status: trial.status,
                    conditions: Array.isArray(trial.conditions) ? trial.conditions :
                        (typeof trial.conditions === 'string' ? JSON.parse(trial.conditions || '[]') : []),
                    interventions: Array.isArray(trial.interventions) ? trial.interventions :
                        (typeof trial.interventions === 'string' ? JSON.parse(trial.interventions || '[]') : []),
                    eligibility_criteria: trial.eligibility_criteria || '',
                    locations: Array.isArray(trial.locations) ? trial.locations :
                        (typeof trial.locations === 'string' ? JSON.parse(trial.locations || '[]') : []),
                    sponsors: Array.isArray(trial.sponsors) ? trial.sponsors :
                        (typeof trial.sponsors === 'string' ? JSON.parse(trial.sponsors || '[]') : []),
                    study_type: trial.study_type || 'INTERVENTIONAL',
                    phase: trial.phase,
                    enrollment: trial.enrollment || 0,
                    last_updated: trial.last_updated || new Date().toISOString(),
                    url: trial.external_url || trial.url || `https://clinicaltrials.gov/study/${trial.nct_id}`,
                    // Additional fields for comprehensive display
                    brief_summary: trial.detailed_description?.substring(0, 500) || '',
                    detailed_description: trial.detailed_description || '',
                    primary_outcomes: Array.isArray(trial.primary_outcomes) ? trial.primary_outcomes :
                        (typeof trial.primary_outcomes === 'string' ? JSON.parse(trial.primary_outcomes || '[]') : []),
                    secondary_outcomes: Array.isArray(trial.secondary_outcomes) ? trial.secondary_outcomes :
                        (typeof trial.secondary_outcomes === 'string' ? JSON.parse(trial.secondary_outcomes || '[]') : []),
                    study_arms: Array.isArray(trial.study_arms) ? trial.study_arms :
                        (typeof trial.study_arms === 'string' ? JSON.parse(trial.study_arms || '[]') : []),
                    category: category
                };
            });
            return {
                trials,
                total_count: trials.length
            };
        }
        catch (error) {
            console.error('Error searching CLARA database:', error);
            return { trials: [], total_count: 0 };
        }
    }
    static generateSearchSuggestions(query) {
        const suggestions = [
            `${query} phase 2`,
            `${query} phase 3`,
            `${query} recruiting`,
            `${query} oncology`,
            `${query} immunotherapy`
        ];
        return suggestions.slice(0, 3);
    }
    static getSampleTrials(query, filters) {
        const sampleTrials = [
            {
                id: 'sample-1',
                nct_id: 'NCT12345678',
                title: 'Phase 2 Study of Immunotherapy in Advanced Cancer',
                status: 'RECRUITING',
                conditions: ['Cancer', 'Immunotherapy', 'Oncology'],
                interventions: ['Drug: Pembrolizumab', 'Drug: Nivolumab'],
                eligibility_criteria: 'Inclusion: Age 18+, advanced cancer, ECOG 0-1. Exclusion: Prior immunotherapy.',
                locations: [
                    {
                        facility: 'Memorial Sloan Kettering Cancer Center',
                        city: 'New York',
                        state: 'NY',
                        country: 'United States',
                        status: 'RECRUITING'
                    }
                ],
                sponsors: [{ name: 'Memorial Sloan Kettering Cancer Center', type: 'lead' }],
                study_type: 'INTERVENTIONAL',
                phase: 'Phase 2',
                enrollment: 150,
                last_updated: new Date().toISOString(),
                url: 'https://clinicaltrials.gov/study/NCT12345678'
            },
            {
                id: 'sample-2',
                nct_id: 'NCT87654321',
                title: 'Phase 3 Trial of CAR-T Cell Therapy for Lymphoma',
                status: 'RECRUITING',
                conditions: ['Lymphoma', 'CAR-T', 'Hematology'],
                interventions: ['Biological: CAR-T Cell Therapy'],
                eligibility_criteria: 'Inclusion: Age 18-70, relapsed/refractory lymphoma. Exclusion: Active infection.',
                locations: [
                    {
                        facility: 'MD Anderson Cancer Center',
                        city: 'Houston',
                        state: 'TX',
                        country: 'United States',
                        status: 'RECRUITING'
                    }
                ],
                sponsors: [{ name: 'MD Anderson Cancer Center', type: 'lead' }],
                study_type: 'INTERVENTIONAL',
                phase: 'Phase 3',
                enrollment: 200,
                last_updated: new Date().toISOString(),
                url: 'https://clinicaltrials.gov/study/NCT87654321'
            },
            {
                id: 'sample-3',
                nct_id: 'NCT11223344',
                title: 'Diabetes Prevention Study with Lifestyle Intervention',
                status: 'RECRUITING',
                conditions: ['Diabetes', 'Prevention', 'Lifestyle'],
                interventions: ['Behavioral: Lifestyle Modification'],
                eligibility_criteria: 'Inclusion: Age 35-65, pre-diabetes, BMI 25-40. Exclusion: Type 1 diabetes.',
                locations: [
                    {
                        facility: 'Johns Hopkins Hospital',
                        city: 'Baltimore',
                        state: 'MD',
                        country: 'United States',
                        status: 'RECRUITING'
                    }
                ],
                sponsors: [{ name: 'Johns Hopkins University', type: 'lead' }],
                study_type: 'INTERVENTIONAL',
                phase: null,
                enrollment: 300,
                last_updated: new Date().toISOString(),
                url: 'https://clinicaltrials.gov/study/NCT11223344'
            },
            {
                id: 'sample-4',
                nct_id: 'NCT55667788',
                title: 'Phase 1 Study of Novel Gene Therapy for Rare Disease',
                status: 'RECRUITING',
                conditions: ['Rare Disease', 'Gene Therapy', 'Genetic Disorder'],
                interventions: ['Genetic: Gene Therapy Vector'],
                eligibility_criteria: 'Inclusion: Age 12+, confirmed genetic diagnosis. Exclusion: Severe organ dysfunction.',
                locations: [
                    {
                        facility: 'Boston Children\'s Hospital',
                        city: 'Boston',
                        state: 'MA',
                        country: 'United States',
                        status: 'RECRUITING'
                    }
                ],
                sponsors: [{ name: 'Boston Children\'s Hospital', type: 'lead' }],
                study_type: 'INTERVENTIONAL',
                phase: 'Phase 1',
                enrollment: 25,
                last_updated: new Date().toISOString(),
                url: 'https://clinicaltrials.gov/study/NCT55667788'
            },
            {
                id: 'sample-5',
                nct_id: 'NCT99887766',
                title: 'Cardiovascular Prevention Trial with New Medication',
                status: 'RECRUITING',
                conditions: ['Cardiovascular Disease', 'Prevention', 'Heart Disease'],
                interventions: ['Drug: Experimental Statin'],
                eligibility_criteria: 'Inclusion: Age 45-75, high cholesterol, family history. Exclusion: Current statin use.',
                locations: [
                    {
                        facility: 'Cleveland Clinic',
                        city: 'Cleveland',
                        state: 'OH',
                        country: 'United States',
                        status: 'RECRUITING'
                    }
                ],
                sponsors: [{ name: 'Cleveland Clinic', type: 'lead' }],
                study_type: 'INTERVENTIONAL',
                phase: 'Phase 2',
                enrollment: 500,
                last_updated: new Date().toISOString(),
                url: 'https://clinicaltrials.gov/study/NCT99887766'
            }
        ];
        // Filter trials based on query and filters
        let filteredTrials = sampleTrials;
        if (query) {
            const queryLower = query.toLowerCase();
            filteredTrials = filteredTrials.filter(trial => trial.title.toLowerCase().includes(queryLower) ||
                trial.conditions.some(condition => condition.toLowerCase().includes(queryLower)) ||
                trial.eligibility_criteria.toLowerCase().includes(queryLower));
        }
        if (filters.condition) {
            filteredTrials = filteredTrials.filter(trial => trial.conditions.some(condition => condition.toLowerCase().includes(filters.condition.toLowerCase())));
        }
        if (filters.status) {
            filteredTrials = filteredTrials.filter(trial => trial.status === filters.status);
        }
        if (filters.phase) {
            filteredTrials = filteredTrials.filter(trial => trial.phase === filters.phase);
        }
        return filteredTrials;
    }
}
export default ClinicalTrialsService;
