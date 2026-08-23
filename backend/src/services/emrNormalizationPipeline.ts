import { GoogleGenerativeAI } from '@google/generative-ai';
import { ExtractedMedicalEntities } from './medicalEntityExtractor.js';

export interface NormalizedPatientProfile {
  patient_id: string;
  demographics: {
    age: number;
    gender: 'male' | 'female' | 'other';
    ethnicity?: string;
    date_of_birth?: string;
  };
  clinical_status: {
    primary_diagnosis: string;
    diagnosis_codes: Array<{ code: string; system: 'ICD-10' | 'ICD-9' | 'SNOMED'; description: string }>;
    disease_stage: string;
    performance_status: {
      ecog_score?: number;
      karnofsky_score?: number;
      assessment_date: string;
    };
    metastases: boolean;
    tumor_characteristics?: {
      size_cm?: number;
      grade?: string;
      histology?: string;
    };
  };
  laboratory_profile: {
    normalized_values: Array<{
      test_name: string;
      value: number;
      unit: string;
      normalized_value: number; // Converted to standard units
      status: 'normal' | 'abnormal' | 'critical' | 'high' | 'low';
      reference_range: { min: number; max: number; unit: string };
      test_date: string;
    }>;
    computed_ratios: Array<{
      ratio_name: string;
      value: number;
      interpretation: string;
    }>;
    biomarker_panel: Array<{
      name: string;
      result: string;
      positive: boolean;
      percentage?: number;
      intensity?: string;
      test_method?: string;
      test_date: string;
    }>;
  };
  treatment_history: {
    current_medications: Array<{
      name: string;
      dosage: string;
      frequency: string;
      route: string;
      start_date: string;
      indication: string;
      status: 'active' | 'discontinued' | 'completed';
    }>;
    prior_therapies: Array<{
      therapy_type: 'surgery' | 'chemotherapy' | 'radiation' | 'immunotherapy' | 'targeted_therapy' | 'hormone_therapy';
      details: string;
      start_date: string;
      end_date?: string;
      response: 'complete_response' | 'partial_response' | 'stable_disease' | 'progressive_disease' | 'unknown';
      toxicity_grade?: number;
    }>;
    allergies: Array<{
      allergen: string;
      reaction: string;
      severity: 'mild' | 'moderate' | 'severe';
    }>;
  };
  risk_factors: {
    computed_scores: Array<{
      score_name: string;
      value: number;
      interpretation: string;
      components: Array<{ factor: string; value: any; weight: number }>;
    }>;
    contraindications: string[];
    warnings: string[];
  };
  fhir_data?: any; // Original FHIR data if available
  patient_embedding: number[]; // Vector representation for similarity matching
  normalized_at: string;
  data_sources: string[];
  confidence_score: number;
}

export class EMRNormalizationPipeline {
  private gemini: GoogleGenerativeAI;
  private model: any;

