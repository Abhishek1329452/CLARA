import axios from 'axios';
import NodeCache from 'node-cache';
// Cache for 1 hour
const cache = new NodeCache({ stdTTL: 3600 });
// ClinicalTrials.gov API v2 endpoints
const TRIALS_ENDPOINTS = {
    // Get recruiting cancer trials with full eligibility criteria
    cancer: 'https://clinicaltrials.gov/api/v2/studies?query.cond=cancer&filter.overallStatus=RECRUITING&pageSize=50&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,PrimaryOutcomeMeasure,SecondaryOutcomeMeasure,LocationFacility,LocationCity,LocationState,LocationCountry,LocationStatus,SponsorName,ResponsiblePartyType,InterventionType,InterventionName,InterventionDescription,EnrollmentCount,StudyFirstSubmitDate,LastUpdateSubmitDate,CompletionDate,PrimaryCompletionDate,OverallStatus,LeadSponsorName',
    // Specific cancer types
    glioblastoma: 'https://clinicaltrials.gov/api/v2/studies?query.cond=glioblastoma&filter.overallStatus=RECRUITING&pageSize=20&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,LocationFacility,LocationCity,LocationState,LocationCountry,EnrollmentCount,OverallStatus,LeadSponsorName',
    breastCancer: 'https://clinicaltrials.gov/api/v2/studies?query.cond=breast+cancer&filter.overallStatus=RECRUITING&pageSize=20&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,LocationFacility,LocationCity,LocationState,LocationCountry,EnrollmentCount,OverallStatus,LeadSponsorName',
    lymphoma: 'https://clinicaltrials.gov/api/v2/studies?query.cond=lymphoma&filter.overallStatus=RECRUITING&pageSize=20&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,LocationFacility,LocationCity,LocationState,LocationCountry,EnrollmentCount,OverallStatus,LeadSponsorName',
    alzheimer: 'https://clinicaltrials.gov/api/v2/studies?query.cond=alzheimer&filter.overallStatus=RECRUITING&pageSize=20&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,LocationFacility,LocationCity,LocationState,LocationCountry,EnrollmentCount,OverallStatus,LeadSponsorName',
    diabetes: 'https://clinicaltrials.gov/api/v2/studies?query.cond=diabetes&filter.overallStatus=RECRUITING&pageSize=20&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,LocationFacility,LocationCity,LocationState,LocationCountry,EnrollmentCount,OverallStatus,LeadSponsorName',
    // Search by query
    search: (query) => `https://clinicaltrials.gov/api/v2/studies?query.cond=${encodeURIComponent(query)}&filter.overallStatus=RECRUITING&pageSize=50&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,LocationFacility,LocationCity,LocationState,LocationCountry,EnrollmentCount,OverallStatus,LeadSponsorName,InterventionType,InterventionName`,
    // Get specific trial by ID
    specificTrial: (nctId) => `https://clinicaltrials.gov/api/v2/studies/${nctId}?fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription,Phase,StudyType,PrimaryOutcomeMeasure,SecondaryOutcomeMeasure,LocationFacility,LocationCity,LocationState,LocationCountry,LocationStatus,SponsorName,ResponsiblePartyType,InterventionType,InterventionName,InterventionDescription,EnrollmentCount,StudyFirstSubmitDate,LastUpdateSubmitDate,CompletionDate,PrimaryCompletionDate,OverallStatus,LeadSponsorName`
};
// Synthea synthetic patients data
const SYNTHEA_DATA = {
    // 100 cancer patients with complete records (BEST OPTION)
    cancerPatients: 'https://syntheticmass.mitre.org/downloads/2023_Q3/synthea_cancer_patients_fhir_r4.zip',
    // Pre-generated sample (1000 patients)
    sampleData: 'https://synthea.mirsim.org/downloads/latest/synthea_sample_data_fhir_r4.zip',
    // COVID + conditions dataset
    covidData: 'https://synthea.mirsim.org/downloads/10k_synthea_covid19_csv.zip',
    // FHIR server endpoint
    fhirServer: 'https://synthea.mirsim.org/fhir/Patient?_count=10'
};
// The Cancer Imaging Archive (TCIA) API
const TCIA_API = {
    // Get cancer collections
    collections: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getCollectionValues',
    // Glioblastoma patients (262 real cases)
    glioblastomaPatients: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-GBM',
    // Breast cancer patients
    breastCancerPatients: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-BRCA',
    // Get clinical data for patients
    clinicalData: (collection) => `https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatientStudy?Collection=${collection}`
};
export class ClaraDataService {
    // 1. FETCH REAL CLINICAL TRIALS
    async getRealClinicalTrials(condition) {
        try {
            const cacheKey = `real_trials_${condition || 'all'}`;
            const cached = cache.get(cacheKey);
            if (cached) {
                return cached;
            }
            let url;
            if (condition) {
                url = TRIALS_ENDPOINTS.search(condition);
            }
            else {
                url = TRIALS_ENDPOINTS.cancer;
            }
            console.log(`Fetching real clinical trials from: ${url}`);
            const response = await axios.get(url, {
                timeout: 15000,
                headers: {
                    'User-Agent': 'CLARA Clinical Trial Matching System'
                }
            });
            const transformedTrials = response.data.studies.map(study => this.transformClinicalTrialData(study));
            const result = {
                trials: transformedTrials,
                totalCount: response.data.totalCount,
                source: 'ClinicalTrials.gov API v2'
            };
            cache.set(cacheKey, result);
            return result;
        }
        catch (error) {
            console.error('Error fetching real clinical trials:', error);
            throw new Error(`Failed to fetch clinical trials: ${error.message}`);
        }
    }
    // 2. GET SPECIFIC TRIAL BY NCT ID
    async getTrialByNctId(nctId) {
        try {
            const cacheKey = `trial_${nctId}`;
            const cached = cache.get(cacheKey);
            if (cached) {
                return cached;
            }
            const url = TRIALS_ENDPOINTS.specificTrial(nctId);
            console.log(`Fetching trial ${nctId} from: ${url}`);
            const response = await axios.get(url, {
                timeout: 10000,
                headers: {
                    'User-Agent': 'CLARA Clinical Trial Matching System'
                }
            });
            if (response.data.studies.length === 0) {
                return null;
            }
            const transformedTrial = this.transformClinicalTrialData(response.data.studies[0]);
            cache.set(cacheKey, transformedTrial);
            return transformedTrial;
        }
        catch (error) {
            console.error(`Error fetching trial ${nctId}:`, error);
            if (error.response?.status === 404) {
                return null;
            }
            throw new Error(`Failed to fetch trial ${nctId}: ${error.message}`);
        }
    }
    // 3. SEARCH TRIALS BY QUERY
    async searchTrials(query, filters = {}) {
        try {
            const cacheKey = `search_${query}_${JSON.stringify(filters)}`;
            const cached = cache.get(cacheKey);
            if (cached) {
                return cached;
            }
            // Use the search endpoint with the query
            let searchQuery = query;
            if (filters.condition && filters.condition !== query) {
                searchQuery += ` ${filters.condition}`;
            }
            const url = TRIALS_ENDPOINTS.search(searchQuery);
            console.log(`Searching trials with query "${searchQuery}": ${url}`);
            const response = await axios.get(url, {
                timeout: 15000,
                headers: {
                    'User-Agent': 'CLARA Clinical Trial Matching System'
                }
            });
            const transformedTrials = response.data.studies.map(study => this.transformClinicalTrialData(study));
            // Apply additional filters
            let filteredTrials = transformedTrials;
            if (filters.phase) {
                filteredTrials = filteredTrials.filter(trial => trial.phase && trial.phase.toLowerCase().includes(filters.phase.toLowerCase()));
            }
            if (filters.location) {
                filteredTrials = filteredTrials.filter(trial => trial.locations && trial.locations.some((loc) => loc.city?.toLowerCase().includes(filters.location.toLowerCase()) ||
                    loc.state?.toLowerCase().includes(filters.location.toLowerCase()) ||
                    loc.country?.toLowerCase().includes(filters.location.toLowerCase())));
            }
            const result = {
                trials: filteredTrials,
                totalCount: filteredTrials.length,
                originalCount: response.data.totalCount,
                query: searchQuery,
                source: 'ClinicalTrials.gov API v2'
            };
            cache.set(cacheKey, result);
            return result;
        }
        catch (error) {
            console.error('Error searching clinical trials:', error);
            throw new Error(`Failed to search clinical trials: ${error.message}`);
        }
    }
    // 4. GET SYNTHETIC PATIENTS (Use local file or API)
    async getSyntheticPatients() {
        try {
            const cacheKey = 'synthetic_patients';
            const cached = cache.get(cacheKey);
            if (cached) {
                return cached;
            }
            // For now, return sample patient data - in production, you'd fetch from Synthea
            const samplePatients = [
                {
                    id: 'patient_001',
                    name: 'John Doe',
                    age: 65,
                    gender: 'male',
                    conditions: ['Glioblastoma', 'Hypertension'],
                    biomarkers: {
                        'MGMT': 'methylated',
                        'IDH1': 'wild-type',
                        'EGFR': 'amplified'
                    },
                    labs: {
                        'LDH': 245,
                        'platelets': 150000,
                        'hemoglobin': 12.1
                    },
                    ecogScore: 1,
                    lastUpdated: new Date().toISOString()
                },
                {
                    id: 'patient_002',
                    name: 'Jane Smith',
                    age: 52,
                    gender: 'female',
                    conditions: ['Breast Cancer', 'HER2-positive'],
                    biomarkers: {
                        'HER2': 'positive',
                        'ER': 'positive',
                        'PR': 'negative'
                    },
                    labs: {
                        'CA27.29': 35,
                        'CEA': 2.1
                    },
                    ecogScore: 0,
                    lastUpdated: new Date().toISOString()
                }
            ];
            cache.set(cacheKey, samplePatients);
            return samplePatients;
        }
        catch (error) {
            console.error('Error getting synthetic patients:', error);
            throw error;
        }
    }
    // 5. GET CANCER BIOMARKER DATA
    async getCancerBiomarkers(patientId) {
        try {
            // For demo purposes, return mock biomarker data
            // In production, this would fetch from TCIA API
            const biomarkerData = {
                patientId,
                collection: 'TCGA-GBM',
                biomarkers: {
                    'MGMT_promoter_methylation': 'methylated',
                    'IDH1_mutation': 'wild-type',
                    'EGFR_amplification': 'present',
                    '1p19q_codeletion': 'absent',
                    'p53_mutation': 'present'
                },
                pathologyReport: 'High-grade astrocytoma with necrosis and microvascular proliferation',
                imagingFindings: 'Enhancing mass in right frontal lobe with surrounding edema',
                lastUpdated: new Date().toISOString()
            };
            return biomarkerData;
        }
        catch (error) {
            console.error('Error getting cancer biomarkers:', error);
            throw error;
        }
    }
    // HELPER: Transform ClinicalTrials.gov API data to our format
    transformClinicalTrialData(study) {
        const protocol = study.protocolSection;
        return {
            nct_id: protocol.identificationModule.nctId,
            title: protocol.identificationModule.briefTitle,
            status: protocol.statusModule.overallStatus || 'UNKNOWN',
            conditions: protocol.conditionsModule?.conditions || [],
            interventions: protocol.armsInterventionsModule?.interventions?.map((i) => `${i.type}: ${i.name}`) || [],
            eligibility_criteria: protocol.eligibilityModule?.eligibilityCriteria || '',
            locations: protocol.contactsLocationsModule?.locations?.map((loc) => ({
                facility: loc.facility || '',
                city: loc.city || '',
                state: loc.state || '',
                country: loc.country || '',
                status: loc.status || 'UNKNOWN'
            })) || [],
            sponsors: [
                {
                    name: protocol.sponsorCollaboratorsModule?.leadSponsor?.name || 'Unknown',
                    type: 'lead'
                },
                ...(protocol.sponsorCollaboratorsModule?.collaborators?.map((c) => ({
                    name: c.name,
                    type: 'collaborator'
                })) || [])
            ],
            study_type: protocol.designModule?.studyType || 'UNKNOWN',
            phase: protocol.designModule?.phases?.[0] || null,
            enrollment: protocol.designModule?.enrollmentInfo?.count || 0,
            url: `https://clinicaltrials.gov/study/${protocol.identificationModule.nctId}`,
            brief_summary: protocol.descriptionModule?.briefSummary || '',
            detailed_description: protocol.descriptionModule?.detailedDescription || '',
            last_updated: new Date().toISOString(),
            created_at: new Date().toISOString()
        };
    }
    // COMBINE ALL THREE FOR MATCHING
    async performMatching(patientData) {
        try {
            // Get relevant trials based on patient conditions
            const conditions = patientData.conditions || [];
            const primaryCondition = conditions[0];
            if (!primaryCondition) {
                throw new Error('Patient must have at least one condition for trial matching');
            }
            // Search for trials matching the primary condition
            const trialsResult = await this.searchTrials(primaryCondition);
            // Get biomarker data for more precise matching
            const biomarkers = await this.getCancerBiomarkers(patientData.id);
            // Perform matching logic (this would be enhanced with AI/ML in production)
            const matches = trialsResult.trials.map((trial) => {
                const matchScore = this.calculateMatchScore(patientData, trial, biomarkers);
                return {
                    trial,
                    matchScore,
                    matchReasons: this.getMatchReasons(patientData, trial, biomarkers),
                    biomarkerCompatibility: this.checkBiomarkerCompatibility(biomarkers, trial)
                };
            });
            // Sort by match score
            matches.sort((a, b) => b.matchScore - a.matchScore);
            return {
                patient: patientData,
                matches: matches.slice(0, 10), // Top 10 matches
                totalTrialsConsidered: trialsResult.trials.length,
                matchingCriteria: {
                    primaryCondition,
                    biomarkers: Object.keys(biomarkers.biomarkers),
                    ecogScore: patientData.ecogScore
                }
            };
        }
        catch (error) {
            console.error('Error performing trial matching:', error);
            throw error;
        }
    }
    // HELPER: Calculate match score between patient and trial
    calculateMatchScore(patient, trial, biomarkers) {
        let score = 0;
        // Condition matching (40% weight)
        const patientConditions = patient.conditions.map((c) => c.toLowerCase());
        const trialConditions = trial.conditions.map((c) => c.toLowerCase());
        const conditionMatch = patientConditions.some((pc) => trialConditions.some((tc) => tc.includes(pc) || pc.includes(tc)));
        if (conditionMatch)
            score += 40;
        // Age matching (20% weight)
        if (trial.eligibility_criteria) {
            const ageMatch = this.checkAgeEligibility(patient.age, trial.eligibility_criteria);
            if (ageMatch)
                score += 20;
        }
        // ECOG performance status (20% weight)
        if (trial.eligibility_criteria && patient.ecogScore !== undefined) {
            const ecogMatch = this.checkEcogEligibility(patient.ecogScore, trial.eligibility_criteria);
            if (ecogMatch)
                score += 20;
        }
        // Biomarker compatibility (20% weight)
        const biomarkerScore = this.calculateBiomarkerScore(biomarkers, trial);
        score += biomarkerScore * 0.2;
        return Math.round(score);
    }
    // HELPER: Get reasons why patient matches trial
    getMatchReasons(patient, trial, biomarkers) {
        const reasons = [];
        // Check condition match
        const patientConditions = patient.conditions.map((c) => c.toLowerCase());
        const trialConditions = trial.conditions.map((c) => c.toLowerCase());
        const matchingConditions = patientConditions.filter((pc) => trialConditions.some((tc) => tc.includes(pc) || pc.includes(tc)));
        if (matchingConditions.length > 0) {
            reasons.push(`Matches condition: ${matchingConditions.join(', ')}`);
        }
        // Check age eligibility
        if (trial.eligibility_criteria) {
            if (this.checkAgeEligibility(patient.age, trial.eligibility_criteria)) {
                reasons.push(`Age ${patient.age} meets eligibility criteria`);
            }
            if (patient.ecogScore !== undefined && this.checkEcogEligibility(patient.ecogScore, trial.eligibility_criteria)) {
                reasons.push(`ECOG performance status ${patient.ecogScore} is acceptable`);
            }
        }
        return reasons;
    }
    // HELPER: Check biomarker compatibility
    checkBiomarkerCompatibility(biomarkers, trial) {
        // This is a simplified version - in production, this would be much more sophisticated
        const compatibility = {
            compatible: [],
            incompatible: [],
            unknown: []
        };
        // Check if trial mentions specific biomarkers in eligibility criteria
        const criteria = trial.eligibility_criteria?.toLowerCase() || '';
        Object.entries(biomarkers.biomarkers).forEach(([marker, status]) => {
            if (criteria.includes(marker.toLowerCase())) {
                if (criteria.includes('positive') && status === 'positive') {
                    compatibility.compatible.push(`${marker}: ${status}`);
                }
                else if (criteria.includes('negative') && status === 'negative') {
                    compatibility.compatible.push(`${marker}: ${status}`);
                }
                else {
                    compatibility.incompatible.push(`${marker}: ${status}`);
                }
            }
            else {
                compatibility.unknown.push(`${marker}: ${status}`);
            }
        });
        return compatibility;
    }
    // HELPER: Calculate biomarker matching score
    calculateBiomarkerScore(biomarkers, trial) {
        const criteria = trial.eligibility_criteria?.toLowerCase() || '';
        let totalMarkers = 0;
        let matchingMarkers = 0;
        Object.entries(biomarkers.biomarkers).forEach(([marker, status]) => {
            totalMarkers++;
            if (criteria.includes(marker.toLowerCase())) {
                if ((criteria.includes('positive') && status === 'positive') ||
                    (criteria.includes('negative') && status === 'negative') ||
                    (criteria.includes('methylated') && status === 'methylated') ||
                    (criteria.includes('wild-type') && status === 'wild-type')) {
                    matchingMarkers++;
                }
            }
        });
        return totalMarkers > 0 ? (matchingMarkers / totalMarkers) * 100 : 50;
    }
    // HELPER: Check age eligibility
    checkAgeEligibility(patientAge, criteria) {
        const lowerCriteria = criteria.toLowerCase();
        // Look for age patterns like "18 years or older", "age 18-65", etc.
        const agePatterns = [
            /(\d+)\s*years?\s*or\s*older/,
            /age\s*(\d+)\s*years?\s*or\s*older/,
            /minimum\s*age\s*(\d+)/,
            /age\s*(\d+)\s*-\s*(\d+)/,
            /(\d+)\s*-\s*(\d+)\s*years?/
        ];
        for (const pattern of agePatterns) {
            const match = lowerCriteria.match(pattern);
            if (match) {
                const minAge = parseInt(match[1]);
                const maxAge = match[2] ? parseInt(match[2]) : null;
                if (maxAge) {
                    return patientAge >= minAge && patientAge <= maxAge;
                }
                else {
                    return patientAge >= minAge;
                }
            }
        }
        // If no specific age criteria found, assume eligible
        return true;
    }
    // HELPER: Check ECOG eligibility
    checkEcogEligibility(patientEcog, criteria) {
        const lowerCriteria = criteria.toLowerCase();
        // Look for ECOG patterns like "ECOG 0-1", "performance status 0-2", etc.
        const ecogPatterns = [
            /ecog\s*performance\s*status\s*(\d+)\s*-\s*(\d+)/,
            /ecog\s*(\d+)\s*-\s*(\d+)/,
            /performance\s*status\s*(\d+)\s*-\s*(\d+)/,
            /ecog\s*≤\s*(\d+)/,
            /ecog\s*<=\s*(\d+)/
        ];
        for (const pattern of ecogPatterns) {
            const match = lowerCriteria.match(pattern);
            if (match) {
                if (match[2]) {
                    // Range like "0-1"
                    const minEcog = parseInt(match[1]);
                    const maxEcog = parseInt(match[2]);
                    return patientEcog >= minEcog && patientEcog <= maxEcog;
                }
                else {
                    // Less than or equal to
                    const maxEcog = parseInt(match[1]);
                    return patientEcog <= maxEcog;
                }
            }
        }
        // If no specific ECOG criteria found, assume eligible if ECOG <= 2
        return patientEcog <= 2;
    }
}
export default new ClaraDataService();
