import axios from 'axios';
import { supabase } from '../config/supabase.js';
import dotenv from 'dotenv';

dotenv.config();

interface FHIRResource {
  resourceType: string;
  id: string;
  [key: string]: any;
}

interface FHIRBundle {
  resourceType: 'Bundle';
  id?: string;
  entry?: Array<{
    resource: FHIRResource;
    fullUrl?: string;
  }>;
}

interface PatientData {
  patient_id: string;
  first_name?: string;
  last_name?: string;
  date_of_birth?: string;
  gender?: string;
  race?: string;
  ethnicity?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  phone?: string;
  email?: string;
  conditions: any[];
  medications: any[];
  allergies: any[];
  procedures: any[];
  cancer_type?: string;
  cancer_stage?: string;
  diagnosis_date?: string;
  tumor_grade?: string;
  metastatic_sites?: string[];
  previous_treatments: any[];
  treatment_response?: string;
  progression_free_survival?: number;
  overall_survival?: number;
  ecog_performance_status?: number;
  karnofsky_score?: number;
  height_cm?: number;
  weight_kg?: number;
  bmi?: number;
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  raw_fhir_data: any;
}

const SMART_FHIR_BASE_URL = 'https://r4.smarthealthit.org';

// Synthetic cancer conditions for realistic patient generation
const CANCER_CONDITIONS = [
  'C78.0', // Secondary malignant neoplasm of lung
  'C50.9', // Malignant neoplasm of breast
  'C71.9', // Malignant neoplasm of brain
  'C25.9', // Malignant neoplasm of pancreas
  'C56',   // Malignant neoplasm of ovary
  'C18.9', // Malignant neoplasm of colon
  'C61',   // Malignant neoplasm of prostate
  'C43.9', // Melanoma
  'C80.1'  // Malignant neoplasm, unspecified
];

async function fetchPatientBundle(patientId: string): Promise<FHIRBundle | null> {
  try {
    const response = await axios.get(`${SMART_FHIR_BASE_URL}/Patient/${patientId}/$everything`, {
      headers: {
        'Accept': 'application/fhir+json'
      },
      timeout: 30000
    });

    return response.data;
  } catch (error) {
    console.error(`Error fetching patient ${patientId}:`, error);
    return null;
  }
}

async function fetchRandomPatients(count: number = 50): Promise<FHIRResource[]> {
  try {
    const response = await axios.get(`${SMART_FHIR_BASE_URL}/Patient`, {
      params: {
        _count: count,
        _format: 'json'
      },
      headers: {
        'Accept': 'application/fhir+json'
      },
      timeout: 30000
    });

    if (response.data.entry) {
      return response.data.entry.map((entry: any) => entry.resource);
    }

    return [];
  } catch (error) {
    console.error('Error fetching random patients:', error);
    return [];
  }
}

function extractDemographics(patient: FHIRResource): Partial<PatientData> {
  const name = patient.name?.[0];
  const address = patient.address?.[0];
  const telecom = patient.telecom || [];

  const phone = telecom.find((t: any) => t.system === 'phone')?.value;
  const email = telecom.find((t: any) => t.system === 'email')?.value;

  // Extract race and ethnicity from extensions
  const extensions = patient.extension || [];
  const raceExt = extensions.find((ext: any) => 
    ext.url === 'http://hl7.org/fhir/us/core/StructureDefinition/us-core-race'
  );
  const ethnicityExt = extensions.find((ext: any) => 
    ext.url === 'http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity'
  );

  return {
    patient_id: patient.id,
    first_name: name?.given?.[0],
    last_name: name?.family,
    date_of_birth: patient.birthDate,
    gender: patient.gender,
    race: raceExt?.extension?.[0]?.valueCoding?.display,
    ethnicity: ethnicityExt?.extension?.[0]?.valueCoding?.display,
    address_line1: address?.line?.[0],
    address_line2: address?.line?.[1],
    city: address?.city,
    state: address?.state,
    postal_code: address?.postalCode,
    country: address?.country || 'US',
    phone,
    email
  };
}

function extractConditions(bundle: FHIRBundle): any[] {
  if (!bundle.entry) return [];

  const conditions = bundle.entry
    .filter(entry => entry.resource.resourceType === 'Condition')
    .map(entry => {
      const condition = entry.resource;
      return {
        id: condition.id,
        code: condition.code?.coding?.[0]?.code,
        display: condition.code?.coding?.[0]?.display || condition.code?.text,
        system: condition.code?.coding?.[0]?.system,
        onset_date: condition.onsetDateTime || condition.onsetPeriod?.start,
        clinical_status: condition.clinicalStatus?.coding?.[0]?.code,
        verification_status: condition.verificationStatus?.coding?.[0]?.code,
        category: condition.category?.[0]?.coding?.[0]?.display,
        severity: condition.severity?.coding?.[0]?.display,
        body_site: condition.bodySite?.[0]?.coding?.[0]?.display
      };
    });

  return conditions;
}

