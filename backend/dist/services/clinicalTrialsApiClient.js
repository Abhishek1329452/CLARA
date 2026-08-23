import axios from 'axios';
import { supabaseAdmin } from './supabaseAdmin.js';
export class ClinicalTrialsApiClient {
    baseUrl = 'https://clinicaltrials.gov/api/v2';
    defaultPageSize = 100;
    requestDelay = 1000; // 1 second between requests to be respectful
    constructor() { }
    /**
     * Fetch studies with pagination support
     */
    async fetchStudies(options = {}) {
        const { query, conditions = [], pageSize = this.defaultPageSize, nextPageToken, filters = {} } = options;
        try {
            const url = `${this.baseUrl}/studies`;
            const params = {
                format: 'json',
                pageSize: Math.min(pageSize, 1000), // API max is 1000
            };
            // Add pagination token if provided
            if (nextPageToken) {
                params.pageToken = nextPageToken;
            }
            // Add query parameters
            if (query) {
                params['query.cond'] = query;
            }
            // Add condition filters
            if (conditions.length > 0) {
                params['query.cond'] = conditions.join(' OR ');
            }
            // Add additional filters
            Object.entries(filters).forEach(([key, value]) => {
                if (value !== undefined && value !== null && value !== '') {
                    params[key] = value;
                }
            });
            console.log(`Fetching studies from ClinicalTrials.gov with params:`, params);
            const response = await axios.get(url, {
                params,
                timeout: 30000, // 30 second timeout
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'CLARA-Clinical-Trial-Matcher/1.0'
                }
            });
            if (!response.data) {
                throw new Error('No data received from ClinicalTrials.gov API');
            }
            console.log(`Received ${response.data.studies?.length || 0} studies from API`);
            return response.data;
        }
        catch (error) {
            if (axios.isAxiosError(error)) {
                console.error('API request failed:', {
                    status: error.response?.status,
                    statusText: error.response?.statusText,
                    data: error.response?.data,
                    url: error.config?.url,
                    params: error.config?.params
                });
                throw new Error(`ClinicalTrials.gov API error: ${error.response?.status} - ${error.response?.statusText}`);
            }
            console.error('Unexpected error fetching studies:', error);
            throw new Error(`Failed to fetch studies: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Fetch studies for specific cancer conditions
     */
    async fetchOncologyStudies(options = {}) {
        const cancerTerms = [
            'cancer',
            'carcinoma',
            'sarcoma',
            'lymphoma',
            'leukemia',
            'melanoma',
            'glioblastoma',
            'glioma',
            'breast cancer',
            'lung cancer',
            'colorectal cancer',
            'prostate cancer',
            'ovarian cancer',
            'pancreatic cancer',
            'brain tumor',
            'neoplasm',
            'oncology',
            'malignancy',
            'tumor'
        ];
        return this.fetchStudies({
            conditions: cancerTerms,
            ...options
        });
    }
    /**
     * Transform API study to our database format with comprehensive details
     */
    transformStudyToDbFormat(study) {
        const protocol = study.protocolSection;
        // Extract comprehensive data
        const conditions = protocol.conditionsModule?.conditions || [];
        const phases = protocol.designModule?.phases || [];
        const phase = phases.length > 0 ? phases.join(', ') : 'Not Specified';
        // Extract detailed sponsor information
        const sponsors = [];
        if (protocol.sponsorCollaboratorsModule?.leadSponsor) {
            sponsors.push({
                name: protocol.sponsorCollaboratorsModule.leadSponsor.name,
                type: 'lead',
                class: protocol.sponsorCollaboratorsModule.leadSponsor.class || 'Unknown'
            });
        }
        if (protocol.sponsorCollaboratorsModule?.collaborators) {
            protocol.sponsorCollaboratorsModule.collaborators.forEach((collab) => {
                sponsors.push({
                    name: collab.name,
                    type: 'collaborator',
                    class: collab.class || 'Unknown'
                });
            });
        }
        // Extract detailed interventions with descriptions
        const interventions = protocol.armsInterventionsModule?.interventions?.map((intervention) => ({
            type: intervention.type,
            name: intervention.name,
            description: intervention.description || '',
            armGroupLabels: intervention.armGroupLabels || [],
            otherNames: intervention.otherNames || []
        })) || [];
        // Extract study arms
        const arms = protocol.armsInterventionsModule?.armGroups?.map((arm) => ({
            label: arm.label,
            type: arm.type,
            description: arm.description || '',
            interventionNames: arm.interventionNames || []
        })) || [];
        // Extract detailed locations with contact info
        const locations = protocol.contactsLocationsModule?.locations?.map((location) => ({
            facility: location.facility,
            city: location.city,
            state: location.state,
            zip: location.zip,
            country: location.country,
            status: location.status || 'Unknown',
            contacts: location.contacts?.map((contact) => ({
                name: contact.name,
                role: contact.role,
                phone: contact.phone,
                email: contact.email
            })) || []
        })) || [];
        // Extract outcomes (primary and secondary)
        const outcomes = {
            primary: protocol.outcomesModule?.primaryOutcomes?.map((outcome) => ({
                measure: outcome.measure,
                description: outcome.description || '',
                timeFrame: outcome.timeFrame || ''
            })) || [],
            secondary: protocol.outcomesModule?.secondaryOutcomes?.map((outcome) => ({
                measure: outcome.measure,
                description: outcome.description || '',
                timeFrame: outcome.timeFrame || ''
            })) || []
        };
        // Extract study design details
        const designInfo = {
            allocation: protocol.designModule?.designInfo?.allocation,
            interventionModel: protocol.designModule?.designInfo?.interventionModel,
            interventionModelDescription: protocol.designModule?.designInfo?.interventionModelDescription,
            primaryPurpose: protocol.designModule?.designInfo?.primaryPurpose,
            masking: protocol.designModule?.designInfo?.maskingInfo?.masking,
            maskingDescription: protocol.designModule?.designInfo?.maskingInfo?.maskingDescription,
            whoMasked: protocol.designModule?.designInfo?.maskingInfo?.whoMasked || []
        };
        // Extract enrollment info
        const enrollmentInfo = protocol.statusModule?.enrollmentInfo || {};
        const enrollment = enrollmentInfo.count || 0;
        const enrollmentType = enrollmentInfo.type || 'Estimated';
        // Extract comprehensive description
        const descriptions = {
            brief: protocol.descriptionModule?.briefSummary || '',
            detailed: protocol.descriptionModule?.detailedDescription || ''
        };
        // Extract keywords
        const keywords = protocol.conditionsModule?.keywords || [];
        // Extract references and links
        const references = {
            references: protocol.referencesModule?.references?.map((ref) => ({
                pmid: ref.pmid,
                type: ref.type,
                citation: ref.citation
            })) || [],
            seeAlsoLinks: protocol.referencesModule?.seeAlsoLinks?.map((link) => ({
                label: link.label,
                url: link.url
            })) || []
        };
        // Enhanced structured criteria with more details
        const structuredCriteria = {
            minimumAge: protocol.eligibilityModule?.minimumAge,
            maximumAge: protocol.eligibilityModule?.maximumAge,
            sex: protocol.eligibilityModule?.sex,
            gender: protocol.eligibilityModule?.gender,
            genderBased: protocol.eligibilityModule?.genderBased,
            genderDescription: protocol.eligibilityModule?.genderDescription,
            healthyVolunteers: protocol.eligibilityModule?.healthyVolunteers,
            populationDescription: protocol.eligibilityModule?.populationDescription,
            samplingMethod: protocol.eligibilityModule?.samplingMethod,
            stdAges: protocol.eligibilityModule?.stdAges || []
        };
        return {
            nct_id: protocol.identificationModule.nctId,
            title: protocol.identificationModule.briefTitle,
            official_title: protocol.identificationModule.officialTitle || '',
            status: this.normalizeStatus(protocol.statusModule.overallStatus),
            conditions: JSON.stringify(conditions),
            keywords: JSON.stringify(keywords),
            interventions: JSON.stringify(interventions),
            study_arms: JSON.stringify(arms),
            eligibility_criteria: protocol.eligibilityModule?.eligibilityCriteria || '',
            structured_criteria: JSON.stringify(structuredCriteria),
            locations: JSON.stringify(locations),
            sponsors: JSON.stringify(sponsors),
            study_type: protocol.designModule?.studyType || 'Interventional',
            phase,
            enrollment,
            enrollment_type: enrollmentType,
            design_info: JSON.stringify(designInfo),
            primary_outcomes: JSON.stringify(outcomes.primary),
            secondary_outcomes: JSON.stringify(outcomes.secondary),
            brief_summary: descriptions.brief,
            detailed_description: descriptions.detailed,
            start_date: protocol.statusModule?.startDateStruct?.date || null,
            completion_date: protocol.statusModule?.primaryCompletionDateStruct?.date || null,
            last_update_posted: protocol.statusModule?.lastUpdatePostedDateStruct?.date || null,
            first_posted: protocol.statusModule?.studyFirstPostedDateStruct?.date || null,
            results_first_posted: protocol.statusModule?.resultsFirstPostedDateStruct?.date || null,
            disposition_first_posted: protocol.statusModule?.dispositionFirstPostedDateStruct?.date || null,
            last_updated: new Date().toISOString(),
            references: JSON.stringify(references),
            study_docs: JSON.stringify(protocol.documentSection?.studyDocuments || []),
            // Keep external URL for reference but we'll use local details
            external_url: `https://clinicaltrials.gov/study/${protocol.identificationModule.nctId}`,
            created_at: new Date().toISOString()
        };
    }
    /**
     * Normalize status values to match our database constraints
     */
    normalizeStatus(status) {
        const statusMap = {
            'RECRUITING': 'RECRUITING',
            'NOT_YET_RECRUITING': 'NOT_YET_RECRUITING',
            'ACTIVE_NOT_RECRUITING': 'ACTIVE_NOT_RECRUITING',
            'ENROLLING_BY_INVITATION': 'ENROLLING_BY_INVITATION',
            'COMPLETED': 'COMPLETED',
            'SUSPENDED': 'SUSPENDED',
            'TERMINATED': 'TERMINATED',
            'WITHDRAWN': 'WITHDRAWN',
            'UNKNOWN': 'UNKNOWN'
        };
        return statusMap[status.toUpperCase()] || 'UNKNOWN';
    }
    /**
     * Save study to Supabase database
     */
    async saveStudyToDatabase(studyData) {
        try {
            const { error } = await supabaseAdmin
                .from('clinical_trials')
                .upsert(studyData, {
                onConflict: 'nct_id',
                ignoreDuplicates: false
            });
            if (error) {
                throw new Error(`Database error: ${error.message}`);
            }
        }
        catch (error) {
            console.error(`Failed to save study ${studyData.nct_id}:`, error);
            throw error;
        }
    }
    /**
     * Import studies with progress tracking and error handling
     */
    async importStudies(options = {}) {
        const { oncologyOnly = false, batchSize = 50, maxStudies, onProgress } = options;
        let progress = {
            total: 0,
            processed: 0,
            errors: 0
        };
        let nextPageToken;
        let hasMorePages = true;
        console.log(`Starting clinical trials import (oncologyOnly: ${oncologyOnly})`);
        try {
            while (hasMorePages && (!maxStudies || progress.processed < maxStudies)) {
                // Add delay between requests to be respectful to the API
                if (nextPageToken) {
                    await new Promise(resolve => setTimeout(resolve, this.requestDelay));
                }
                // Determine remaining studies if maxStudies is set
                const remainingStudies = maxStudies ? maxStudies - progress.processed : undefined;
                const currentPageSize = remainingStudies
                    ? Math.min(batchSize, remainingStudies)
                    : batchSize;
                // Fetch studies
                const response = oncologyOnly
                    ? await this.fetchOncologyStudies({
                        pageSize: currentPageSize,
                        nextPageToken
                    })
                    : await this.fetchStudies({
                        pageSize: currentPageSize,
                        nextPageToken
                    });
                if (!response.studies || response.studies.length === 0) {
                    console.log('No more studies to process');
                    break;
                }
                // Update total count on first page
                if (progress.total === 0) {
                    progress.total = response.totalCount || response.studies.length;
                }
                // Process studies in current batch
                for (const study of response.studies) {
                    try {
                        const studyData = this.transformStudyToDbFormat(study);
                        await this.saveStudyToDatabase(studyData);
                        progress.processed++;
                        progress.lastProcessedId = studyData.nct_id;
                        // Call progress callback if provided
                        if (onProgress) {
                            onProgress({ ...progress });
                        }
                        // Stop if we've reached the maximum
                        if (maxStudies && progress.processed >= maxStudies) {
                            break;
                        }
                    }
                    catch (error) {
                        progress.errors++;
                        console.error(`Error processing study:`, error);
                        // Continue processing other studies even if one fails
                        continue;
                    }
                }
                // Check for next page
                nextPageToken = response.nextPageToken;
                hasMorePages = !!nextPageToken && response.studies.length > 0;
                console.log(`Processed batch: ${progress.processed}/${progress.total || '?'} studies (${progress.errors} errors)`);
            }
            console.log(`Import completed: ${progress.processed} studies processed, ${progress.errors} errors`);
            return progress;
        }
        catch (error) {
            console.error('Import failed:', error);
            throw error;
        }
    }
    /**
     * Get count of studies in database
     */
    async getDatabaseStudyCount() {
        try {
            const { count, error } = await supabaseAdmin
                .from('clinical_trials')
                .select('*', { count: 'exact', head: true });
            if (error) {
                throw new Error(`Failed to get study count: ${error.message}`);
            }
            return count || 0;
        }
        catch (error) {
            console.error('Error getting database study count:', error);
            return 0;
        }
    }
    /**
     * Verify data integrity
     */
    async verifyImport() {
        try {
            // Get basic counts
            const { data: totalData, error: totalError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true });
            if (totalError)
                throw totalError;
            // Get active studies count
            const { data: activeData, error: activeError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .in('status', ['RECRUITING', 'ACTIVE_NOT_RECRUITING', 'ENROLLING_BY_INVITATION']);
            if (activeError)
                throw activeError;
            // Get studies with conditions
            const { data: conditionsData, error: conditionsError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .not('conditions', 'eq', '[]');
            if (conditionsError)
                throw conditionsError;
            // Get phase distribution
            const { data: phaseData, error: phaseError } = await supabaseAdmin
                .from('clinical_trials')
                .select('phase');
            if (phaseError)
                throw phaseError;
            const studiesByPhase = {};
            phaseData?.forEach(study => {
                const phase = study.phase || 'Not Specified';
                studiesByPhase[phase] = (studiesByPhase[phase] || 0) + 1;
            });
            // Get recently updated (last 7 days)
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            const { data: recentData, error: recentError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .gte('last_updated', sevenDaysAgo.toISOString());
            if (recentError)
                throw recentError;
            return {
                totalStudies: totalData?.length || 0,
                activeStudies: activeData?.length || 0,
                studiesWithConditions: conditionsData?.length || 0,
                studiesByPhase,
                recentlyUpdated: recentData?.length || 0
            };
        }
        catch (error) {
            console.error('Error verifying import:', error);
            throw error;
        }
    }
}
export default ClinicalTrialsApiClient;
