import axios from 'axios';
import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();
const gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
export class ClinicalTrialsGovAPI {
    baseUrl = 'https://clinicaltrials.gov/api/v2/studies';
    rateLimit = 1000; // 1 second between requests
    // Enhanced method for fetching authentic cancer trials
    async fetchCancerTrials(cancerType, pageSize = 50) {
        const params = {
            condition: cancerType || 'cancer',
            status: ['RECRUITING'],
            pageSize,
            fields: [
                'NCTId', 'BriefTitle', 'OfficialTitle', 'OverallStatus', 'StartDate',
                'CompletionDate', 'Phase', 'StudyType', 'Condition', 'Keyword',
                'EligibilityCriteria', 'MinimumAge', 'MaximumAge', 'Gender',
                'HealthyVolunteers', 'LocationFacility', 'LocationCity', 'LocationState',
                'LocationCountry', 'LeadSponsorName', 'BriefSummary', 'DetailedDescription',
                'EnrollmentCount', 'PrimaryOutcomeMeasure', 'SecondaryOutcomeMeasure',
                'InterventionType', 'InterventionName', 'InterventionDescription',
                'ArmGroupLabel', 'ArmGroupType', 'ArmGroupDescription'
            ]
        };
        return this.fetchStudies(params);
    }
    // Fetch high-priority glioblastoma trials
    async fetchGlioblastomaTrials() {
        return this.fetchCancerTrials('glioblastoma', 20);
    }
    // Fetch breast cancer trials
    async fetchBreastCancerTrials() {
        return this.fetchCancerTrials('breast cancer', 20);
    }
    // Enhanced fetch with biomarker focus
    async fetchTrialsWithBiomarkers(condition) {
        const params = {
            condition,
            status: ['RECRUITING', 'ACTIVE_NOT_RECRUITING'],
            pageSize: 30,
            fields: [
                'NCTId', 'BriefTitle', 'EligibilityCriteria', 'DetailedDescription',
                'InterventionDescription', 'ArmGroupDescription', 'Condition',
                'MinimumAge', 'MaximumAge', 'Gender', 'LocationFacility'
            ]
        };
        return this.fetchStudies(params);
    }
    // Batch fetch multiple cancer types
    async fetchMultipleCancerTypes(cancerTypes, pageSize = 20) {
        const results = new Map();
        for (const cancerType of cancerTypes) {
            try {
                console.log(`Fetching trials for ${cancerType}...`);
                const trials = await this.fetchCancerTrials(cancerType, pageSize);
                results.set(cancerType, trials);
                // Rate limiting between cancer types
                await new Promise(resolve => setTimeout(resolve, this.rateLimit));
            }
            catch (error) {
                console.error(`Failed to fetch trials for ${cancerType}:`, error);
                results.set(cancerType, { studies: [], totalCount: 0 });
            }
        }
        return results;
    }
    async fetchStudies(params) {
        try {
            const queryParams = {
                format: 'json',
                countTotal: 'true',
                pageSize: params.pageSize || 50,
            };
            // Build query filters
            const queryConditions = [];
            if (params.condition) {
                // Simple condition search - the API handles this automatically
                queryParams['query.cond'] = params.condition;
            }
            if (params.intervention) {
                queryConditions.push(`AREA[InterventionName]${params.intervention}`);
            }
            if (params.sponsor) {
                queryConditions.push(`AREA[LeadSponsorName]${params.sponsor}`);
            }
            // Add additional query conditions if any
            if (queryConditions.length > 0 && !params.condition) {
                queryParams['query.cond'] = queryConditions.join(' AND ');
            }
            else if (queryConditions.length > 0 && params.condition) {
                // Combine condition with other conditions
                queryParams['query.cond'] = `${params.condition} AND ${queryConditions.join(' AND ')}`;
            }
            // Add other filters - using correct parameter names
            if (params.phase && params.phase.length > 0) {
                queryParams['filter.phase'] = params.phase.join(',');
            }
            if (params.status && params.status.length > 0) {
                queryParams['filter.overallStatus'] = params.status.join(',');
            }
            if (params.recruitingStatus && params.recruitingStatus.length > 0) {
                queryParams['filter.recruitmentStatus'] = params.recruitingStatus.join(',');
            }
            if (params.ageGroup && params.ageGroup.length > 0) {
                queryParams['filter.ageGroup'] = params.ageGroup.join(',');
            }
            if (params.sex) {
                queryParams['filter.sex'] = params.sex;
            }
            if (params.country && params.country.length > 0) {
                queryParams['filter.geo'] = `distance(50, ${params.country.join(',')})`;
            }
            if (params.studyType && params.studyType.length > 0) {
                queryParams['filter.studyType'] = params.studyType.join(',');
            }
            if (params.pageToken) {
                queryParams.pageToken = params.pageToken;
            }
            // Specify fields to retrieve
            if (params.fields && params.fields.length > 0) {
                queryParams.fields = params.fields.join(',');
            }
            else {
                // Default comprehensive field list
                queryParams.fields = [
                    'NCTId', 'BriefTitle', 'OfficialTitle', 'OverallStatus', 'StartDate',
                    'CompletionDate', 'PrimaryCompletionDate', 'Phase', 'StudyType',
                    'Condition', 'Keyword', 'EligibilityCriteria', 'MinimumAge', 'MaximumAge',
                    'Gender', 'HealthyVolunteers', 'LocationFacility', 'LocationCity',
                    'LocationState', 'LocationCountry', 'LeadSponsorName', 'LeadSponsorClass',
                    'CollaboratorName', 'CollaboratorClass', 'BriefSummary', 'DetailedDescription',
                    'EnrollmentCount', 'PrimaryOutcomeMeasure', 'SecondaryOutcomeMeasure',
                    'InterventionType', 'InterventionName', 'InterventionDescription'
                ].join(',');
            }
            console.log(`Fetching studies with params:`, queryParams);
            const response = await axios.get(this.baseUrl, {
                params: queryParams,
                timeout: 30000,
                headers: {
                    'User-Agent': 'CLARA-Medical-Research-Platform/1.0'
                }
            });
            // Rate limiting
            await new Promise(resolve => setTimeout(resolve, this.rateLimit));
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
            }
            else {
                console.error('Unexpected error:', error);
            }
            throw error;
        }
    }
    async fetchStudyDetails(nctId) {
        try {
            const response = await this.fetchStudies({
                condition: `NCTId:${nctId}`,
                pageSize: 1,
                fields: ['all'] // Get all available fields for detailed view
            });
            return response.studies?.[0] || null;
        }
        catch (error) {
            console.error(`Error fetching study details for ${nctId}:`, error);
            return null;
        }
    }
}
export class EligibilityCriteriaParser {
    model;
    constructor() {
        this.model = gemini.getGenerativeModel({
            model: 'gemini-1.5-flash',
            generationConfig: {
                temperature: 0.1,
                topK: 1,
                topP: 0.8,
                maxOutputTokens: 2048,
            }
        });
    }
    async parseEligibility(criteriaText, studyCondition) {
        try {
            const prompt = `
You are a medical AI assistant specializing in parsing clinical trial eligibility criteria.
Parse the following clinical trial eligibility criteria into structured JSON format.

Study condition: ${studyCondition || 'Not specified'}

Eligibility Criteria:
"${criteriaText}"

Return a valid JSON object with this EXACT structure (no additional text):
{
  "inclusion_criteria": ["criterion 1", "criterion 2"],
  "exclusion_criteria": ["criterion 1", "criterion 2"],
  "age_requirements": {
    "minimum_age": "18 years",
    "maximum_age": "75 years",
    "age_description": "Adults aged 18-75"
  },
  "biomarker_requirements": [
    {
      "biomarker": "PD-L1 expression",
      "status": "required|preferred|excluded",
      "threshold": "≥1%",
      "details": "PD-L1 expression by immunohistochemistry"
    }
  ],
  "previous_treatments": [
    {
      "treatment": "Prior chemotherapy",
      "requirement": "required|excluded|allowed",
      "timeframe": "within 6 months",
      "details": "Prior platinum-based chemotherapy"
    }
  ],
  "performance_status": {
    "ecog": "0-1",
    "karnofsky": "≥70",
    "description": "Good performance status required"
  },
  "laboratory_requirements": [
    {
      "parameter": "Hemoglobin",
      "value": "≥9.0 g/dL",
      "category": "hematology"
    }
  ],
  "comorbidities": {
    "excluded": ["Active infection", "Severe cardiac disease"],
    "allowed": ["Controlled diabetes", "Stable hypertension"]
  },
  "pregnancy_contraception": {
    "pregnancy_excluded": true,
    "contraception_required": true,
    "details": "Women of childbearing potential must use effective contraception"
  },
  "key_inclusion_summary": "Brief summary of main inclusion requirements",
  "key_exclusion_summary": "Brief summary of main exclusion criteria"
}

Important guidelines:
- Extract specific numerical values (ages, lab values, timeframes)
- Identify all biomarkers and their required status/thresholds
- Parse performance status requirements (ECOG, Karnofsky)
- Separate inclusion and exclusion criteria clearly
- Include laboratory value requirements with units
- Identify pregnancy/contraception requirements
- Return only valid JSON, no markdown or additional text`;
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            // Clean the response text
            const cleanedText = text.trim()
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .replace(/^[\s\n]*/, '')
                .replace(/[\s\n]*$/, '');
            try {
                const parsed = JSON.parse(cleanedText);
                return parsed;
            }
            catch (parseError) {
                console.warn('Failed to parse AI response as JSON. Attempting to fix...', cleanedText.substring(0, 200));
                // Try to fix common JSON issues
                let fixedText = cleanedText
                    .replace(/,\s*}/g, '}') // Remove trailing commas
                    .replace(/,\s*]/g, ']') // Remove trailing commas in arrays
                    .replace(/'/g, '"') // Replace single quotes with double quotes
                    .replace(/(\w+):/g, '"$1":'); // Add quotes around unquoted keys
                try {
                    return JSON.parse(fixedText);
                }
                catch (secondParseError) {
                    console.error('Could not parse or fix AI response:', cleanedText);
                    return this.getDefaultStructure();
                }
            }
        }
        catch (error) {
            console.error('Error parsing eligibility with AI:', error);
            return this.getDefaultStructure();
        }
    }
    getDefaultStructure() {
        return {
            inclusion_criteria: [],
            exclusion_criteria: [],
            age_requirements: {
                minimum_age: null,
                maximum_age: null,
                age_description: null
            },
            biomarker_requirements: [],
            previous_treatments: [],
            performance_status: {
                ecog: null,
                karnofsky: null,
                description: null
            },
            laboratory_requirements: [],
            comorbidities: {
                excluded: [],
                allowed: []
            },
            pregnancy_contraception: {
                pregnancy_excluded: false,
                contraception_required: false,
                details: null
            },
            key_inclusion_summary: "Criteria parsing failed - manual review required",
            key_exclusion_summary: "Criteria parsing failed - manual review required"
        };
    }
    async delay(ms = 1000) {
        await new Promise(resolve => setTimeout(resolve, ms));
    }
}
// Export common cancer conditions and search terms
// Enhanced endpoints for authentic oncology data
export const TRIALS_ENDPOINTS = {
    // Get recruiting cancer trials with full eligibility criteria
    cancer: 'https://clinicaltrials.gov/api/v2/studies?query.cond=cancer&filter.overallStatus=RECRUITING&pageSize=50&fields=NCTId,BriefTitle,Condition,EligibilityCriteria,BriefSummary,DetailedDescription',
    // Specific cancer types
    glioblastoma: 'https://clinicaltrials.gov/api/v2/studies?query.cond=glioblastoma&filter.overallStatus=RECRUITING&pageSize=20',
    breastCancer: 'https://clinicaltrials.gov/api/v2/studies?query.cond=breast+cancer&filter.overallStatus=RECRUITING&pageSize=20',
    // Get specific trial by ID
    specificTrial: 'https://clinicaltrials.gov/api/v2/studies/NCT04512235'
};
export const CANCER_CONDITIONS = [
    'glioblastoma multiforme',
    'breast cancer',
    'non-small cell lung cancer',
    'NSCLC',
    'small cell lung cancer',
    'SCLC',
    'melanoma',
    'pancreatic adenocarcinoma',
    'ovarian cancer',
    'colorectal cancer',
    'prostate cancer',
    'acute myeloid leukemia',
    'AML',
    'chronic lymphocytic leukemia',
    'CLL',
    'non-hodgkin lymphoma',
    'hodgkin lymphoma',
    'brain tumor',
    'glioma',
    'meningioma',
    'sarcoma',
    'osteosarcoma',
    'soft tissue sarcoma',
    'renal cell carcinoma',
    'kidney cancer',
    'bladder cancer',
    'hepatocellular carcinoma',
    'liver cancer',
    'gastric cancer',
    'stomach cancer',
    'esophageal cancer',
    'head and neck cancer',
    'thyroid cancer',
    'cervical cancer',
    'endometrial cancer',
    'multiple myeloma',
    'myelodysplastic syndrome',
    'MDS'
];
export const STUDY_PHASES = [
    'EARLY_PHASE1',
    'PHASE1',
    'PHASE1_PHASE2',
    'PHASE2',
    'PHASE2_PHASE3',
    'PHASE3',
    'PHASE4'
];
export const RECRUITMENT_STATUS = [
    'RECRUITING',
    'ACTIVE_NOT_RECRUITING',
    'ENROLLING_BY_INVITATION',
    'NOT_YET_RECRUITING'
];
export const STUDY_TYPES = [
    'INTERVENTIONAL',
    'OBSERVATIONAL',
    'EXPANDED_ACCESS'
];
