import GeminiService from './geminiService.js';

export interface Demographics {
  age?: number;
  gender?: 'male' | 'female' | 'other';
  date_of_birth?: string;
  ethnicity?: string;
}

export interface ClinicalStatus {
  ecog_score?: number;
  karnofsky_score?: number;
  disease_stage?: string;
  primary_diagnosis?: string;
  metastases?: boolean;
  performance_status?: string;
}

export interface LabResult {
  test_name: string;
  value: number | string;
  unit?: string;
  reference_range?: string;
  status?: 'normal' | 'abnormal' | 'critical';
  date?: string;
}

export interface Biomarker {
  name: string;
  result: string;
  positive: boolean;
  percentage?: number;
  mutation?: string;
}

export interface Medication {
  name: string;
  dosage?: string;
  frequency?: string;
  start_date?: string;
  end_date?: string;
  indication?: string;
}

export interface ExtractedMedicalEntities {
  demographics: Demographics;
  clinical_status: ClinicalStatus;
  lab_results: LabResult[];
  biomarkers: Biomarker[];
  medications: Medication[];
  medical_history: string[];
  allergies: string[];
  vital_signs: {
    blood_pressure?: string;
    heart_rate?: number;
    temperature?: number;
    weight?: number;
    height?: number;
    bmi?: number;
  };
  imaging_results: string[];
  raw_text: string;
  extraction_confidence: number;
}

export class MedicalEntityExtractor {

