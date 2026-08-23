import axios from 'axios';

export interface TCIACollection {
  Collection: string;
  Description: string;
  Subjects: number;
  Studies: number;
  Series: number;
  Images: number;
  DOI?: string;
  CancerType?: string;
  Location?: string;
  Species?: string;
  ImageTypes?: string;
  SupportingData?: string;
  Access?: string;
  Status?: string;
}

export interface TCIAPatient {
  PatientID: string;
  Collection: string;
  PatientName?: string;
  PatientBirthDate?: string;
  PatientSex?: string;
  EthnicGroup?: string;
  PatientAge?: string;
  BodyPartExamined?: string;
  StudyDescription?: string;
  Modality?: string;
}

export interface TCIAStudy {
  StudyInstanceUID: string;
  StudyDate?: string;
  StudyDescription?: string;
  AdmittingDiagnosesDescription?: string;
  StudyID?: string;
  PatientAge?: string;
  PatientID: string;
  Collection: string;
  Modality?: string;
  BodyPartExamined?: string;
  SeriesCount?: number;
  ImageCount?: number;
}

export interface TCIAClinicalData {
  PatientID: string;
  Collection: string;
  StudyInstanceUID: string;
  SeriesInstanceUID?: string;
  ClinicalTrialTimePoint?: string;
  DateOfImaging?: string;
  // Cancer-specific fields
  DiagnosisAge?: number;
  DaysToLastFollowup?: number;
  DaysToLastKnownDiseaseStatus?: number;
  DaysToRecurrence?: number;
  LastKnownDiseaseStatus?: string;
  NewTumorEventAfterInitialTreatment?: string;
  PersonNeoplasmCancerStatus?: string;
  PriorDiagnosis?: string;
  // Biomarker fields (especially for glioblastoma)
  MGMTPromoterStatus?: string;
  IDH1Status?: string;
  ATRX_Status?: string;
  TP53_Status?: string;
  TERT_PromoterStatus?: string;
  EGFR_Status?: string;
  Grade?: string;
  Histology?: string;
  TumorLocation?: string;
  // Treatment information
  RadiationTherapy?: string;
  Chemotherapy?: string;
  Surgery?: string;
  // Pathology
  PathologyReport?: string;
  TumorSize?: string;
  TumorStage?: string;
  NodalStage?: string;
  MetastasisStage?: string;
  // Laboratory values
  KPS_Score?: number;
  ECOG_Score?: number;
  Hemoglobin?: number;
  WBC_Count?: number;
  Platelet_Count?: number;
  Creatinine?: number;
  LDH?: number;
}

// TCIA API endpoints - FREE API, NO KEY FOR BASIC ACCESS
const TCIA_API = {
  // Get cancer collections
  collections: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getCollectionValues',

  // Glioblastoma patients (262 real cases)
  glioblastomaPatients: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-GBM',

  // Breast cancer patients
  breastCancerPatients: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-BRCA',

  // Get clinical data for patients
  clinicalData: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatientStudy?Collection=TCGA-GBM',

  // Low-grade glioma
  lggPatients: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-LGG',

  // Additional cancer collections
  lungCancer: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-LUAD',
  kidneycancer: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-KIRC',
  prostateCancer: 'https://services.cancerimagingarchive.net/services/v4/TCIA/query/getPatient?Collection=TCGA-PRAD'
};

export class TCIADataService {
  private readonly baseUrl = 'https://services.cancerimagingarchive.net/services/v4/TCIA/query';
  private readonly rateLimit = 2000; // 2 seconds between requests (TCIA has stricter limits)

