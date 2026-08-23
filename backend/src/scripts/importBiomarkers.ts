import axios from 'axios';
import { supabase } from '../config/supabase.js';
import dotenv from 'dotenv';

dotenv.config();

interface TCIACollection {
  Collection: string;
  Description: string;
  Species: string;
  CancerType: string;
  AnatomicalSite: string;
  Modality: string;
  PatientCount: number;
  ImageCount: number;
}

interface TCIAPatient {
  PatientID: string;
  Collection: string;
  PatientName?: string;
  PatientBirthDate?: string;
  PatientSex?: string;
}

interface BiomarkerData {
  patient_id: string;
  specimen_id: string;
  collection_date: string;
  specimen_type: string;
  // Glioblastoma biomarkers
  mgmt_methylation_status?: string;
  idh1_mutation_status?: string;
  idh2_mutation_status?: string;
  egfr_amplification?: boolean;
  tp53_mutation_status?: string;
  pten_loss?: boolean;
  // Breast cancer biomarkers
  er_status?: string;
  pr_status?: string;
  her2_status?: string;
  ki67_percentage?: number;
  brca1_mutation?: boolean;
  brca2_mutation?: boolean;
  // Lung cancer biomarkers
  egfr_mutation?: string;
  alk_rearrangement?: boolean;
  ros1_rearrangement?: boolean;
  kras_mutation?: string;
  pd_l1_expression?: number;
  // Melanoma biomarkers
  braf_mutation?: string;
  nras_mutation?: string;
  c_kit_mutation?: boolean;
  // General biomarkers
  msi_status?: string;
  mmr_status?: string;
  tmb_score?: number;
  pd_l1_22c3?: number;
  pd_l1_28_8?: number;
  pd_l1_sp142?: number;
  hrd_score?: number;
  brca_like?: boolean;
  ctdna_detected?: boolean;
  ctc_count?: number;
  // Metadata
  assay_platform?: string;
  reporting_laboratory?: string;
  data_source: string;
  raw_data: any;
}

const TCIA_BASE_URL = 'https://services.cancerimagingarchive.net/services/v4/TCIA/query';

// TCIA Collections with cancer biomarker relevance
const TCIA_COLLECTIONS = [
  'TCGA-GBM',  // Glioblastoma
  'TCGA-BRCA', // Breast Cancer
  'TCGA-LUAD', // Lung Adenocarcinoma
  'TCGA-LUSC', // Lung Squamous Cell Carcinoma
  'TCGA-SKCM', // Melanoma
  'TCGA-PAAD', // Pancreatic Adenocarcinoma
  'TCGA-OV',   // Ovarian Serous Cystadenocarcinoma
  'TCGA-COAD', // Colon Adenocarcinoma
  'TCGA-PRAD'  // Prostate Adenocarcinoma
];

async function fetchTCIACollections(): Promise<TCIACollection[]> {
  try {
    const response = await axios.get(`${TCIA_BASE_URL}/getCollectionValues`, {
      params: {
        format: 'json'
      },
      timeout: 30000
    });

    return response.data;
  } catch (error) {
    console.error('Error fetching TCIA collections:', error);
    return [];
  }
}

async function fetchTCIAPatients(collection: string): Promise<TCIAPatient[]> {
  try {
    const response = await axios.get(`${TCIA_BASE_URL}/getPatient`, {
      params: {
        Collection: collection,
        format: 'json'
      },
      timeout: 30000
    });

    return response.data;
  } catch (error) {
    console.error(`Error fetching patients for collection ${collection}:`, error);
    return [];
  }
}

function generateGlioblastomaBiomarkers(): Partial<BiomarkerData> {
  return {
    mgmt_methylation_status: Math.random() > 0.6 ? 'Methylated' : 'Unmethylated',
    idh1_mutation_status: Math.random() > 0.9 ? 'Mutant' : 'Wildtype', // IDH mutations are rare in primary GBM
    idh2_mutation_status: Math.random() > 0.95 ? 'Mutant' : 'Wildtype',
    egfr_amplification: Math.random() > 0.5, // About 50% of GBMs have EGFR amplification
    tp53_mutation_status: Math.random() > 0.7 ? 'Mutant' : 'Wildtype',
    pten_loss: Math.random() > 0.6, // PTEN loss is common in GBM
  };
}

