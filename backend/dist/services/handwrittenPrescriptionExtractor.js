import Tesseract from 'tesseract.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import path from 'path';
import { z } from 'zod';
const PrescriptionDataSchema = z.object({
    prescriber_info: z.object({
        name: z.string().optional(),
        license_number: z.string().optional(),
        npi_number: z.string().optional(),
        practice_name: z.string().optional(),
        address: z.string().optional(),
        phone: z.string().optional(),
        signature: z.boolean().optional()
    }),
    patient_info: z.object({
        name: z.string().optional(),
        date_of_birth: z.string().optional(),
        address: z.string().optional(),
        phone: z.string().optional(),
        medical_record_number: z.string().optional()
    }),
    prescription_details: z.object({
        prescription_date: z.string().optional(),
        prescription_number: z.string().optional(),
        dea_number: z.string().optional(),
        validity_period: z.string().optional()
    }),
    medications: z.array(z.object({
        medication_name: z.string(),
        generic_name: z.string().optional(),
        strength: z.string().optional(),
        dosage_form: z.string().optional(),
        quantity: z.string().optional(),
        directions: z.string().optional(),
        frequency: z.string().optional(),
        duration: z.string().optional(),
        route: z.string().optional(),
        refills: z.number().optional(),
        daw: z.boolean().optional(),
        indication: z.string().optional(),
        ndc_number: z.string().optional(),
        controlled_substance: z.boolean().optional(),
        schedule: z.string().optional()
    })),
    pharmacy_instructions: z.object({
        special_instructions: z.array(z.string()).optional(),
        counseling_required: z.boolean().optional(),
        generic_substitution: z.boolean().optional(),
        prior_authorization: z.boolean().optional()
    }).optional(),
    clinical_information: z.object({
        diagnosis: z.array(z.string()).optional(),
        allergies: z.array(z.string()).optional(),
        drug_interactions: z.array(z.string()).optional(),
        contraindications: z.array(z.string()).optional(),
        monitoring_requirements: z.array(z.string()).optional()
    }).optional(),
    oncology_specific: z.object({
        cancer_type: z.string().optional(),
        treatment_protocol: z.string().optional(),
        cycle_information: z.string().optional(),
        supportive_care: z.array(z.string()).optional(),
        premedications: z.array(z.string()).optional(),
        dose_modifications: z.string().optional()
    }).optional(),
    quality_indicators: z.object({
        legibility_score: z.number().optional(),
        completeness_score: z.number().optional(),
        safety_flags: z.array(z.string()).optional(),
        verification_needed: z.array(z.string()).optional()
    })
});
export class HandwrittenPrescriptionExtractor {
    gemini;
    model;
    constructor() {
        this.gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.model = this.gemini.getGenerativeModel({
            model: 'gemini-1.5-flash',
            generationConfig: {
                temperature: 0.1,
                topK: 1,
                topP: 0.8,
                maxOutputTokens: 6144,
            }
        });
    }
    async extractFromImage(filePath) {
        try {
            console.log(`💊 Processing handwritten prescription: ${path.basename(filePath)}`);
            // Step 1: OCR text extraction
            const ocrResult = await this.performOCR(filePath);
            console.log(`🔍 OCR extracted ${ocrResult.text.length} characters with ${Math.round(ocrResult.confidence * 100)}% confidence`);
            // Step 2: Enhance OCR text with AI
            const enhancedText = await this.enhanceOCRText(ocrResult.text, filePath);
            // Step 3: Extract structured prescription data
            const extractionResult = await this.extractStructuredPrescriptionData(enhancedText.text);
            // Step 4: Validate and enhance with medical knowledge
            const validationResult = this.validatePrescriptionData(extractionResult.data);
            // Step 5: Perform safety checks
            const safetyFlags = this.performSafetyChecks(validationResult.data);
            // Calculate confidence scores
            const confidenceScores = {
                ocr_extraction: ocrResult.confidence,
                text_enhancement: enhancedText.confidence,
                ai_structuring: extractionResult.confidence,
                data_validation: validationResult.confidence,
                overall: this.calculateOverallConfidence([
                    ocrResult.confidence,
                    enhancedText.confidence,
                    extractionResult.confidence,
                    validationResult.confidence
                ])
            };
            return {
                raw_text: ocrResult.text,
                structured_data: validationResult.data,
                confidence_score: confidenceScores.overall,
                extraction_errors: validationResult.errors,
                processing_result: {
                    extracted_text: enhancedText.text,
                    ocr_confidence: ocrResult.confidence,
                    structured_data: validationResult.data,
                    confidence_scores: confidenceScores,
                    detected_medications: validationResult.data.medications.length,
                    safety_flags: safetyFlags
                }
            };
        }
        catch (error) {
            console.error('Error extracting prescription data:', error);
            throw new Error(`Failed to extract prescription data: ${error.message}`);
        }
    }
    async performOCR(filePath) {
        try {
            console.log('🔍 Performing OCR on prescription image...');
            const { data: { text, confidence } } = await Tesseract.recognize(filePath, 'eng', {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
                    }
                },
                tessedit_pageseg_mode: Tesseract.PSM.AUTO,
                tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,-:; /()',
            });
            return {
                text: text.trim(),
                confidence: confidence / 100 // Normalize to 0-1
            };
        }
        catch (error) {
            console.error('OCR failed:', error);
            return {
                text: '',
                confidence: 0
            };
        }
    }
    async enhanceOCRText(ocrText, imagePath) {
        try {
            console.log('🧠 Enhancing OCR text with AI...');
            const prompt = `
You are a medical AI assistant specializing in handwritten prescription interpretation.
The following text was extracted from a handwritten prescription using OCR and may contain errors.

Your task:
1. Correct obvious OCR errors, especially in medication names
2. Fix medical abbreviations and terminology
3. Standardize medical units and measurements
4. Improve readability while preserving original meaning
5. Focus on prescription safety and accuracy

OCR Text:
"${ocrText}"

Common OCR errors to fix:
- Medication names (e.g., "Lipitor" not "L1p1tor")
- Dosages (e.g., "50mg" not "50rng")
- Frequencies (e.g., "BID" not "B1D", "TID" not "T1D")
- Medical abbreviations (e.g., "PRN" not "PftN")
- Numbers (e.g., "30" not "3O", "1" not "l")

Return the corrected text, maintaining the original structure and format:`;
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const enhancedText = response.text().trim();
            return {
                text: enhancedText,
                confidence: 0.8 // AI enhancement confidence
            };
        }
        catch (error) {
            console.error('Text enhancement failed:', error);
            return {
                text: ocrText,
                confidence: 0.4
            };
        }
    }
    async extractStructuredPrescriptionData(text) {
        const prompt = `
You are a pharmacist and medical AI assistant specializing in prescription analysis.
Extract comprehensive structured data from the following prescription text.

IMPORTANT INSTRUCTIONS:
1. Return ONLY valid JSON, no additional text or markdown
2. Extract ALL medications with complete details
3. Identify prescriber and patient information
4. Focus on oncology medications and cancer treatment protocols
5. Include safety considerations and drug interactions
6. Extract dosing schedules and administration instructions

REQUIRED JSON SCHEMA:
{
  "prescriber_info": {
    "name": "string or null",
    "license_number": "string or null",
    "npi_number": "string or null",
    "practice_name": "string or null",
    "address": "string or null",
    "phone": "string or null",
    "signature": "boolean or null"
  },
  "patient_info": {
    "name": "string or null",
    "date_of_birth": "YYYY-MM-DD or null",
    "address": "string or null",
    "phone": "string or null",
    "medical_record_number": "string or null"
  },
  "prescription_details": {
    "prescription_date": "YYYY-MM-DD or null",
    "prescription_number": "string or null",
    "dea_number": "string or null",
    "validity_period": "string or null"
  },
  "medications": [
    {
      "medication_name": "string",
      "generic_name": "string or null",
      "strength": "string or null",
      "dosage_form": "tablet|capsule|injection|liquid or null",
      "quantity": "string or null",
      "directions": "string or null",
      "frequency": "string or null",
      "duration": "string or null",
      "route": "oral|IV|IM|SC|topical or null",
      "refills": "number or null",
      "daw": "boolean or null",
      "indication": "string or null",
      "ndc_number": "string or null",
      "controlled_substance": "boolean or null",
      "schedule": "C-I|C-II|C-III|C-IV|C-V or null"
    }
  ],
  "pharmacy_instructions": {
    "special_instructions": ["string"],
    "counseling_required": "boolean or null",
    "generic_substitution": "boolean or null",
    "prior_authorization": "boolean or null"
  },
  "clinical_information": {
    "diagnosis": ["string"],
    "allergies": ["string"],
    "drug_interactions": ["string"],
    "contraindications": ["string"],
    "monitoring_requirements": ["string"]
  },
  "oncology_specific": {
    "cancer_type": "string or null",
    "treatment_protocol": "string or null",
    "cycle_information": "string or null",
    "supportive_care": ["string"],
    "premedications": ["string"],
    "dose_modifications": "string or null"
  },
  "quality_indicators": {
    "legibility_score": "number 0-1",
    "completeness_score": "number 0-1",
    "safety_flags": ["string"],
    "verification_needed": ["string"]
  }
}

PRESCRIPTION TEXT:
${text}

Extract the information and return ONLY the JSON response:`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const extractedText = response.text();
            const cleanedText = extractedText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            const parsedData = JSON.parse(cleanedText);
            return {
                data: parsedData,
                confidence: 0.85
            };
        }
        catch (error) {
            console.error('Error in prescription AI extraction:', error);
            return {
                data: this.createFallbackPrescriptionData(text),
                confidence: 0.3
            };
        }
    }
    createFallbackPrescriptionData(text) {
        console.warn('Using fallback prescription extraction');
        const medications = this.extractBasicMedications(text);
        return {
            prescriber_info: {
                name: this.extractPrescriberName(text),
                license_number: null,
                npi_number: null,
                practice_name: null,
                address: null,
                phone: null,
                signature: null
            },
            patient_info: {
                name: this.extractPatientName(text),
                date_of_birth: null,
                address: null,
                phone: null,
                medical_record_number: null
            },
            prescription_details: {
                prescription_date: this.extractPrescriptionDate(text),
                prescription_number: null,
                dea_number: null,
                validity_period: null
            },
            medications: medications,
            pharmacy_instructions: null,
            clinical_information: null,
            oncology_specific: null,
            quality_indicators: {
                legibility_score: 0.3,
                completeness_score: 0.2,
                safety_flags: ['OCR_EXTRACTION_FAILED'],
                verification_needed: ['MANUAL_REVIEW_REQUIRED']
            }
        };
    }
    // Basic extraction methods for fallback
    extractBasicMedications(text) {
        const medications = [];
        const commonMeds = [
            'aspirin', 'ibuprofen', 'acetaminophen', 'metformin', 'lisinopril',
            'atorvastatin', 'amlodipine', 'omeprazole', 'levothyroxine',
            'carboplatin', 'cisplatin', 'doxorubicin', 'paclitaxel', 'cyclophosphamide'
        ];
        const lowerText = text.toLowerCase();
        for (const med of commonMeds) {
            if (lowerText.includes(med)) {
                medications.push({
                    medication_name: med,
                    generic_name: null,
                    strength: null,
                    dosage_form: null,
                    quantity: null,
                    directions: null,
                    frequency: null,
                    duration: null,
                    route: null,
                    refills: null,
                    daw: null,
                    indication: null,
                    ndc_number: null,
                    controlled_substance: false,
                    schedule: null
                });
            }
        }
        return medications;
    }
    extractPrescriberName(text) {
        const regex = /(?:dr\.?|doctor|md|physician)[\s:]*([A-Za-z\s,\.]+)/i;
        const match = text.match(regex);
        return match ? match[1].trim() : null;
    }
    extractPatientName(text) {
        const regex = /(?:patient|name)[\s:]*([A-Za-z\s,]+)/i;
        const match = text.match(regex);
        return match ? match[1].trim() : null;
    }
    extractPrescriptionDate(text) {
        const dateRegex = /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/;
        const match = text.match(dateRegex);
        if (match) {
            const [, month, day, year] = match;
            const fullYear = year.length === 2 ? `20${year}` : year;
            return `${fullYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        }
        return null;
    }
    validatePrescriptionData(data) {
        const errors = [];
        let confidence = 1.0;
        try {
            const validatedData = PrescriptionDataSchema.parse(data);
            // Calculate confidence based on data completeness and medication count
            const completeness = this.calculatePrescriptionDataCompleteness(validatedData);
            confidence = Math.max(0.2, completeness);
            return {
                data: validatedData,
                confidence,
                errors
            };
        }
        catch (error) {
            if (error instanceof z.ZodError) {
                error.errors.forEach(err => {
                    errors.push(`${err.path.join('.')}: ${err.message}`);
                });
                confidence = 0.1;
            }
            // Return minimal structure for invalid data
            const defaultData = {
                prescriber_info: {
                    name: null,
                    license_number: null,
                    npi_number: null,
                    practice_name: null,
                    address: null,
                    phone: null,
                    signature: null
                },
                patient_info: {
                    name: null,
                    date_of_birth: null,
                    address: null,
                    phone: null,
                    medical_record_number: null
                },
                prescription_details: {
                    prescription_date: null,
                    prescription_number: null,
                    dea_number: null,
                    validity_period: null
                },
                medications: [],
                pharmacy_instructions: null,
                clinical_information: null,
                oncology_specific: null,
                quality_indicators: {
                    legibility_score: 0.1,
                    completeness_score: 0.1,
                    safety_flags: ['VALIDATION_FAILED'],
                    verification_needed: ['COMPLETE_MANUAL_REVIEW']
                }
            };
            return {
                data: defaultData,
                confidence,
                errors
            };
        }
    }
    calculatePrescriptionDataCompleteness(data) {
        let totalFields = 0;
        let filledFields = 0;
        // Check main sections
        const sections = [data.prescriber_info, data.patient_info, data.prescription_details];
        sections.forEach(section => {
            const sectionValues = Object.values(section);
            totalFields += sectionValues.length;
            filledFields += sectionValues.filter(v => v !== null && v !== undefined).length;
        });
        // Medications are critical
        totalFields += 5; // Weight medications heavily
        if (data.medications.length > 0) {
            filledFields += 3; // Partial credit for having medications
            // Additional credit for complete medication information
            const medicationCompleteness = data.medications.reduce((sum, med) => {
                const medFields = Object.values(med);
                const medFilledFields = medFields.filter(v => v !== null && v !== undefined).length;
                return sum + (medFilledFields / medFields.length);
            }, 0) / data.medications.length;
            filledFields += Math.round(medicationCompleteness * 2);
        }
        return totalFields > 0 ? filledFields / totalFields : 0;
    }
    performSafetyChecks(data) {
        const flags = [];
        // Check for common safety issues
        if (data.medications.length === 0) {
            flags.push('NO_MEDICATIONS_DETECTED');
        }
        // Check for controlled substances without proper documentation
        data.medications.forEach(med => {
            if (med.controlled_substance && !data.prescriber_info.license_number) {
                flags.push('CONTROLLED_SUBSTANCE_WITHOUT_LICENSE');
            }
            if (med.medication_name && med.medication_name.length < 3) {
                flags.push('MEDICATION_NAME_TOO_SHORT');
            }
            if (!med.directions || med.directions.length < 5) {
                flags.push('INCOMPLETE_DIRECTIONS');
            }
        });
        // Check for missing critical information
        if (!data.prescriber_info.name) {
            flags.push('MISSING_PRESCRIBER_NAME');
        }
        if (!data.patient_info.name) {
            flags.push('MISSING_PATIENT_NAME');
        }
        if (!data.prescription_details.prescription_date) {
            flags.push('MISSING_PRESCRIPTION_DATE');
        }
        return flags;
    }
    calculateOverallConfidence(scores) {
        const validScores = scores.filter(score => score > 0);
        if (validScores.length === 0)
            return 0;
        // Weighted average with emphasis on OCR and AI structuring
        const weights = [0.3, 0.2, 0.4, 0.1]; // OCR, enhancement, AI, validation
        let weightedSum = 0;
        let totalWeight = 0;
        for (let i = 0; i < Math.min(scores.length, weights.length); i++) {
            if (scores[i] > 0) {
                weightedSum += scores[i] * weights[i];
                totalWeight += weights[i];
            }
        }
        return totalWeight > 0 ? weightedSum / totalWeight : 0;
    }
}
export const handwrittenPrescriptionExtractor = new HandwrittenPrescriptionExtractor();