  // Get all available cancer collections
  async getCollections(): Promise<TCIACollection[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/getCollectionValues`, {
        params: { format: 'json' },
        timeout: 30000,
        headers: {
          'User-Agent': 'CLARA-Medical-Research-Platform/1.0'
        }
      });

      await this.rateLimit_delay();
      return response.data || [];
    } catch (error) {
      console.error('Error fetching TCIA collections:', error);
      return [];
    }
  }

  // Get patients for a specific cancer collection
  async getPatients(collection: string): Promise<TCIAPatient[]> {
    try {
      console.log(`Fetching patients for collection: ${collection}`);

      const response = await axios.get(`${this.baseUrl}/getPatient`, {
        params: {
          Collection: collection,
          format: 'json'
        },
        timeout: 45000,
        headers: {
          'User-Agent': 'CLARA-Medical-Research-Platform/1.0'
        }
      });

      await this.rateLimit_delay();
      return response.data || [];
    } catch (error) {
      console.error(`Error fetching patients for collection ${collection}:`, error);
      return [];
    }
  }

  // Get glioblastoma patients (high priority for CLARA)
  async getGlioblastomaPatients(): Promise<TCIAPatient[]> {
    return this.getPatients('TCGA-GBM');
  }

  // Get breast cancer patients
  async getBreastCancerPatients(): Promise<TCIAPatient[]> {
    return this.getPatients('TCGA-BRCA');
  }

  // Get low-grade glioma patients
  async getLowGradeGliomaPatients(): Promise<TCIAPatient[]> {
    return this.getPatients('TCGA-LGG');
  }

  // Get lung adenocarcinoma patients
  async getLungCancerPatients(): Promise<TCIAPatient[]> {
    return this.getPatients('TCGA-LUAD');
  }

  // Get clinical studies for patients
  async getPatientStudies(collection: string, patientId?: string): Promise<TCIAStudy[]> {
    try {
      const params: any = {
        Collection: collection,
        format: 'json'
      };

      if (patientId) {
        params.PatientID = patientId;
      }

      const response = await axios.get(`${this.baseUrl}/getPatientStudy`, {
        params,
        timeout: 45000,
        headers: {
          'User-Agent': 'CLARA-Medical-Research-Platform/1.0'
        }
      });

      await this.rateLimit_delay();
      return response.data || [];
    } catch (error) {
      console.error(`Error fetching studies for collection ${collection}:`, error);
      return [];
    }
  }

  // Get series information (imaging details)
  async getSeries(collection: string, patientId?: string, studyInstanceUID?: string): Promise<any[]> {
    try {
      const params: any = {
        Collection: collection,
        format: 'json'
      };

      if (patientId) {
        params.PatientID = patientId;
      }

      if (studyInstanceUID) {
        params.StudyInstanceUID = studyInstanceUID;
      }

      const response = await axios.get(`${this.baseUrl}/getSeries`, {
        params,
        timeout: 45000,
        headers: {
          'User-Agent': 'CLARA-Medical-Research-Platform/1.0'
        }
      });

      await this.rateLimit_delay();
      return response.data || [];
    } catch (error) {
      console.error(`Error fetching series for collection ${collection}:`, error);
      return [];
    }
  }

  // Fetch multiple cancer collections in batch
  async batchFetchCancerData(collections: string[]): Promise<Map<string, {
    patients: TCIAPatient[];
    studies: TCIAStudy[];
  }>> {
    const results = new Map();

    for (const collection of collections) {
      try {
        console.log(`Processing TCIA collection: ${collection}`);

        // Fetch patients and studies in parallel
        const [patients, studies] = await Promise.all([
          this.getPatients(collection),
          this.getPatientStudies(collection)
        ]);

        results.set(collection, { patients, studies });

        // Extended rate limiting between collections
        await new Promise(resolve => setTimeout(resolve, this.rateLimit * 2));
      } catch (error) {
        console.error(`Failed to fetch data for collection ${collection}:`, error);
        results.set(collection, { patients: [], studies: [] });
      }
    }

    return results;
  }

  // Get comprehensive cancer patient data with biomarker information
  async getComprehensiveCancerData(collection: string, limit?: number): Promise<{
    patients: TCIAPatient[];
    studies: TCIAStudy[];
    series: any[];
    clinicalSummary: any;
  }> {
    try {
      console.log(`Fetching comprehensive data for ${collection}...`);

      // Fetch patients first
      let patients = await this.getPatients(collection);

      if (limit && patients.length > limit) {
        patients = patients.slice(0, limit);
      }

      // Get studies for all patients
      const studies = await this.getPatientStudies(collection);

      // Sample series data (get series for first few patients to avoid overwhelming the API)
      const samplePatients = patients.slice(0, Math.min(5, patients.length));
      const seriesPromises = samplePatients.map(patient =>
        this.getSeries(collection, patient.PatientID)
      );

      const seriesResults = await Promise.all(seriesPromises);
      const series = seriesResults.flat();

      // Generate clinical summary
      const clinicalSummary = this.generateClinicalSummary(patients, studies, collection);

      return {
        patients,
        studies,
        series,
        clinicalSummary
      };
    } catch (error) {
      console.error(`Error fetching comprehensive data for ${collection}:`, error);
      return {
        patients: [],
        studies: [],
        series: [],
        clinicalSummary: null
      };
    }
  }

  // Generate clinical summary from TCIA data
  private generateClinicalSummary(patients: TCIAPatient[], studies: TCIAStudy[], collection: string): any {
    const summary = {
      collection,
      totalPatients: patients.length,
      totalStudies: studies.length,
      demographics: {
        genderDistribution: this.analyzeGenderDistribution(patients),
        ageDistribution: this.analyzeAgeDistribution(patients, studies),
        modalityDistribution: this.analyzeModalityDistribution(studies)
      },
      cancerSpecific: this.generateCancerSpecificSummary(collection, patients, studies),
      imagingCharacteristics: this.analyzeImagingCharacteristics(studies),
      dataQuality: {
        patientsWithStudies: studies.length,
        averageStudiesPerPatient: studies.length / Math.max(patients.length, 1),
        dataCompleteness: this.assessDataCompleteness(patients, studies)
      }
    };

    return summary;
  }

  private analyzeGenderDistribution(patients: TCIAPatient[]): any {
    const genderCounts = patients.reduce((acc, patient) => {
      const gender = patient.PatientSex || 'Unknown';
      acc[gender] = (acc[gender] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return genderCounts;
  }

  private analyzeAgeDistribution(patients: TCIAPatient[], studies: TCIAStudy[]): any {
    const ages: number[] = [];

    studies.forEach(study => {
      if (study.PatientAge) {
        const age = parseInt(study.PatientAge.replace(/[^\d]/g, ''));
        if (!isNaN(age) && age > 0 && age < 120) {
          ages.push(age);
        }
      }
    });

    if (ages.length === 0) return { message: 'No age data available' };

    return {
      mean: Math.round(ages.reduce((a, b) => a + b, 0) / ages.length),
      median: this.median(ages),
      min: Math.min(...ages),
      max: Math.max(...ages),
      ageGroups: {
        'under_18': ages.filter(age => age < 18).length,
        '18_40': ages.filter(age => age >= 18 && age < 40).length,
        '40_60': ages.filter(age => age >= 40 && age < 60).length,
        '60_80': ages.filter(age => age >= 60 && age < 80).length,
        'over_80': ages.filter(age => age >= 80).length
      }
    };
  }

  private analyzeModalityDistribution(studies: TCIAStudy[]): Record<string, number> {
    return studies.reduce((acc, study) => {
      const modality = study.Modality || 'Unknown';
      acc[modality] = (acc[modality] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }

  private generateCancerSpecificSummary(collection: string, patients: TCIAPatient[], studies: TCIAStudy[]): any {
    const cancerType = this.getCancerTypeFromCollection(collection);

    const summary: any = {
      cancerType,
      collection
    };

    // Add cancer-specific analysis based on collection
    if (collection.includes('GBM') || collection.includes('LGG')) {
      summary.brainTumorSpecific = {
        note: 'Glioblastoma/Low-grade glioma data - contains biomarker information',
        potentialBiomarkers: ['MGMT', 'IDH1', 'ATRX', 'TP53', 'TERT', 'EGFR'],
        imagingTypes: ['MRI', 'Pathology', 'Molecular'],
        clinicalRelevance: 'High - contains complete TCGA genomic data'
      };
    } else if (collection.includes('BRCA')) {
      summary.breastCancerSpecific = {
        note: 'Breast cancer data with hormone receptor status',
        potentialBiomarkers: ['ER', 'PR', 'HER2', 'Ki-67', 'BRCA1', 'BRCA2'],
        imagingTypes: ['Mammography', 'MRI', 'Pathology'],
        clinicalRelevance: 'High - includes receptor status and staging'
      };
    }

    return summary;
  }

  private analyzeImagingCharacteristics(studies: TCIAStudy[]): any {
    const bodyParts = studies.reduce((acc, study) => {
      const part = study.BodyPartExamined || 'Unknown';
      acc[part] = (acc[part] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const studyDescriptions = studies
      .map(study => study.StudyDescription)
      .filter(desc => desc)
      .slice(0, 10); // Sample descriptions

    return {
      bodyPartsExamined: bodyParts,
      sampleStudyDescriptions: studyDescriptions,
      totalStudies: studies.length
    };
  }

  private assessDataCompleteness(patients: TCIAPatient[], studies: TCIAStudy[]): any {
    const patientFields = ['PatientSex', 'PatientAge', 'EthnicGroup'];
    const studyFields = ['StudyDescription', 'PatientAge', 'Modality', 'BodyPartExamined'];

    const patientCompleteness = patientFields.map(field => ({
      field,
      completeness: patients.filter(p => (p as any)[field]).length / patients.length
    }));

    const studyCompleteness = studyFields.map(field => ({
      field,
      completeness: studies.filter(s => (s as any)[field]).length / studies.length
    }));

    return {
      patient: patientCompleteness,
      study: studyCompleteness
    };
  }

  private getCancerTypeFromCollection(collection: string): string {
    const cancerTypes: Record<string, string> = {
      'TCGA-GBM': 'Glioblastoma Multiforme',
      'TCGA-LGG': 'Low Grade Glioma',
      'TCGA-BRCA': 'Breast Cancer',
      'TCGA-LUAD': 'Lung Adenocarcinoma',
      'TCGA-KIRC': 'Kidney Renal Clear Cell Carcinoma',
      'TCGA-PRAD': 'Prostate Adenocarcinoma',
      'TCGA-HNSC': 'Head and Neck Squamous Cell Carcinoma',
      'TCGA-THCA': 'Thyroid Carcinoma',
      'TCGA-COAD': 'Colon Adenocarcinoma',
      'TCGA-STAD': 'Stomach Adenocarcinoma'
    };

    return cancerTypes[collection] || collection;
  }

  private median(numbers: number[]): number {
    const sorted = numbers.sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);

    if (sorted.length % 2 === 0) {
      return (sorted[middle - 1] + sorted[middle]) / 2;
    }

    return sorted[middle];
  }

  private async rateLimit_delay(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, this.rateLimit));
  }
}

// Priority cancer collections for CLARA training
export const PRIORITY_CANCER_COLLECTIONS = [
  'TCGA-GBM',   // Glioblastoma (highest priority)
  'TCGA-LGG',   // Low-grade glioma
  'TCGA-BRCA',  // Breast cancer
  'TCGA-LUAD',  // Lung adenocarcinoma
  'TCGA-KIRC',  // Kidney cancer
  'TCGA-PRAD'   // Prostate cancer
];

// Important biomarkers by cancer type
export const CANCER_BIOMARKERS = {
  glioblastoma: ['MGMT', 'IDH1', 'ATRX', 'TP53', 'TERT', 'EGFR', '1p19q'],
  breastCancer: ['ER', 'PR', 'HER2', 'Ki-67', 'BRCA1', 'BRCA2', 'PIK3CA'],
  lungCancer: ['EGFR', 'ALK', 'ROS1', 'KRAS', 'PD-L1', 'BRAF', 'MET'],
  kidneyCancer: ['VHL', 'PBRM1', 'SETD2', 'BAP1', 'KDM5C'],
  prostateCancer: ['PSA', 'TMPRSS2-ERG', 'PTEN', 'TP53', 'RB1']
};

export const IMAGING_MODALITIES = [
  'MR',    // Magnetic Resonance
  'CT',    // Computed Tomography
  'PT',    // Positron Emission Tomography
  'CR',    // Computed Radiography
  'DX',    // Digital Radiography
  'MG',    // Mammography
  'US',    // Ultrasound
  'NM',    // Nuclear Medicine
  'SC'     // Secondary Capture
];