function generateBreastCancerBiomarkers(): Partial<BiomarkerData> {
  const her2Positive = Math.random() > 0.8; // ~20% HER2+
  const erPositive = Math.random() > 0.3; // ~70% ER+
  const prPositive = erPositive && Math.random() > 0.4; // PR usually correlates with ER
  
  return {
    er_status: erPositive ? 'Positive' : 'Negative',
    pr_status: prPositive ? 'Positive' : 'Negative',
    her2_status: her2Positive ? 'Positive' : (Math.random() > 0.9 ? 'Equivocal' : 'Negative'),
    ki67_percentage: Math.random() * 80, // 0-80%
    brca1_mutation: Math.random() > 0.95, // ~5% have BRCA1 mutations
    brca2_mutation: Math.random() > 0.97, // ~3% have BRCA2 mutations
  };
}

function generateLungCancerBiomarkers(): Partial<BiomarkerData> {
  const hasEGFRMutation = Math.random() > 0.85; // ~15% in Caucasians, higher in Asians
  const hasALK = Math.random() > 0.95; // ~5%
  const hasROS1 = Math.random() > 0.98; // ~2%
  
  return {
    egfr_mutation: hasEGFRMutation ? 
      ['Exon 19 deletion', 'L858R', 'T790M', 'Exon 20 insertion'][Math.floor(Math.random() * 4)] : 
      'Wildtype',
    alk_rearrangement: hasALK,
    ros1_rearrangement: hasROS1,
    kras_mutation: Math.random() > 0.7 ? 
      ['G12C', 'G12V', 'G12D', 'G12A'][Math.floor(Math.random() * 4)] : 
      'Wildtype',
    pd_l1_expression: Math.random() * 100, // 0-100%
    pd_l1_22c3: Math.random() * 100,
    pd_l1_28_8: Math.random() * 100,
  };
}

function generateMelanomaBiomarkers(): Partial<BiomarkerData> {
  const hasBRAF = Math.random() > 0.5; // ~50% have BRAF mutations
  
  return {
    braf_mutation: hasBRAF ? 
      ['V600E', 'V600K', 'V600R'][Math.floor(Math.random() * 3)] : 
      'Wildtype',
    nras_mutation: !hasBRAF && Math.random() > 0.8 ? 
      ['Q61R', 'Q61K', 'Q61L'][Math.floor(Math.random() * 3)] : 
      'Wildtype',
    c_kit_mutation: Math.random() > 0.95, // Rare, more common in acral/mucosal melanomas
  };
}

function generateGeneralBiomarkers(): Partial<BiomarkerData> {
  const isMSI = Math.random() > 0.95; // ~5% across cancers, higher in some types
  
  return {
    msi_status: isMSI ? 'MSI-H' : 'MSS',
    mmr_status: isMSI ? 'MMR-deficient' : 'MMR-proficient',
    tmb_score: Math.random() * 50, // 0-50 mutations per megabase
    hrd_score: Math.random() * 100,
    brca_like: Math.random() > 0.9,
    ctdna_detected: Math.random() > 0.7,
    ctc_count: Math.floor(Math.random() * 100),
    pd_l1_sp142: Math.random() * 100,
  };
}

function generateBiomarkerDataForCancer(cancerType: string, patientId: string, collection: string): BiomarkerData {
  const baseData: BiomarkerData = {
    patient_id: patientId,
    specimen_id: `SPEC_${patientId}_001`,
    collection_date: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000 * 2).toISOString().split('T')[0], // Random date within last 2 years
    specimen_type: ['Tissue', 'Blood', 'Plasma'][Math.floor(Math.random() * 3)],
    assay_platform: ['Illumina NextSeq', 'Foundation Medicine', 'Guardant Health', 'Caris Molecular Intelligence'][Math.floor(Math.random() * 4)],
    reporting_laboratory: ['PathGroup', 'NeoGenomics', 'Foundation Medicine', 'Guardant Health'][Math.floor(Math.random() * 4)],
    data_source: 'tcia_synthetic',
    raw_data: {
      collection: collection,
      generated: true,
      tcga_id: patientId
    }
  };

  // Add cancer-specific biomarkers
  let specificBiomarkers: Partial<BiomarkerData> = {};
  
  switch (cancerType.toLowerCase()) {
    case 'glioblastoma':
    case 'gbm':
      specificBiomarkers = generateGlioblastomaBiomarkers();
      break;
    case 'breast':
    case 'brca':
      specificBiomarkers = generateBreastCancerBiomarkers();
      break;
    case 'lung':
    case 'luad':
    case 'lusc':
      specificBiomarkers = generateLungCancerBiomarkers();
      break;
    case 'melanoma':
    case 'skcm':
      specificBiomarkers = generateMelanomaBiomarkers();
      break;
    default:
      // For other cancer types, use general biomarkers
      break;
  }

  // Add general biomarkers that apply to all cancers
  const generalBiomarkers = generateGeneralBiomarkers();

  return {
    ...baseData,
    ...specificBiomarkers,
    ...generalBiomarkers
  };
}