  static async extractEntities(text: string): Promise<ExtractedMedicalEntities> {
    try {
      console.log('🔬 Extracting medical entities from text...');

      const extractionPrompt = `
You are a medical AI expert specializing in clinical data extraction. Extract key medical information from the following medical report text and return it in a structured JSON format.

MEDICAL REPORT TEXT:
${text}

Extract the following information and format it as JSON:

{
  "demographics": {
    "age": number or null,
    "gender": "male" | "female" | "other" or null,
    "date_of_birth": "YYYY-MM-DD" or null,
    "ethnicity": string or null
  },
  "clinical_status": {
    "ecog_score": number (0-4) or null,
    "karnofsky_score": number (0-100) or null,
    "disease_stage": string or null,
    "primary_diagnosis": string or null,
    "metastases": boolean or null,
    "performance_status": string or null
  },
  "lab_results": [
    {
      "test_name": string,
      "value": number or string,
      "unit": string or null,
      "reference_range": string or null,
      "status": "normal" | "abnormal" | "critical" or null,
      "date": "YYYY-MM-DD" or null
    }
  ],
  "biomarkers": [
    {
      "name": string,
      "result": string,
      "positive": boolean,
      "percentage": number or null,
      "mutation": string or null
    }
  ],
  "medications": [
    {
      "name": string,
      "dosage": string or null,
      "frequency": string or null,
      "start_date": "YYYY-MM-DD" or null,
      "end_date": "YYYY-MM-DD" or null,
      "indication": string or null
    }
  ],
  "medical_history": [string],
  "allergies": [string],
  "vital_signs": {
    "blood_pressure": string or null,
    "heart_rate": number or null,
    "temperature": number or null,
    "weight": number or null,
    "height": number or null,
    "bmi": number or null
  },
  "imaging_results": [string],
  "extraction_confidence": number (0-100)
}

IMPORTANT EXTRACTION GUIDELINES:
- Extract exact values, don't make assumptions
- For lab results, identify test name, numeric value, and units
- Look for biomarkers like HER2, EGFR, BRCA1/2, PD-L1, etc.
- Identify cancer staging (TNM, Stage I-IV)
- Extract performance scores (ECOG 0-4, Karnofsky 0-100)
- Look for demographic info (age, gender, DOB)
- Extract all medications with dosages
- Identify any mention of metastases or disease progression
- Rate your extraction confidence based on text clarity and completeness

Return ONLY valid JSON, no additional text or explanations.`;

      const result = await GeminiService.generateContent(extractionPrompt);

      if (!result.success) {
        throw new Error('Failed to extract medical entities');
      }

      // Clean and parse the JSON response
      let cleanedText = result.result
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();

      // Try to find JSON block if wrapped in other text
      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cleanedText = jsonMatch[0];
      }

      const extractedData = JSON.parse(cleanedText);

      // Add the raw text for reference
      extractedData.raw_text = text.substring(0, 2000) + '...'; // First 2000 chars

      // Validate and normalize the extraction
      return this.validateAndNormalizeEntities(extractedData);

    } catch (error) {
      console.error('Error extracting medical entities:', error);

      // Return basic extraction with raw text
      return {
        demographics: {},
        clinical_status: {},
        lab_results: [],
        biomarkers: [],
        medications: [],
        medical_history: [],
        allergies: [],
        vital_signs: {},
        imaging_results: [],
        raw_text: text.substring(0, 2000),
        extraction_confidence: 10
      };
    }
  }

  private static validateAndNormalizeEntities(data: any): ExtractedMedicalEntities {
    // Ensure all required fields exist with proper types
    return {
      demographics: {
        age: this.safeNumber(data.demographics?.age),
        gender: this.safeGender(data.demographics?.gender),
        date_of_birth: this.safeString(data.demographics?.date_of_birth),
        ethnicity: this.safeString(data.demographics?.ethnicity)
      },
      clinical_status: {
        ecog_score: this.safeNumber(data.clinical_status?.ecog_score, 0, 4),
        karnofsky_score: this.safeNumber(data.clinical_status?.karnofsky_score, 0, 100),
        disease_stage: this.safeString(data.clinical_status?.disease_stage),
        primary_diagnosis: this.safeString(data.clinical_status?.primary_diagnosis),
        metastases: this.safeBoolean(data.clinical_status?.metastases),
        performance_status: this.safeString(data.clinical_status?.performance_status)
      },
      lab_results: Array.isArray(data.lab_results) ? data.lab_results.map(lab => ({
        test_name: this.safeString(lab.test_name) || 'Unknown Test',
        value: lab.value,
        unit: this.safeString(lab.unit),
        reference_range: this.safeString(lab.reference_range),
        status: this.safeStatus(lab.status),
        date: this.safeString(lab.date)
      })) : [],
      biomarkers: Array.isArray(data.biomarkers) ? data.biomarkers.map(bio => ({
        name: this.safeString(bio.name) || 'Unknown Biomarker',
        result: this.safeString(bio.result) || 'Unknown',
        positive: this.safeBoolean(bio.positive) || false,
        percentage: this.safeNumber(bio.percentage),
        mutation: this.safeString(bio.mutation)
      })) : [],
      medications: Array.isArray(data.medications) ? data.medications.map(med => ({
        name: this.safeString(med.name) || 'Unknown Medication',
        dosage: this.safeString(med.dosage),
        frequency: this.safeString(med.frequency),
        start_date: this.safeString(med.start_date),
        end_date: this.safeString(med.end_date),
        indication: this.safeString(med.indication)
      })) : [],
      medical_history: Array.isArray(data.medical_history) ? data.medical_history.filter(h => typeof h === 'string') : [],
      allergies: Array.isArray(data.allergies) ? data.allergies.filter(a => typeof a === 'string') : [],
      vital_signs: {
        blood_pressure: this.safeString(data.vital_signs?.blood_pressure),
        heart_rate: this.safeNumber(data.vital_signs?.heart_rate),
        temperature: this.safeNumber(data.vital_signs?.temperature),
        weight: this.safeNumber(data.vital_signs?.weight),
        height: this.safeNumber(data.vital_signs?.height),
        bmi: this.safeNumber(data.vital_signs?.bmi)
      },
      imaging_results: Array.isArray(data.imaging_results) ? data.imaging_results.filter(i => typeof i === 'string') : [],
      raw_text: this.safeString(data.raw_text) || '',
      extraction_confidence: this.safeNumber(data.extraction_confidence, 0, 100) || 50
    };
  }

  private static safeString(value: any): string | undefined {
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  }

  private static safeNumber(value: any, min?: number, max?: number): number | undefined {
    const num = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(num)) return undefined;
    if (min !== undefined && num < min) return undefined;
    if (max !== undefined && num > max) return undefined;
    return num;
  }

  private static safeBoolean(value: any): boolean | undefined {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const lower = value.toLowerCase();
      if (['true', 'yes', 'positive', '1'].includes(lower)) return true;
      if (['false', 'no', 'negative', '0'].includes(lower)) return false;
    }
    return undefined;
  }

  private static safeGender(value: any): 'male' | 'female' | 'other' | undefined {
    if (typeof value === 'string') {
      const lower = value.toLowerCase();
      if (['male', 'm', 'man'].includes(lower)) return 'male';
      if (['female', 'f', 'woman'].includes(lower)) return 'female';
      return 'other';
    }
    return undefined;
  }

  private static safeStatus(value: any): 'normal' | 'abnormal' | 'critical' | undefined {
    if (typeof value === 'string') {
      const lower = value.toLowerCase();
      if (['normal', 'n', 'within range'].includes(lower)) return 'normal';
      if (['abnormal', 'abnorm', 'outside range'].includes(lower)) return 'abnormal';
      if (['critical', 'crit', 'urgent'].includes(lower)) return 'critical';
    }
    return undefined;
  }
}

export default MedicalEntityExtractor;