function extractMedications(bundle: FHIRBundle): any[] {
  if (!bundle.entry) return [];

  const medications = bundle.entry
    .filter(entry => entry.resource.resourceType === 'MedicationRequest')
    .map(entry => {
      const med = entry.resource;
      return {
        id: med.id,
        medication_code: med.medicationCodeableConcept?.coding?.[0]?.code,
        medication_name: med.medicationCodeableConcept?.coding?.[0]?.display || med.medicationCodeableConcept?.text,
        dosage: med.dosageInstruction?.[0]?.text,
        frequency: med.dosageInstruction?.[0]?.timing?.repeat?.frequency,
        status: med.status,
        intent: med.intent,
        authored_on: med.authoredOn,
        requester: med.requester?.display
      };
    });

  return medications;
}

function extractProcedures(bundle: FHIRBundle): any[] {
  if (!bundle.entry) return [];

  const procedures = bundle.entry
    .filter(entry => entry.resource.resourceType === 'Procedure')
    .map(entry => {
      const procedure = entry.resource;
      return {
        id: procedure.id,
        code: procedure.code?.coding?.[0]?.code,
        display: procedure.code?.coding?.[0]?.display || procedure.code?.text,
        performed_date: procedure.performedDateTime || procedure.performedPeriod?.start,
        status: procedure.status,
        category: procedure.category?.coding?.[0]?.display,
        body_site: procedure.bodySite?.[0]?.coding?.[0]?.display,
        outcome: procedure.outcome?.coding?.[0]?.display
      };
    });

  return procedures;
}

function extractVitalSigns(bundle: FHIRBundle): Partial<PatientData> {
  if (!bundle.entry) return {};

  const observations = bundle.entry
    .filter(entry => entry.resource.resourceType === 'Observation')
    .map(entry => entry.resource);

  const vitals: Partial<PatientData> = {};

  for (const obs of observations) {
    const code = obs.code?.coding?.[0]?.code;
    const value = obs.valueQuantity?.value;

    switch (code) {
      case '8302-2': // Body height
        if (obs.valueQuantity?.unit === 'cm') {
          vitals.height_cm = value;
        }
        break;
      case '29463-7': // Body weight
        if (obs.valueQuantity?.unit === 'kg') {
          vitals.weight_kg = value;
        }
        break;
      case '39156-5': // BMI
        vitals.bmi = value;
        break;
      case '8480-6': // Systolic BP
        vitals.blood_pressure_systolic = value;
        break;
      case '8462-4': // Diastolic BP
        vitals.blood_pressure_diastolic = value;
        break;
    }
  }

  return vitals;
}

function generateCancerData(conditions: any[]): Partial<PatientData> {
  // Check if patient has cancer conditions
  const cancerCondition = conditions.find(c => 
    c.code && (
      c.code.startsWith('C') || // ICD-10 cancer codes start with C
      c.display?.toLowerCase().includes('cancer') ||
      c.display?.toLowerCase().includes('carcinoma') ||
      c.display?.toLowerCase().includes('malignant') ||
      c.display?.toLowerCase().includes('tumor')
    )
  );

  if (!cancerCondition) {
    // Generate synthetic cancer data for demo purposes
    const cancerTypes = ['Glioblastoma', 'Breast Cancer', 'NSCLC', 'Melanoma', 'Pancreatic Cancer'];
    const stages = ['I', 'II', 'III', 'IV'];
    const grades = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4'];
    
    return {
      cancer_type: cancerTypes[Math.floor(Math.random() * cancerTypes.length)],
      cancer_stage: stages[Math.floor(Math.random() * stages.length)],
      tumor_grade: grades[Math.floor(Math.random() * grades.length)],
      diagnosis_date: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000 * 3).toISOString().split('T')[0], // Random date within last 3 years
      ecog_performance_status: Math.floor(Math.random() * 3), // 0-2
      karnofsky_score: 70 + Math.floor(Math.random() * 31), // 70-100
      progression_free_survival: Math.floor(Math.random() * 365), // Random days
      overall_survival: Math.floor(Math.random() * 730), // Random days
      previous_treatments: [
        {
          treatment: 'Chemotherapy',
          start_date: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          status: Math.random() > 0.5 ? 'completed' : 'ongoing',
          response: ['complete_response', 'partial_response', 'stable_disease', 'progressive_disease'][Math.floor(Math.random() * 4)]
        }
      ]
    };
  }

  // Extract cancer data from actual conditions
  return {
    cancer_type: cancerCondition.display,
    diagnosis_date: cancerCondition.onset_date,
    ecog_performance_status: Math.floor(Math.random() * 3),
    karnofsky_score: 70 + Math.floor(Math.random() * 31),
    progression_free_survival: Math.floor(Math.random() * 365),
    overall_survival: Math.floor(Math.random() * 730),
    previous_treatments: []
  };
}