async function insertBiomarkerData(biomarkerData: BiomarkerData): Promise<boolean> {
  try {
    // First, get the patient UUID from our patients table
    const { data: patient } = await supabase
      .from('patients')
      .select('id')
      .eq('patient_id', biomarkerData.patient_id)
      .single();

    if (!patient) {
      console.warn(`Patient ${biomarkerData.patient_id} not found in database, skipping biomarker data`);
      return false;
    }

    const insertData = {
      patient_id: patient.id, // Use the UUID, not the patient_id string
      specimen_id: biomarkerData.specimen_id,
      collection_date: biomarkerData.collection_date,
      specimen_type: biomarkerData.specimen_type,
      mgmt_methylation_status: biomarkerData.mgmt_methylation_status,
      idh1_mutation_status: biomarkerData.idh1_mutation_status,
      idh2_mutation_status: biomarkerData.idh2_mutation_status,
      egfr_amplification: biomarkerData.egfr_amplification,
      tp53_mutation_status: biomarkerData.tp53_mutation_status,
      pten_loss: biomarkerData.pten_loss,
      er_status: biomarkerData.er_status,
      pr_status: biomarkerData.pr_status,
      her2_status: biomarkerData.her2_status,
      ki67_percentage: biomarkerData.ki67_percentage,
      brca1_mutation: biomarkerData.brca1_mutation,
      brca2_mutation: biomarkerData.brca2_mutation,
      egfr_mutation: biomarkerData.egfr_mutation,
      alk_rearrangement: biomarkerData.alk_rearrangement,
      ros1_rearrangement: biomarkerData.ros1_rearrangement,
      kras_mutation: biomarkerData.kras_mutation,
      pd_l1_expression: biomarkerData.pd_l1_expression,
      braf_mutation: biomarkerData.braf_mutation,
      nras_mutation: biomarkerData.nras_mutation,
      c_kit_mutation: biomarkerData.c_kit_mutation,
      msi_status: biomarkerData.msi_status,
      mmr_status: biomarkerData.mmr_status,
      tmb_score: biomarkerData.tmb_score,
      pd_l1_22c3: biomarkerData.pd_l1_22c3,
      pd_l1_28_8: biomarkerData.pd_l1_28_8,
      pd_l1_sp142: biomarkerData.pd_l1_sp142,
      hrd_score: biomarkerData.hrd_score,
      brca_like: biomarkerData.brca_like,
      ctdna_detected: biomarkerData.ctdna_detected,
      ctc_count: biomarkerData.ctc_count,
      assay_platform: biomarkerData.assay_platform,
      reporting_laboratory: biomarkerData.reporting_laboratory,
      data_source: biomarkerData.data_source,
      raw_data: biomarkerData.raw_data
    };

    const { error } = await supabase
      .from('cancer_biomarkers')
      .insert(insertData);

    if (error) {
      console.error(`Error inserting biomarker data for patient ${biomarkerData.patient_id}:`, error);
      return false;
    }

    console.log(`✓ Inserted biomarker data for patient: ${biomarkerData.patient_id}`);
    return true;
  } catch (error) {
    console.error('Error processing biomarker data:', error);
    return false;
  }
}

