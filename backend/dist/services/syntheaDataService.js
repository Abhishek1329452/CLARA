import axios from 'axios';
import { createWriteStream } from 'fs';
import { promises as fs } from 'fs';
import { pipeline } from 'stream/promises';
import * as path from 'path';
// Synthea data endpoints - NO API KEY NEEDED
const SYNTHEA_DATA = {
    // 100 cancer patients with complete records (BEST OPTION)
    cancerPatients: 'https://syntheticmass.mitre.org/downloads/2023_Q3/synthea_cancer_patients_fhir_r4.zip',
    // Pre-generated sample (1000 patients)
    sampleData: 'https://synthea.mirsim.org/downloads/latest/synthea_sample_data_fhir_r4.zip',
    // COVID + conditions dataset
    covidData: 'https://synthea.mirsim.org/downloads/10k_synthea_covid19_csv.zip'
};
// FHIR server endpoint
const SYNTHEA_FHIR = 'https://synthea.mirsim.org/fhir';
export class SyntheaDataService {
    dataDir = './data/synthea';
    fhirBaseUrl = SYNTHEA_FHIR;
    constructor() {
        this.ensureDataDirectory();
    }
    async ensureDataDirectory() {
        try {
            await fs.mkdir(this.dataDir, { recursive: true });
        }
        catch (error) {
            console.error('Failed to create data directory:', error);
        }
    }
    // Fetch patients from FHIR server (real-time)
    async fetchPatientsFromFHIR(count = 50, searchParams) {
        try {
            const params = {
                _count: count,
                _format: 'json'
            };
            if (searchParams?.gender) {
                params.gender = searchParams.gender;
            }
            if (searchParams?.birthDate) {
                params.birthdate = searchParams.birthDate;
            }
            const response = await axios.get(`${this.fhirBaseUrl}/Patient`, {
                params,
                timeout: 30000,
                headers: {
                    'Accept': 'application/fhir+json',
                    'User-Agent': 'CLARA-Medical-Research-Platform/1.0'
                }
            });
            const bundle = response.data;
            const patients = bundle.entry?.map((entry) => entry.resource) || [];
            return {
                patients,
                totalCount: bundle.total
            };
        }
        catch (error) {
            console.error('Error fetching patients from FHIR server:', error);
            return { patients: [] };
        }
    }
    // Fetch conditions for cancer patients
    async fetchCancerConditions(patientId) {
        try {
            const params = {
                _count: 100,
                _format: 'json',
                category: 'problem-list-item'
            };
            if (patientId) {
                params.patient = patientId;
            }
            // Search for cancer-related conditions
            const cancerCodes = [
                '363346000', // Malignant neoplastic disease
                '372087000', // Primary malignant neoplasm
                '94509004', // Secondary malignant neoplasm
                '395557000', // Tumor staging
                '254837009', // Malignant neoplasm of breast
                '254626006', // Malignant neoplasm of lung
                '449347008', // Glioblastoma multiforme
                '363418001' // Malignant tumor of ovary
            ];
            const response = await axios.get(`${this.fhirBaseUrl}/Condition`, {
                params: {
                    ...params,
                    code: cancerCodes.join(',')
                },
                timeout: 30000
            });
            const bundle = response.data;
            return bundle.entry?.map((entry) => entry.resource) || [];
        }
        catch (error) {
            console.error('Error fetching cancer conditions:', error);
            return [];
        }
    }
    // Fetch laboratory observations (critical for biomarkers)
    async fetchLabObservations(patientId, labType) {
        try {
            const params = {
                _count: 200,
                _format: 'json',
                category: 'laboratory'
            };
            if (patientId) {
                params.patient = patientId;
            }
            // Important lab codes for oncology
            const labCodes = [
                '33747-0', // Hemoglobin
                '777-3', // Platelets
                '6690-2', // White blood cells
                '1988-5', // C-reactive protein
                '1975-2', // Bilirubin
                '2160-0', // Creatinine
                '1742-6', // Alanine aminotransferase
                '1920-8', // Aspartate aminotransferase
                '2345-7', // Glucose
                '2093-3', // Cholesterol
                '13457-7', // LDH
                '718-7', // Hemoglobin (alternative)
                '26474-7', // Lymphocytes
                '26478-8', // Monocytes
                '26449-9', // Neutrophils
                '33743-4' // Tumor markers
            ];
            if (labType) {
                params.code = labType;
            }
            else {
                params.code = labCodes.join(',');
            }
            const response = await axios.get(`${this.fhirBaseUrl}/Observation`, {
                params,
                timeout: 30000
            });
            const bundle = response.data;
            return bundle.entry?.map((entry) => entry.resource) || [];
        }
        catch (error) {
            console.error('Error fetching lab observations:', error);
            return [];
        }
    }
    // Fetch medication requests for cancer patients
    async fetchCancerMedications(patientId) {
        try {
            const params = {
                _count: 100,
                _format: 'json',
                status: 'active,completed'
            };
            if (patientId) {
                params.patient = patientId;
            }
            const response = await axios.get(`${this.fhirBaseUrl}/MedicationRequest`, {
                params,
                timeout: 30000
            });
            const bundle = response.data;
            return bundle.entry?.map((entry) => entry.resource) || [];
        }
        catch (error) {
            console.error('Error fetching cancer medications:', error);
            return [];
        }
    }
    // Download and extract Synthea dataset files
    async downloadDataset(datasetType = 'cancer') {
        const urls = {
            cancer: SYNTHEA_DATA.cancerPatients,
            sample: SYNTHEA_DATA.sampleData,
            covid: SYNTHEA_DATA.covidData
        };
        const url = urls[datasetType];
        const filename = path.basename(url);
        const filepath = path.join(this.dataDir, filename);
        try {
            console.log(`Downloading ${datasetType} dataset from ${url}...`);
            const response = await axios({
                method: 'GET',
                url,
                responseType: 'stream',
                timeout: 300000, // 5 minutes
                headers: {
                    'User-Agent': 'CLARA-Medical-Research-Platform/1.0'
                }
            });
            await pipeline(response.data, createWriteStream(filepath));
            console.log(`Downloaded ${filename} successfully`);
            return filepath;
        }
        catch (error) {
            console.error(`Failed to download ${datasetType} dataset:`, error);
            throw error;
        }
    }
    // Get comprehensive patient data (combines all FHIR resources)
    async getComprehensivePatientData(patientId) {
        try {
            // Fetch patient
            const patientResponse = await axios.get(`${this.fhirBaseUrl}/Patient/${patientId}`, {
                params: { _format: 'json' },
                timeout: 15000
            });
            const patient = patientResponse.data;
            // Fetch related resources in parallel
            const [conditions, observations, medications] = await Promise.all([
                this.fetchCancerConditions(patientId),
                this.fetchLabObservations(patientId),
                this.fetchCancerMedications(patientId)
            ]);
            return {
                patient,
                conditions,
                observations,
                medications
            };
        }
        catch (error) {
            console.error(`Error fetching comprehensive data for patient ${patientId}:`, error);
            return {
                patient: null,
                conditions: [],
                observations: [],
                medications: []
            };
        }
    }
    // Batch fetch multiple patients with their complete medical records
    async batchFetchPatientData(patientIds) {
        const results = new Map();
        const batchSize = 5; // Process 5 patients at a time to avoid overwhelming the server
        for (let i = 0; i < patientIds.length; i += batchSize) {
            const batch = patientIds.slice(i, i + batchSize);
            const batchPromises = batch.map(async (patientId) => {
                try {
                    const data = await this.getComprehensivePatientData(patientId);
                    return { patientId, data };
                }
                catch (error) {
                    console.error(`Failed to fetch data for patient ${patientId}:`, error);
                    return { patientId, data: null };
                }
            });
            const batchResults = await Promise.all(batchPromises);
            batchResults.forEach(({ patientId, data }) => {
                results.set(patientId, data);
            });
            // Rate limiting between batches
            if (i + batchSize < patientIds.length) {
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }
        return results;
    }
    // Search for patients with specific cancer types
    async searchCancerPatients(cancerType, limit = 50) {
        try {
            // First get cancer conditions
            const conditions = await this.fetchCancerConditions();
            // Filter by cancer type if specified
            let filteredConditions = conditions;
            if (cancerType) {
                filteredConditions = conditions.filter(condition => condition.code.text.toLowerCase().includes(cancerType.toLowerCase()) ||
                    condition.code.coding.some(coding => coding.display.toLowerCase().includes(cancerType.toLowerCase())));
            }
            // Get unique patient IDs
            const patientIds = [...new Set(filteredConditions.map(condition => condition.subject.reference.replace('Patient/', '')))].slice(0, limit);
            // Fetch patient data
            const patientData = await this.batchFetchPatientData(patientIds);
            const patients = Array.from(patientData.values())
                .filter(data => data?.patient)
                .map(data => data.patient);
            return {
                patients,
                conditions: filteredConditions
            };
        }
        catch (error) {
            console.error('Error searching cancer patients:', error);
            return { patients: [], conditions: [] };
        }
    }
}
// Export common cancer search terms for Synthea
export const SYNTHEA_CANCER_TERMS = [
    'breast cancer',
    'lung cancer',
    'prostate cancer',
    'colorectal cancer',
    'melanoma',
    'lymphoma',
    'leukemia',
    'ovarian cancer',
    'pancreatic cancer',
    'glioblastoma',
    'brain tumor',
    'sarcoma',
    'kidney cancer',
    'bladder cancer',
    'liver cancer',
    'stomach cancer',
    'esophageal cancer',
    'thyroid cancer',
    'cervical cancer',
    'endometrial cancer'
];
export const IMPORTANT_LAB_PANELS = {
    hematology: ['33747-0', '777-3', '6690-2', '26474-7', '26478-8', '26449-9'],
    chemistry: ['1988-5', '1975-2', '2160-0', '1742-6', '1920-8', '2345-7'],
    tumorMarkers: ['33743-4', '25390-6', '21582-2', '19195-7'],
    coagulation: ['5902-2', '6301-6', '3173-2'],
    immunology: ['1751-7', '33747-0', '718-7']
};