async function processPatientBundle(bundle: FHIRBundle): Promise<PatientData | null> {
  if (!bundle.entry || bundle.entry.length === 0) return null;

  const patientResource = bundle.entry.find(entry => entry.resource.resourceType === 'Patient')?.resource;
  if (!patientResource) return null;

  const demographics = extractDemographics(patientResource);
  const conditions = extractConditions(bundle);
  const medications = extractMedications(bundle);
  const procedures = extractProcedures(bundle);
  const vitals = extractVitalSigns(bundle);
  const cancerData = generateCancerData(conditions);

  const patientData: PatientData = {
    ...demographics,
    ...vitals,
    ...cancerData,
    conditions,
    medications,
    allergies: [], // FHIR AllergyIntolerance resources would go here
    procedures,
    metastatic_sites: [], // Would be extracted from imaging or pathology reports
    treatment_response: Math.random() > 0.5 ? 'responding' : 'stable',
    raw_fhir_data: bundle
  };

  return patientData;
}

async function insertPatient(patientData: PatientData): Promise<boolean> {
  try {
    // First, create a system user for this patient if not exists
    const { data: systemUser } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', 'system')
      .single();

    if (!systemUser) {
      console.error('System user not found');
      return false;
    }

    const insertData = {
      user_id: systemUser.id,
      patient_id: patientData.patient_id,
      demographics: {
        first_name: patientData.first_name,
        last_name: patientData.last_name,
        date_of_birth: patientData.date_of_birth,
        gender: patientData.gender,
        race: patientData.race,
        ethnicity: patientData.ethnicity,
        phone: patientData.phone,
        email: patientData.email,
        height_cm: patientData.height_cm,
        weight_kg: patientData.weight_kg,
        bmi: patientData.bmi
      },
      medical_history: {
        conditions: patientData.conditions,
        cancer_type: patientData.cancer_type,
        cancer_stage: patientData.cancer_stage,
        diagnosis_date: patientData.diagnosis_date,
        tumor_grade: patientData.tumor_grade,
        previous_treatments: patientData.previous_treatments,
        treatment_response: patientData.treatment_response,
        progression_free_survival: patientData.progression_free_survival,
        overall_survival: patientData.overall_survival,
        ecog_performance_status: patientData.ecog_performance_status,
        karnofsky_score: patientData.karnofsky_score,
        blood_pressure_systolic: patientData.blood_pressure_systolic,
        blood_pressure_diastolic: patientData.blood_pressure_diastolic
      },
      lab_results: [], // Will be populated separately
      imaging_data: [],
      medications: patientData.medications,
      raw_fhir_data: patientData.raw_fhir_data
    };

    const { error } = await supabase
      .from('patients')
      .upsert(insertData, { 
        onConflict: 'user_id,patient_id',
        ignoreDuplicates: false 
      });

    if (error) {
      console.error(`Error inserting patient ${patientData.patient_id}:`, error);
      return false;
    }

    console.log(`✓ Inserted patient: ${patientData.patient_id} - ${patientData.first_name} ${patientData.last_name}`);
    return true;
  } catch (error) {
    console.error('Error processing patient data:', error);
    return false;
  }
}

export async function importPatientsFromSMART(maxPatients: number = 100): Promise<number> {
  console.log('🔍 Fetching random patients from SMART on FHIR...');
  
  let totalImported = 0;
  let attempts = 0;
  const maxAttempts = maxPatients * 2; // Allow for some failures

  try {
    while (totalImported < maxPatients && attempts < maxAttempts) {
      attempts++;
      
      // Fetch random patients
      const patients = await fetchRandomPatients(20);
      
      if (patients.length === 0) {
        console.log('No patients returned from SMART on FHIR');
        break;
      }

      console.log(`Processing batch of ${patients.length} patients...`);

      for (const patient of patients) {
        if (totalImported >= maxPatients) break;

        try {
          // Fetch complete patient bundle
          const bundle = await fetchPatientBundle(patient.id);
          
          if (bundle) {
            const patientData = await processPatientBundle(bundle);
            
            if (patientData) {
              const success = await insertPatient(patientData);
              if (success) {
                totalImported++;
              }
            }
          }

          // Rate limiting
          await new Promise(resolve => setTimeout(resolve, 1000));
          
        } catch (error) {
          console.error(`Error processing patient ${patient.id}:`, error);
        }
      }

      console.log(`Imported ${totalImported} patients so far...`);
      
      // Delay between batches
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log(`✅ Patient import completed: ${totalImported} patients imported`);
    return totalImported;

  } catch (error) {
    console.error('Error in patient import:', error);
    return totalImported;
  }
}

// Run import if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  importPatientsFromSMART(100)
    .then((count) => {
      console.log(`Patient import completed: ${count} patients imported`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('Patient import failed:', error);
      process.exit(1);
    });
}