  constructor() {
    this.gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    this.model = this.gemini.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        temperature: 0.1,
        topK: 1,
        topP: 0.8,
        maxOutputTokens: 4096,
      }
    });
  }

  /**
   * Normalize patient data from multiple sources into standardized profile
   */
  async normalizePatientProfile(
    patientId: string,
    extractedEntities: ExtractedMedicalEntities,
    fhirData?: any,
    clinicalNotes?: string
  ): Promise<NormalizedPatientProfile> {
    console.log(`🏥 Normalizing patient profile for ${patientId}`);

    try {
      // Step 1: Extract and normalize demographics
      const demographics = await this.normalizeDemographics(extractedEntities, fhirData);

      // Step 2: Normalize clinical status
      const clinicalStatus = await this.normalizeClinicalStatus(extractedEntities, fhirData, clinicalNotes);

      // Step 3: Normalize laboratory data
      const laboratoryProfile = await this.normalizeLaboratoryData(extractedEntities, fhirData);

      // Step 4: Normalize treatment history
      const treatmentHistory = await this.normalizeTreatmentHistory(extractedEntities, fhirData);

      // Step 5: Compute risk factors and scores
      const riskFactors = await this.computeRiskFactors(extractedEntities, laboratoryProfile, clinicalStatus);

      // Step 6: Generate patient embedding
      const patientEmbedding = await this.generatePatientEmbedding(
        demographics, clinicalStatus, laboratoryProfile, treatmentHistory
      );

      // Step 7: Calculate confidence score
      const confidenceScore = this.calculateNormalizationConfidence(
        extractedEntities, demographics, clinicalStatus, laboratoryProfile
      );

      const normalizedProfile: NormalizedPatientProfile = {
        patient_id: patientId,
        demographics,
        clinical_status: clinicalStatus,
        laboratory_profile: laboratoryProfile,
        treatment_history: treatmentHistory,
        risk_factors: riskFactors,
        fhir_data: fhirData,
        patient_embedding: patientEmbedding,
        normalized_at: new Date().toISOString(),
        data_sources: this.identifyDataSources(extractedEntities, fhirData, clinicalNotes),
        confidence_score: confidenceScore
      };

      return normalizedProfile;

    } catch (error) {
      console.error(`Error normalizing patient ${patientId}:`, error);
      throw new Error(`Patient normalization failed: ${error.message}`);
    }
  }

  /**
   * Normalize demographics from various sources
   */
  private async normalizeDemographics(entities: ExtractedMedicalEntities, fhirData?: any): Promise<any> {
    if (!entities) {
      console.warn('No entities provided for demographics normalization');
      return {
        age: null,
        gender: null,
        ethnicity: null,
        date_of_birth: null
      };
    }

    let age = entities.demographics?.age;
    let gender = entities.demographics?.gender;
    let ethnicity = entities.demographics?.ethnicity;
    let dateOfBirth = null;

    // Extract from FHIR if available
    if (fhirData?.resourceType === 'Patient') {
      if (!age && fhirData.birthDate) {
        const birthDate = new Date(fhirData.birthDate);
        age = Math.floor((Date.now() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
        dateOfBirth = fhirData.birthDate;
      }

      if (!gender && fhirData.gender) {
        gender = fhirData.gender;
      }

      if (!ethnicity && fhirData.extension) {
        const ethnicityExt = fhirData.extension.find((ext: any) =>
          ext.url?.includes('ethnicity')
        );
        if (ethnicityExt) {
          ethnicity = ethnicityExt.valueString || ethnicityExt.valueCoding?.display;
        }
      }
    }

    return {
      age: age || null,
      gender: this.normalizeGender(gender),
      ethnicity: ethnicity || null,
      date_of_birth: dateOfBirth
    };
  }

  /**
   * Normalize clinical status
   */
  private async normalizeClinicalStatus(
    entities: ExtractedMedicalEntities,
    fhirData?: any,
    clinicalNotes?: string
  ): Promise<any> {
    if (!entities) {
      console.warn('No entities provided for clinical status normalization');
      return {
        primary_diagnosis: null,
        diagnosis_codes: [],
        disease_stage: null,
        metastases: null,
        performance_status: {
          ecog_score: null,
          karnofsky_score: null,
          functional_assessment: null
        }
      };
    }

    // Use AI to enhance clinical status extraction
    const enhancedClinical = await this.enhanceClinicalExtraction(entities, clinicalNotes);

    let diagnosisCodes = [];
    let metastases = entities.clinical_status?.metastases;

    // Extract diagnosis codes from FHIR
    if (fhirData?.resourceType === 'Condition' || (Array.isArray(fhirData) && fhirData.some(r => r.resourceType === 'Condition'))) {
      const conditions = Array.isArray(fhirData) ? fhirData.filter(r => r.resourceType === 'Condition') : [fhirData];

      diagnosisCodes = conditions.map((condition: any) => ({
        code: condition.code?.coding?.[0]?.code || '',
        system: this.identifyCodeSystem(condition.code?.coding?.[0]?.system) || 'ICD-10',
        description: condition.code?.coding?.[0]?.display || condition.code?.text || ''
      })).filter(d => d.code);
    }

    return {
      primary_diagnosis: enhancedClinical.primary_diagnosis || entities.clinical_status?.primary_diagnosis,
      diagnosis_codes: diagnosisCodes,
      disease_stage: enhancedClinical.disease_stage || entities.clinical_status?.disease_stage,
      performance_status: {
        ecog_score: entities.clinical_status?.ecog_score,
        karnofsky_score: entities.clinical_status?.karnofsky_score,
        assessment_date: new Date().toISOString()
      },
      metastases: metastases !== null ? metastases : false,
      tumor_characteristics: enhancedClinical.tumor_characteristics
    };
  }

  /**
   * Enhance clinical extraction using AI
   */
  private async enhanceClinicalExtraction(entities: ExtractedMedicalEntities, clinicalNotes?: string): Promise<any> {
    if (!entities || (!clinicalNotes && !entities.clinical_status?.primary_diagnosis)) {
      return {
        primary_diagnosis: null,
        disease_stage: null,
        tumor_characteristics: null
      };
    }

    const prompt = `
Extract enhanced clinical information from the following data:

EXISTING ENTITIES:
Primary Diagnosis: ${entities.clinical_status?.primary_diagnosis || 'Unknown'}
Disease Stage: ${entities.clinical_status?.disease_stage || 'Unknown'}

CLINICAL NOTES:
${clinicalNotes || 'No additional notes'}

Extract and return ONLY valid JSON:
{
  "primary_diagnosis": "most specific primary diagnosis",
  "disease_stage": "specific staging information",
  "tumor_characteristics": {
    "size_cm": number or null,
    "grade": "string or null",
    "histology": "string or null"
  }
}

Focus on extracting:
1. Most specific diagnosis with medical terminology
2. TNM staging, AJCC stage, or other staging systems
3. Tumor size in centimeters if mentioned
4. Histological grade (well/moderately/poorly differentiated, G1/G2/G3, etc.)
5. Histological type/subtype

Return only JSON:`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      let text = response.text().trim();

      text = text.replace(/```json\s*/g, '').replace(/```\s*/g, '');
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        text = jsonMatch[0];
      }

      return JSON.parse(text);

    } catch (error) {
      console.error('Enhanced clinical extraction failed:', error);
      return {
        primary_diagnosis: entities.clinical_status?.primary_diagnosis,
        disease_stage: entities.clinical_status?.disease_stage,
        tumor_characteristics: null
      };
    }
  }

  /**
   * Normalize laboratory data with computed ratios
   */
  private async normalizeLaboratoryData(entities: ExtractedMedicalEntities, fhirData?: any): Promise<any> {
    const normalizedValues = [];
    const computedRatios = [];

    if (!entities || !entities.lab_results) {
      console.warn('No lab results provided for normalization');
      return {
        normalized_values: [],
        computed_ratios: []
      };
    }

    // Process extracted lab results
    for (const lab of entities.lab_results) {
      const normalized = this.normalizeLabValue(lab.test_name, lab.value, lab.unit || '');
      const referenceRange = this.getLabReferenceRange(lab.test_name);

      normalizedValues.push({
        test_name: lab.test_name,
        value: parseFloat(lab.value.toString()),
        unit: lab.unit || '',
        normalized_value: normalized.value,
        status: this.determineLabStatus(normalized.value, referenceRange),
        reference_range: referenceRange,
        test_date: new Date().toISOString()
      });
    }

    // Process FHIR Observation resources
    if (fhirData && Array.isArray(fhirData)) {
      const observations = fhirData.filter(r => r.resourceType === 'Observation');

      for (const obs of observations) {
        if (obs.valueQuantity) {
          const testName = obs.code?.coding?.[0]?.display || obs.code?.text || 'Unknown Test';
          const value = obs.valueQuantity.value;
          const unit = obs.valueQuantity.unit || obs.valueQuantity.code;

          const normalized = this.normalizeLabValue(testName, value, unit);
          const referenceRange = this.getLabReferenceRange(testName);

          normalizedValues.push({
            test_name: testName,
            value: value,
            unit: unit,
            normalized_value: normalized.value,
            status: this.determineLabStatus(normalized.value, referenceRange),
            reference_range: referenceRange,
            test_date: obs.effectiveDateTime || new Date().toISOString()
          });
        }
      }
    }

    // Compute lab ratios
    computedRatios.push(...this.computeLabRatios(normalizedValues));

    // Process biomarkers
    const biomarkerPanel = entities.biomarkers.map(bio => ({
      name: bio.name,
      result: bio.result,
      positive: bio.positive,
      percentage: bio.percentage,
      intensity: bio.intensity,
      test_method: bio.method,
      test_date: new Date().toISOString()
    }));

    return {
      normalized_values: normalizedValues,
      computed_ratios: computedRatios,
      biomarker_panel: biomarkerPanel
    };
  }

  /**
   * Normalize treatment history
   */
  private async normalizeTreatmentHistory(entities: ExtractedMedicalEntities, fhirData?: any): Promise<any> {
    if (!entities || !entities.medications) {
      console.warn('No medications provided for treatment history normalization');
      return {
        current_medications: [],
        prior_therapies: []
      };
    }

    const currentMedications = entities.medications.map(med => ({
      name: med.name,
      dosage: med.dosage || 'Unknown',
      frequency: med.frequency || 'Unknown',
      route: med.route || 'Unknown',
      start_date: new Date().toISOString(),
      indication: med.indication || 'Unknown',
      status: 'active' as const
    }));

    // Process FHIR MedicationStatement resources
    if (fhirData && Array.isArray(fhirData)) {
      const medStatements = fhirData.filter(r => r.resourceType === 'MedicationStatement');

      for (const medStmt of medStatements) {
        const medication = medStmt.medicationCodeableConcept?.coding?.[0]?.display ||
                          medStmt.medicationCodeableConcept?.text;

        if (medication) {
          currentMedications.push({
            name: medication,
            dosage: medStmt.dosage?.[0]?.doseAndRate?.[0]?.doseQuantity?.value?.toString() || 'Unknown',
            frequency: medStmt.dosage?.[0]?.timing?.repeat?.frequency?.toString() || 'Unknown',
            route: medStmt.dosage?.[0]?.route?.coding?.[0]?.display || 'Unknown',
            start_date: medStmt.effectiveDateTime || new Date().toISOString(),
            indication: medStmt.reasonCode?.[0]?.coding?.[0]?.display || 'Unknown',
            status: this.normalizeMedicationStatus(medStmt.status)
          });
        }
      }
    }

    const priorTherapies = [];
    const allergies = [];

    return {
      current_medications: currentMedications,
      prior_therapies: priorTherapies,
      allergies: allergies
    };
  }

  /**
   * Compute risk factors and clinical scores
   */
  private async computeRiskFactors(
    entities: ExtractedMedicalEntities,
    labProfile: any,
    clinicalStatus: any
  ): Promise<any> {
    if (!entities) {
      console.warn('No entities provided for risk factor computation');
      return {
        computed_scores: [],
        risk_warnings: [],
        overall_risk_score: 0
      };
    }

    const computedScores = [];
    const contraindications = [];
    const warnings = [];

    // Compute ECOG-based risk score
    if (clinicalStatus && clinicalStatus.performance_status && clinicalStatus.performance_status.ecog_score !== undefined) {
      const ecogScore = clinicalStatus.performance_status.ecog_score;
      computedScores.push({
        score_name: 'ECOG Performance Risk',
        value: ecogScore,
        interpretation: this.interpretECOGScore(ecogScore),
        components: [
          { factor: 'ECOG Score', value: ecogScore, weight: 1.0 }
        ]
      });

      if (ecogScore >= 3) {
        warnings.push('Poor performance status may limit treatment options');
      }
    }

    // Compute lab-based risk scores
    if (labProfile && labProfile.normalized_values) {
      const labRiskScore = this.computeLabRiskScore(labProfile.normalized_values);
      if (labRiskScore.score > 0) {
        computedScores.push(labRiskScore);
      }
    }

    // Age-based risk assessment
    if (entities.demographics?.age) {
      const ageRisk = this.computeAgeRisk(entities.demographics.age);
      computedScores.push(ageRisk);

      if (entities.demographics.age > 75) {
        warnings.push('Advanced age may increase treatment-related toxicity');
      }
    }

    return {
      computed_scores: computedScores,
      contraindications: contraindications,
      warnings: warnings
    };
  }

  /**
   * Generate patient embedding for similarity matching
   */
  private async generatePatientEmbedding(
    demographics: any,
    clinicalStatus: any,
    labProfile: any,
    treatmentHistory: any
  ): Promise<number[]> {
    // Create comprehensive patient representation
    const patientText = this.createPatientEmbeddingText(demographics, clinicalStatus, labProfile, treatmentHistory);
    return this.createSimpleEmbedding(patientText);
  }

  // Helper methods
  private normalizeGender(gender?: string): 'male' | 'female' | 'other' {
    if (!gender) return 'other';
    const g = gender.toLowerCase();
    if (g.includes('male') && !g.includes('female')) return 'male';
    if (g.includes('female')) return 'female';
    return 'other';
  }

  private identifyCodeSystem(system?: string): 'ICD-10' | 'ICD-9' | 'SNOMED' {
    if (!system) return 'ICD-10';
    if (system.includes('icd10') || system.includes('icd-10')) return 'ICD-10';
    if (system.includes('icd9') || system.includes('icd-9')) return 'ICD-9';
    if (system.includes('snomed')) return 'SNOMED';
    return 'ICD-10';
  }

  private normalizeLabValue(testName: string, value: number, unit: string): { value: number; unit: string } {
    // Lab value normalization logic (similar to trial parsing)
    const test = testName.toLowerCase();

    const conversions: { [key: string]: { [unit: string]: { multiplier: number; targetUnit: string } } } = {
      'hemoglobin': {
        'g/l': { multiplier: 0.1, targetUnit: 'g/dL' },
        'mmol/l': { multiplier: 0.62, targetUnit: 'g/dL' }
      },
      'creatinine': {
        'μmol/l': { multiplier: 0.0113, targetUnit: 'mg/dL' },
        'umol/l': { multiplier: 0.0113, targetUnit: 'mg/dL' }
      }
    };

    for (const [testKey, unitConversions] of Object.entries(conversions)) {
      if (test.includes(testKey)) {
        const conversion = unitConversions[unit.toLowerCase()];
        if (conversion) {
          return {
            value: value * conversion.multiplier,
            unit: conversion.targetUnit
          };
        }
      }
    }

    return { value, unit };
  }

  private getLabReferenceRange(testName: string): { min: number; max: number; unit: string } {
    const ranges: { [key: string]: { min: number; max: number; unit: string } } = {
      'hemoglobin': { min: 12.0, max: 16.0, unit: 'g/dL' },
      'hematocrit': { min: 36.0, max: 48.0, unit: '%' },
      'white blood cell count': { min: 4000, max: 11000, unit: '/μL' },
      'platelet count': { min: 150000, max: 450000, unit: '/μL' },
      'creatinine': { min: 0.6, max: 1.2, unit: 'mg/dL' },
      'glucose': { min: 70, max: 100, unit: 'mg/dL' },
      'alt': { min: 7, max: 56, unit: 'U/L' },
      'ast': { min: 10, max: 40, unit: 'U/L' }
    };

    const testKey = Object.keys(ranges).find(key =>
      testName.toLowerCase().includes(key)
    );

    return testKey ? ranges[testKey] : { min: 0, max: 100, unit: '' };
  }

  private determineLabStatus(value: number, referenceRange: any): 'normal' | 'abnormal' | 'critical' | 'high' | 'low' {
    if (value < referenceRange.min * 0.5 || value > referenceRange.max * 2) return 'critical';
    if (value < referenceRange.min) return 'low';
    if (value > referenceRange.max) return 'high';
    return 'normal';
  }

  private computeLabRatios(normalizedValues: any[]): any[] {
    const ratios = [];

    // Find specific lab values for ratio calculations
    const neutrophils = normalizedValues.find(v => v.test_name.toLowerCase().includes('neutrophil'));
    const lymphocytes = normalizedValues.find(v => v.test_name.toLowerCase().includes('lymphocyte'));

    if (neutrophils && lymphocytes) {
      const nlr = neutrophils.normalized_value / lymphocytes.normalized_value;
      ratios.push({
        ratio_name: 'Neutrophil-to-Lymphocyte Ratio (NLR)',
        value: parseFloat(nlr.toFixed(2)),
        interpretation: nlr > 3.0 ? 'Elevated (>3.0)' : 'Normal (≤3.0)'
      });
    }

    return ratios;
  }

  private normalizeMedicationStatus(status?: string): 'active' | 'discontinued' | 'completed' {
    if (!status) return 'active';
    const s = status.toLowerCase();
    if (s.includes('active') || s.includes('current')) return 'active';
    if (s.includes('stopped') || s.includes('discontinued')) return 'discontinued';
    if (s.includes('completed')) return 'completed';
    return 'active';
  }

  private interpretECOGScore(score: number): string {
    const interpretations = {
      0: 'Fully active (excellent prognosis)',
      1: 'Restricted in strenuous activity (good prognosis)',
      2: 'Ambulatory but unable to work (fair prognosis)',
      3: 'Limited self-care (poor prognosis)',
      4: 'Completely disabled (very poor prognosis)'
    };

    return interpretations[score as keyof typeof interpretations] || 'Unknown score';
  }

  private computeLabRiskScore(labValues: any[]): any {
    let riskScore = 0;
    const components = [];

    for (const lab of labValues) {
      if (lab.status === 'critical') {
        riskScore += 3;
        components.push({ factor: `Critical ${lab.test_name}`, value: lab.value, weight: 3 });
      } else if (lab.status === 'abnormal' || lab.status === 'high' || lab.status === 'low') {
        riskScore += 1;
        components.push({ factor: `Abnormal ${lab.test_name}`, value: lab.value, weight: 1 });
      }
    }

    return {
      score_name: 'Laboratory Risk Score',
      value: riskScore,
      interpretation: riskScore >= 5 ? 'High Risk' : riskScore >= 2 ? 'Moderate Risk' : 'Low Risk',
      components: components
    };
  }

  private computeAgeRisk(age: number): any {
    let riskLevel = 'Low';
    let score = 0;

    if (age >= 75) {
      riskLevel = 'High';
      score = 3;
    } else if (age >= 65) {
      riskLevel = 'Moderate';
      score = 2;
    } else if (age >= 18) {
      riskLevel = 'Low';
      score = 1;
    }

    return {
      score_name: 'Age-Related Risk',
      value: score,
      interpretation: `${riskLevel} risk based on age ${age}`,
      components: [
        { factor: 'Age', value: age, weight: 1.0 }
      ]
    };
  }

  private createPatientEmbeddingText(demographics: any, clinicalStatus: any, labProfile: any, treatmentHistory: any): string {
    const parts = [];

    // Demographics
    parts.push(`Age ${demographics.age || 'unknown'} ${demographics.gender || 'unknown'} ${demographics.ethnicity || ''}`);

    // Clinical status
    parts.push(clinicalStatus.primary_diagnosis || '');
    parts.push(clinicalStatus.disease_stage || '');

    // Biomarkers
    if (labProfile.biomarker_panel && Array.isArray(labProfile.biomarker_panel)) {
      labProfile.biomarker_panel.forEach((bio: any) => {
        parts.push(`${bio.name} ${bio.positive ? 'positive' : 'negative'}`);
      });
    }

    // Medications
    if (treatmentHistory.current_medications && Array.isArray(treatmentHistory.current_medications)) {
      treatmentHistory.current_medications.forEach((med: any) => {
        parts.push(med.name);
      });
    }

    return parts.join(' ').toLowerCase();
  }

  private createSimpleEmbedding(text: string): number[] {
    // Simple embedding based on medical features (similar to trial parsing)
    const features = [
      // Demographics
      text.includes('male') ? 1 : 0,
      text.includes('female') ? 1 : 0,

      // Age groups
      text.includes('age') ? 1 : 0,

      // Diagnoses
      text.includes('cancer') ? 1 : 0,
      text.includes('carcinoma') ? 1 : 0,
      text.includes('breast') ? 1 : 0,
      text.includes('lung') ? 1 : 0,

      // Biomarkers
      text.includes('her2') ? 1 : 0,
      text.includes('er') || text.includes('estrogen') ? 1 : 0,
      text.includes('pr') || text.includes('progesterone') ? 1 : 0,
      text.includes('positive') ? 1 : 0,
      text.includes('negative') ? 1 : 0,

      // Treatments
      text.includes('tamoxifen') ? 1 : 0,
      text.includes('chemotherapy') ? 1 : 0,
      text.includes('radiation') ? 1 : 0,

      // Performance
      text.includes('ecog') ? 1 : 0,
      text.includes('karnofsky') ? 1 : 0,

      // Staging
      text.includes('stage') ? 1 : 0,
      text.includes('metasta') ? 1 : 0
    ];

    // Pad to 128 dimensions
    while (features.length < 128) {
      features.push(0);
    }

    return features.slice(0, 128);
  }

  private identifyDataSources(entities: ExtractedMedicalEntities, fhirData?: any, clinicalNotes?: string): string[] {
    const sources = [];

    if (entities) sources.push('OCR/Entity Extraction');
    if (fhirData) sources.push('FHIR Data');
    if (clinicalNotes) sources.push('Clinical Notes');

    return sources;
  }

  private calculateNormalizationConfidence(
    entities: ExtractedMedicalEntities,
    demographics: any,
    clinicalStatus: any,
    labProfile: any
  ): number {
    let score = 50; // Base score

    // Demographics completeness
    if (demographics.age) score += 10;
    if (demographics.gender !== 'other') score += 5;

    // Clinical completeness
    if (clinicalStatus.primary_diagnosis) score += 15;
    if (clinicalStatus.disease_stage) score += 10;

    // Lab data completeness
    if (labProfile && labProfile.normalized_values && labProfile.normalized_values.length > 0) score += 10;
    if (labProfile && labProfile.biomarker_panel && labProfile.biomarker_panel.length > 0) score += 10;

    return Math.min(100, score);
  }
}

export default EMRNormalizationPipeline;