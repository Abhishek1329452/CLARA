import pdf from 'pdf-parse';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { promises as fs } from 'fs';
import path from 'path';
import { z } from 'zod';
// Schema for structured medical data
export const MedicalDataSchema = z.object({
    patient_info: z.object({
        name: z.string().optional(),
        age: z.number().optional(),
        gender: z.enum(['male', 'female', 'other']).optional(),
        date_of_birth: z.string().optional(),
        mrn: z.string().optional() // Medical Record Number
    }),
    diagnoses: z.array(z.object({
        condition: z.string(),
        icd_code: z.string().optional(),
        stage: z.string().optional(),
        date_diagnosed: z.string().optional(),
        status: z.enum(['active', 'resolved', 'chronic', 'suspected']).optional()
    })),
    laboratory_results: z.array(z.object({
        test_name: z.string(),
        result: z.string(),
        unit: z.string().optional(),
        reference_range: z.string().optional(),
        status: z.enum(['normal', 'abnormal', 'critical', 'high', 'low']).optional(),
        date: z.string().optional()
    })),
    biomarkers: z.array(z.object({
        name: z.string(),
        result: z.string(),
        positive: z.boolean().optional(),
        percentage: z.number().optional(),
        intensity: z.string().optional(),
        method: z.string().optional(),
        date: z.string().optional()
    })),
    imaging_results: z.array(z.object({
        type: z.string(), // CT, MRI, PET, X-ray, etc.
        body_part: z.string(),
        findings: z.string(),
        impression: z.string(),
        date: z.string().optional()
    })),
    pathology: z.object({
        tissue_type: z.string().optional(),
        histology: z.string().optional(),
        grade: z.string().optional(),
        tumor_size: z.string().optional(),
        lymph_nodes: z.string().optional(),
        metastasis: z.string().optional(),
        tnm_staging: z.string().optional(),
        molecular_markers: z.array(z.object({
            marker: z.string(),
            status: z.string(),
            percentage: z.number().optional()
        })).optional()
    }).optional(),
    medications: z.array(z.object({
        name: z.string(),
        dosage: z.string().optional(),
        frequency: z.string().optional(),
        route: z.string().optional(),
        start_date: z.string().optional(),
        status: z.enum(['current', 'discontinued', 'completed']).optional()
    })),
    treatment_history: z.array(z.object({
        treatment_type: z.string(), // surgery, chemotherapy, radiation, etc.
        details: z.string(),
        start_date: z.string().optional(),
        end_date: z.string().optional(),
        response: z.string().optional()
    })),
    performance_status: z.object({
        ecog: z.number().min(0).max(4).optional(),
        karnofsky: z.number().min(0).max(100).optional(),
        description: z.string().optional()
    }).optional(),
    allergies: z.array(z.string()),
    vital_signs: z.object({
        blood_pressure: z.string().optional(),
        heart_rate: z.number().optional(),
        temperature: z.number().optional(),
        weight: z.number().optional(),
        height: z.number().optional(),
        bmi: z.number().optional()
    }).optional(),
    report_metadata: z.object({
        report_type: z.string(),
        report_date: z.string(),
        ordering_physician: z.string().optional(),
        facility: z.string().optional(),
        document_source: z.string()
    })
});
export class MedicalReportParser {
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
                maxOutputTokens: 4096,
            }
        });
    }
    /**
     * Parse PDF medical report and extract structured data
     */
    async parsePDFReport(filePath) {
        try {
            console.log(`📄 Parsing PDF medical report: ${path.basename(filePath)}`);
            // Extract text from PDF
            const pdfBuffer = await fs.readFile(filePath);
            const pdfData = await pdf(pdfBuffer);
            const rawText = pdfData.text;
            console.log(`📝 Extracted ${rawText.length} characters from PDF`);
            // Identify report type
            const reportType = this.identifyReportType(rawText);
            console.log(`🔍 Identified report type: ${reportType}`);
            // Extract structured data using AI
            const structuredData = await this.extractStructuredData(rawText, reportType);
            // Validate and clean the data
            const validationResult = this.validateMedicalData(structuredData);
            return {
                raw_text: rawText,
                structured_data: validationResult.data,
                confidence_score: validationResult.confidence,
                extraction_errors: validationResult.errors
            };
        }
        catch (error) {
            console.error('Error parsing PDF report:', error);
            throw new Error(`Failed to parse medical report: ${error.message}`);
        }
    }
    /**
     * Identify the type of medical report based on content
     */
    identifyReportType(text) {
        const reportTypes = {
            'laboratory': ['lab', 'blood', 'chemistry', 'hematology', 'complete blood count', 'cbc'],
            'pathology': ['pathology', 'biopsy', 'tissue', 'histology', 'cytology'],
            'imaging': ['ct scan', 'mri', 'pet scan', 'x-ray', 'ultrasound', 'mammography'],
            'oncology': ['oncology', 'cancer', 'tumor', 'chemotherapy', 'radiation'],
            'genomic': ['genetic', 'molecular', 'mutation', 'sequencing', 'biomarker'],
            'comprehensive': ['history', 'physical', 'assessment', 'plan', 'comprehensive']
        };
        const lowerText = text.toLowerCase();
        for (const [type, keywords] of Object.entries(reportTypes)) {
            if (keywords.some(keyword => lowerText.includes(keyword))) {
                return type;
            }
        }
        return 'general';
    }
    /**
     * Extract structured medical data using AI
     */
    async extractStructuredData(text, reportType) {
        const prompt = this.buildExtractionPrompt(text, reportType);
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const extractedText = response.text();
            // Clean and parse JSON
            const cleanedText = extractedText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            const parsedData = JSON.parse(cleanedText);
            return parsedData;
        }
        catch (error) {
            console.error('Error extracting structured data:', error);
            // Fallback to basic extraction
            return this.fallbackExtraction(text, reportType);
        }
    }
    /**
     * Build AI prompt for medical data extraction
     */
    buildExtractionPrompt(text, reportType) {
        const basePrompt = `
You are a medical AI assistant specializing in extracting structured data from medical reports.
Extract all relevant medical information from the following ${reportType} report and return it in JSON format.

IMPORTANT INSTRUCTIONS:
1. Return ONLY valid JSON, no additional text or markdown
2. Use the exact schema structure provided below
3. If information is not available, use null or empty arrays
4. Extract ALL laboratory values, biomarkers, and diagnostic information
5. Pay special attention to cancer staging, biomarkers, and treatment history
6. Include specific numerical values with units when available

REQUIRED JSON SCHEMA:
{
  "patient_info": {
    "name": "string or null",
    "age": "number or null",
    "gender": "male|female|other or null",
    "date_of_birth": "YYYY-MM-DD or null",
    "mrn": "string or null"
  },
  "diagnoses": [
    {
      "condition": "string",
      "icd_code": "string or null",
      "stage": "string or null",
      "date_diagnosed": "YYYY-MM-DD or null",
      "status": "active|resolved|chronic|suspected or null"
    }
  ],
  "laboratory_results": [
    {
      "test_name": "string",
      "result": "string",
      "unit": "string or null",
      "reference_range": "string or null",
      "status": "normal|abnormal|critical|high|low or null",
      "date": "YYYY-MM-DD or null"
    }
  ],
  "biomarkers": [
    {
      "name": "string",
      "result": "string",
      "positive": "boolean or null",
      "percentage": "number or null",
      "intensity": "string or null",
      "method": "string or null",
      "date": "YYYY-MM-DD or null"
    }
  ],
  "imaging_results": [
    {
      "type": "string",
      "body_part": "string",
      "findings": "string",
      "impression": "string",
      "date": "YYYY-MM-DD or null"
    }
  ],
  "pathology": {
    "tissue_type": "string or null",
    "histology": "string or null",
    "grade": "string or null",
    "tumor_size": "string or null",
    "lymph_nodes": "string or null",
    "metastasis": "string or null",
    "tnm_staging": "string or null",
    "molecular_markers": [
      {
        "marker": "string",
        "status": "string",
        "percentage": "number or null"
      }
    ]
  },
  "medications": [
    {
      "name": "string",
      "dosage": "string or null",
      "frequency": "string or null",
      "route": "string or null",
      "start_date": "YYYY-MM-DD or null",
      "status": "current|discontinued|completed or null"
    }
  ],
  "treatment_history": [
    {
      "treatment_type": "string",
      "details": "string",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "response": "string or null"
    }
  ],
  "performance_status": {
    "ecog": "number 0-4 or null",
    "karnofsky": "number 0-100 or null",
    "description": "string or null"
  },
  "allergies": ["string"],
  "vital_signs": {
    "blood_pressure": "string or null",
    "heart_rate": "number or null",
    "temperature": "number or null",
    "weight": "number or null",
    "height": "number or null",
    "bmi": "number or null"
  },
  "report_metadata": {
    "report_type": "${reportType}",
    "report_date": "YYYY-MM-DD or null",
    "ordering_physician": "string or null",
    "facility": "string or null",
    "document_source": "pdf_upload"
  }
}

MEDICAL REPORT TEXT:
${text}

Extract the information and return ONLY the JSON response:`;
        return basePrompt;
    }
    /**
     * Fallback extraction for when AI fails
     */
    fallbackExtraction(text, reportType) {
        console.warn('Using fallback extraction method');
        // Basic regex-based extraction
        const fallbackData = {
            patient_info: {
                name: this.extractPatientName(text),
                age: this.extractAge(text),
                gender: this.extractGender(text),
                date_of_birth: null,
                mrn: this.extractMRN(text)
            },
            diagnoses: this.extractDiagnoses(text),
            laboratory_results: this.extractLabResults(text),
            biomarkers: [],
            imaging_results: [],
            pathology: null,
            medications: [],
            treatment_history: [],
            performance_status: null,
            allergies: [],
            vital_signs: null,
            report_metadata: {
                report_type: reportType,
                report_date: new Date().toISOString().split('T')[0],
                ordering_physician: null,
                facility: null,
                document_source: 'pdf_upload'
            }
        };
        return fallbackData;
    }
    // Basic extraction methods for fallback
    extractPatientName(text) {
        const nameRegex = /(?:patient|name):\s*([A-Za-z\s,]+)/i;
        const match = text.match(nameRegex);
        return match ? match[1].trim() : null;
    }
    extractAge(text) {
        const ageRegex = /(?:age|years old):\s*(\d+)/i;
        const match = text.match(ageRegex);
        return match ? parseInt(match[1]) : null;
    }
    extractGender(text) {
        const genderRegex = /(?:sex|gender):\s*(male|female|m|f)/i;
        const match = text.match(genderRegex);
        if (match) {
            const gender = match[1].toLowerCase();
            if (gender === 'male' || gender === 'm')
                return 'male';
            if (gender === 'female' || gender === 'f')
                return 'female';
        }
        return null;
    }
    extractMRN(text) {
        const mrnRegex = /(?:mrn|medical record|record number):\s*([A-Za-z0-9]+)/i;
        const match = text.match(mrnRegex);
        return match ? match[1] : null;
    }
    extractDiagnoses(text) {
        const diagnosisKeywords = ['diagnosis', 'condition', 'cancer', 'carcinoma', 'adenocarcinoma'];
        const diagnoses = [];
        for (const keyword of diagnosisKeywords) {
            const regex = new RegExp(`${keyword}[:\s]*([^.\\n]+)`, 'gi');
            const matches = text.matchAll(regex);
            for (const match of matches) {
                if (match[1] && match[1].trim().length > 3) {
                    diagnoses.push({
                        condition: match[1].trim(),
                        icd_code: null,
                        stage: null,
                        date_diagnosed: null,
                        status: 'active'
                    });
                }
            }
        }
        return diagnoses;
    }
    extractLabResults(text) {
        const labResults = [];
        // Common lab value patterns
        const labPatterns = [
            /([A-Za-z\s]+):\s*([0-9.]+)\s*([A-Za-z/%]+)?/g,
            /([A-Za-z\s]+)\s+([0-9.]+)\s+([A-Za-z/%]+)\s*\(([^)]+)\)/g
        ];
        for (const pattern of labPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                if (match[1] && match[2]) {
                    labResults.push({
                        test_name: match[1].trim(),
                        result: match[2],
                        unit: match[3] || null,
                        reference_range: match[4] || null,
                        status: null,
                        date: null
                    });
                }
            }
        }
        return labResults;
    }
    /**
     * Validate extracted medical data
     */
    validateMedicalData(data) {
        const errors = [];
        let confidence = 1.0;
        try {
            // Validate against schema
            const validatedData = MedicalDataSchema.parse(data);
            // Calculate confidence based on data completeness
            const completeness = this.calculateDataCompleteness(validatedData);
            confidence = Math.max(0.3, completeness);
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
                confidence = 0.2;
            }
            // Return with default values for invalid data
            const defaultData = {
                patient_info: {
                    name: null,
                    age: null,
                    gender: null,
                    date_of_birth: null,
                    mrn: null
                },
                diagnoses: [],
                laboratory_results: [],
                biomarkers: [],
                imaging_results: [],
                pathology: null,
                medications: [],
                treatment_history: [],
                performance_status: null,
                allergies: [],
                vital_signs: null,
                report_metadata: {
                    report_type: 'unknown',
                    report_date: new Date().toISOString().split('T')[0],
                    ordering_physician: null,
                    facility: null,
                    document_source: 'pdf_upload'
                }
            };
            return {
                data: defaultData,
                confidence,
                errors
            };
        }
    }
    /**
     * Calculate data completeness score
     */
    calculateDataCompleteness(data) {
        let totalFields = 0;
        let filledFields = 0;
        // Check patient info
        const patientFields = Object.values(data.patient_info);
        totalFields += patientFields.length;
        filledFields += patientFields.filter(v => v !== null && v !== undefined).length;
        // Check arrays
        totalFields += 5; // diagnoses, lab_results, biomarkers, imaging, medications
        if (data.diagnoses.length > 0)
            filledFields++;
        if (data.laboratory_results.length > 0)
            filledFields++;
        if (data.biomarkers.length > 0)
            filledFields++;
        if (data.imaging_results.length > 0)
            filledFields++;
        if (data.medications.length > 0)
            filledFields++;
        // Check optional objects
        if (data.pathology) {
            totalFields++;
            filledFields++;
        }
        if (data.performance_status) {
            totalFields++;
            filledFields++;
        }
        return totalFields > 0 ? filledFields / totalFields : 0;
    }
    /**
     * Process multiple medical reports and combine data
     */
    async processMultipleReports(filePaths) {
        const individualReports = [];
        for (const filePath of filePaths) {
            try {
                const result = await this.parsePDFReport(filePath);
                individualReports.push({
                    filename: path.basename(filePath),
                    data: result.structured_data,
                    confidence: result.confidence_score,
                    errors: result.extraction_errors
                });
            }
            catch (error) {
                console.error(`Failed to process ${filePath}:`, error);
                individualReports.push({
                    filename: path.basename(filePath),
                    data: null,
                    confidence: 0,
                    errors: [error.message]
                });
            }
        }
        // Combine data from multiple reports
        const combinedData = this.combineReportData(individualReports.map(r => r.data).filter(Boolean));
        const overallConfidence = individualReports.reduce((sum, r) => sum + r.confidence, 0) / individualReports.length;
        return {
            combined_data: combinedData,
            individual_reports: individualReports,
            overall_confidence: overallConfidence
        };
    }
    /**
     * Combine data from multiple medical reports
     */
    combineReportData(reports) {
        if (reports.length === 0) {
            throw new Error('No valid reports to combine');
        }
        if (reports.length === 1) {
            return reports[0];
        }
        // Start with the first report as base
        const combined = { ...reports[0] };
        // Merge data from subsequent reports
        for (let i = 1; i < reports.length; i++) {
            const report = reports[i];
            // Merge patient info (prefer non-null values)
            Object.keys(combined.patient_info).forEach(key => {
                if (!combined.patient_info[key] && report.patient_info[key]) {
                    combined.patient_info[key] = report.patient_info[key];
                }
            });
            // Combine arrays (remove duplicates)
            combined.diagnoses = this.mergeDiagnoses(combined.diagnoses, report.diagnoses);
            combined.laboratory_results = this.mergeLabResults(combined.laboratory_results, report.laboratory_results);
            combined.biomarkers = this.mergeBiomarkers(combined.biomarkers, report.biomarkers);
            combined.imaging_results = [...combined.imaging_results, ...report.imaging_results];
            combined.medications = this.mergeMedications(combined.medications, report.medications);
            combined.treatment_history = [...combined.treatment_history, ...report.treatment_history];
            combined.allergies = Array.from(new Set([...combined.allergies, ...report.allergies]));
            // Merge pathology (prefer more complete data)
            if (!combined.pathology && report.pathology) {
                combined.pathology = report.pathology;
            }
            // Merge performance status (prefer more recent)
            if (!combined.performance_status && report.performance_status) {
                combined.performance_status = report.performance_status;
            }
            // Merge vital signs (prefer more recent)
            if (!combined.vital_signs && report.vital_signs) {
                combined.vital_signs = report.vital_signs;
            }
        }
        return combined;
    }
    // Helper methods for merging specific data types
    mergeDiagnoses(existing, newData) {
        const merged = [...existing];
        for (const newDiagnosis of newData) {
            const exists = existing.some(d => d.condition.toLowerCase() === newDiagnosis.condition.toLowerCase());
            if (!exists) {
                merged.push(newDiagnosis);
            }
        }
        return merged;
    }
    mergeLabResults(existing, newData) {
        const merged = [...existing];
        for (const newResult of newData) {
            const exists = existing.some(r => r.test_name.toLowerCase() === newResult.test_name.toLowerCase() &&
                r.date === newResult.date);
            if (!exists) {
                merged.push(newResult);
            }
        }
        return merged;
    }
    mergeBiomarkers(existing, newData) {
        const merged = [...existing];
        for (const newBiomarker of newData) {
            const existingIndex = existing.findIndex(b => b.name.toLowerCase() === newBiomarker.name.toLowerCase());
            if (existingIndex === -1) {
                merged.push(newBiomarker);
            }
            else {
                // Update with more recent data if available
                if (newBiomarker.date && (!existing[existingIndex].date || newBiomarker.date > existing[existingIndex].date)) {
                    merged[existingIndex] = newBiomarker;
                }
            }
        }
        return merged;
    }
    mergeMedications(existing, newData) {
        const merged = [...existing];
        for (const newMed of newData) {
            const exists = existing.some(m => m.name.toLowerCase() === newMed.name.toLowerCase());
            if (!exists) {
                merged.push(newMed);
            }
        }
        return merged;
    }
}
export const medicalReportParser = new MedicalReportParser();