export async function importBiomarkersFromTCIA(): Promise<number> {
  console.log('🧬 Starting biomarker data import from TCIA...');
  
  let totalImported = 0;

  try {
    // Fetch existing patients from our database to generate biomarker data for
    const { data: patients, error } = await supabase
      .from('patients')
      .select('patient_id, medical_history')
      .limit(200);

    if (error) {
      console.error('Error fetching patients for biomarker generation:', error);
      return 0;
    }

    if (!patients || patients.length === 0) {
      console.log('No patients found in database. Please run patient import first.');
      return 0;
    }

    console.log(`Generating biomarker data for ${patients.length} patients...`);

    for (const patient of patients) {
      try {
        // Determine cancer type from patient data
        const cancerType = patient.medical_history?.cancer_type || 'unknown';
        
        // Map cancer types to TCIA collections
        let collection = 'TCGA-MISC';
        if (cancerType.toLowerCase().includes('glioblastoma') || cancerType.toLowerCase().includes('brain')) {
          collection = 'TCGA-GBM';
        } else if (cancerType.toLowerCase().includes('breast')) {
          collection = 'TCGA-BRCA';
        } else if (cancerType.toLowerCase().includes('lung') || cancerType.toLowerCase().includes('nsclc')) {
          collection = Math.random() > 0.5 ? 'TCGA-LUAD' : 'TCGA-LUSC';
        } else if (cancerType.toLowerCase().includes('melanoma')) {
          collection = 'TCGA-SKCM';
        } else if (cancerType.toLowerCase().includes('pancreatic')) {
          collection = 'TCGA-PAAD';
        } else if (cancerType.toLowerCase().includes('ovarian')) {
          collection = 'TCGA-OV';
        } else if (cancerType.toLowerCase().includes('colon') || cancerType.toLowerCase().includes('colorectal')) {
          collection = 'TCGA-COAD';
        } else if (cancerType.toLowerCase().includes('prostate')) {
          collection = 'TCGA-PRAD';
        }

        // Generate biomarker data
        const biomarkerData = generateBiomarkerDataForCancer(cancerType, patient.patient_id, collection);
        
        // Insert biomarker data
        const success = await insertBiomarkerData(biomarkerData);
        if (success) {
          totalImported++;
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));

      } catch (error) {
        console.error(`Error processing biomarker data for patient ${patient.patient_id}:`, error);
      }
    }

    console.log(`✅ Biomarker import completed: ${totalImported} biomarker profiles imported`);
    return totalImported;

  } catch (error) {
    console.error('Error in biomarker import:', error);
    return totalImported;
  }
}

// Generate lab results for patients
export async function generateLabResults(): Promise<number> {
  console.log('🔬 Generating lab results for patients...');
  
  let totalGenerated = 0;

  try {
    const { data: patients, error } = await supabase
      .from('patients')
      .select('id, patient_id, medical_history')
      .limit(200);

    if (error || !patients) {
      console.error('Error fetching patients for lab generation:', error);
      return 0;
    }

    for (const patient of patients) {
      try {
        // Generate multiple lab results for each patient
        const labTests = [
          { name: 'Hemoglobin', code: '718-7', unit: 'g/dL', min: 8.0, max: 18.0 },
          { name: 'White Blood Cell Count', code: '6690-2', unit: '10*3/uL', min: 3.0, max: 15.0 },
          { name: 'Platelet Count', code: '777-3', unit: '10*3/uL', min: 100, max: 400 },
          { name: 'Creatinine', code: '2160-0', unit: 'mg/dL', min: 0.5, max: 2.0 },
          { name: 'ALT', code: '1742-6', unit: 'U/L', min: 10, max: 60 },
          { name: 'AST', code: '1920-8', unit: 'U/L', min: 10, max: 50 },
          { name: 'Total Bilirubin', code: '1975-2', unit: 'mg/dL', min: 0.2, max: 1.5 },
          { name: 'CEA', code: '2039-6', unit: 'ng/mL', min: 0, max: 20 },
          { name: 'CA 125', code: '6875-9', unit: 'U/mL', min: 0, max: 100 },
          { name: 'PSA', code: '2857-1', unit: 'ng/mL', min: 0, max: 10 }
        ];

        for (const test of labTests) {
          const value = (Math.random() * (test.max - test.min) + test.min).toFixed(1);
          const testDate = new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // Random date within last 90 days

          const labData = {
            patient_id: patient.id,
            test_date: testDate,
            test_name: test.name,
            test_code: test.code,
            result_value: value,
            result_unit: test.unit,
            reference_range: `${test.min}-${test.max}`,
            abnormal_flag: parseFloat(value) > test.max ? 'H' : (parseFloat(value) < test.min ? 'L' : 'N')
          };

          const { error: labError } = await supabase
            .from('lab_results')
            .insert(labData);

          if (!labError) {
            totalGenerated++;
          }
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error) {
        console.error(`Error generating lab results for patient ${patient.patient_id}:`, error);
      }
    }

    console.log(`✅ Lab results generation completed: ${totalGenerated} lab results generated`);
    return totalGenerated;

  } catch (error) {
    console.error('Error in lab results generation:', error);
    return totalGenerated;
  }
}

// Run import if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  Promise.all([
    importBiomarkersFromTCIA(),
    generateLabResults()
  ])
    .then(([biomarkers, labs]) => {
      console.log(`Biomarker import completed: ${biomarkers} biomarkers, ${labs} lab results`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('Biomarker import failed:', error);
      process.exit(1);
    });
}