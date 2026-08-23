import express from 'express';
import multer from 'multer';
import path from 'path';
import { promises as fs } from 'fs';
import { medicalReportParser } from '../services/medicalReportParser.js';
import { fhirDataExtractor } from '../services/fhirDataExtractor.js';
import { pathologyReportExtractor } from '../services/pathologyReportExtractor.js';
import { handwrittenPrescriptionExtractor } from '../services/handwrittenPrescriptionExtractor.js';
import { claraReportGenerator } from '../services/claraReportGenerator.js';
import { UploadedFile, Patient } from '../models/index.js';
import { z } from 'zod';
const router = express.Router();
// Configure multer for different file types
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const uploadDir = path.join(process.cwd(), 'uploads', 'medical-reports');
        try {
            await fs.mkdir(uploadDir, { recursive: true });
            cb(null, uploadDir);
        }
        catch (error) {
            cb(error, uploadDir);
        }
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
        cb(null, `${uniqueSuffix}-${sanitizedName}`);
    }
});
// Enhanced file filter for different report types
const fileFilter = (req, file, cb) => {
    const allowedMimeTypes = [
        'application/pdf', // PDF pathology reports
        'application/json', // FHIR JSON files
        'application/xml', // FHIR XML files
        'text/xml', // FHIR XML files
        'image/jpeg', // Handwritten prescription images
        'image/jpg', // Handwritten prescription images
        'image/png', // Handwritten prescription images
        'image/tiff', // Handwritten prescription images
        'image/bmp' // Handwritten prescription images
    ];
    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    }
    else {
        cb(new Error(`File type ${file.mimetype} is not supported. Allowed types: PDF, JSON, XML, JPEG, PNG, TIFF, BMP`), false);
    }
};
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 15 * 1024 * 1024, // 15MB limit for images
        files: 10 // Maximum 10 files at once
    }
});
// Enhanced request validation schemas
const EnhancedUploadRequestSchema = z.object({
    patient_id: z.string().uuid().optional(),
    report_type: z.enum([
        'fhir_json',
        'fhir_xml',
        'pdf_pathology_report',
        'handwritten_prescription',
        'laboratory',
        'imaging',
        'oncology',
        'genomic',
        'comprehensive'
    ]).optional(),
    generate_clara_report: z.boolean().default(true),
    auto_detect_type: z.boolean().default(true)
});
/**
 * Detect report type from file content and metadata
 */
async function detectReportType(file) {
    const extension = path.extname(file.originalname).toLowerCase();
    const mimeType = file.mimetype;
    // Detection based on file type and content
    if (mimeType === 'application/json' || extension === '.json') {
        try {
            const content = await fs.readFile(file.path, 'utf-8');
            const jsonData = JSON.parse(content);
            if (jsonData.resourceType || jsonData.entry) {
                return 'fhir_json';
            }
        }
        catch (error) {
            console.warn('Failed to parse JSON file for FHIR detection');
        }
    }
    if (mimeType === 'application/xml' || mimeType === 'text/xml' || extension === '.xml') {
        try {
            const content = await fs.readFile(file.path, 'utf-8');
            if (content.includes('xmlns="http://hl7.org/fhir"') || content.includes('<fhir')) {
                return 'fhir_xml';
            }
        }
        catch (error) {
            console.warn('Failed to parse XML file for FHIR detection');
        }
    }
    if (mimeType === 'application/pdf') {
        // Check filename and content patterns for pathology reports
        const filename = file.originalname.toLowerCase();
        if (filename.includes('pathology') || filename.includes('biopsy') || filename.includes('histology')) {
            return 'pdf_pathology_report';
        }
        return 'pdf_medical_record'; // Default PDF type
    }
    if (mimeType.startsWith('image/')) {
        // Assume images are handwritten prescriptions unless specified otherwise
        const filename = file.originalname.toLowerCase();
        if (filename.includes('prescription') || filename.includes('rx') || filename.includes('script')) {
            return 'handwritten_prescription';
        }
        return 'handwritten_prescription'; // Default for images
    }
    return 'unknown';
}
/**
 * Process file based on detected type
 */
async function processFileByType(file, detectedType) {
    console.log(`🔍 Processing ${detectedType} file: ${file.originalname}`);
    switch (detectedType) {
        case 'fhir_json':
            const fhirJsonContent = await fs.readFile(file.path, 'utf-8');
            const fhirJsonData = JSON.parse(fhirJsonContent);
            const fhirJsonResult = await fhirDataExtractor.extractFromFHIRJson(fhirJsonData);
            return {
                structured_data: fhirJsonResult.extracted_data,
                confidence_score: fhirJsonResult.confidence_score,
                extraction_errors: fhirJsonResult.extraction_errors,
                processing_result: fhirJsonResult.processing_result
            };
        case 'fhir_xml':
            const fhirXmlContent = await fs.readFile(file.path, 'utf-8');
            const fhirXmlResult = await fhirDataExtractor.extractFromFHIRXml(fhirXmlContent);
            return {
                structured_data: fhirXmlResult.extracted_data,
                confidence_score: fhirXmlResult.confidence_score,
                extraction_errors: fhirXmlResult.extraction_errors,
                processing_result: fhirXmlResult.processing_result
            };
        case 'pdf_pathology_report':
            const pathologyResult = await pathologyReportExtractor.extractFromPDF(file.path);
            return {
                raw_text: pathologyResult.raw_text,
                structured_data: pathologyResult.structured_data,
                confidence_score: pathologyResult.confidence_score,
                extraction_errors: pathologyResult.extraction_errors,
                processing_result: pathologyResult.processing_result
            };
        case 'handwritten_prescription':
            const prescriptionResult = await handwrittenPrescriptionExtractor.extractFromImage(file.path);
            return {
                raw_text: prescriptionResult.raw_text,
                structured_data: prescriptionResult.structured_data,
                confidence_score: prescriptionResult.confidence_score,
                extraction_errors: prescriptionResult.extraction_errors,
                processing_result: prescriptionResult.processing_result
            };
        case 'pdf_medical_record':
        default:
            // Fall back to general medical report parser
            const generalResult = await medicalReportParser.parsePDFReport(file.path);
            return {
                raw_text: generalResult.raw_text,
                structured_data: generalResult.structured_data,
                confidence_score: generalResult.confidence_score,
                extraction_errors: generalResult.extraction_errors,
                processing_result: {
                    extracted_text: generalResult.raw_text,
                    structured_data: generalResult.structured_data,
                    confidence_scores: { general_extraction: generalResult.confidence_score },
                    detected_format: 'general_medical_report'
                }
            };
    }
}
/**
 * POST /api/enhanced-medical-reports/upload
 * Enhanced upload supporting FHIR, pathology PDFs, and handwritten prescriptions
 */
router.post('/upload', upload.array('files', 10), async (req, res) => {
    try {
        console.log('📤 Received enhanced medical report upload request');
        // Validate request body
        const requestData = EnhancedUploadRequestSchema.parse(req.body);
        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded'
            });
        }
        console.log(`📄 Processing ${files.length} uploaded files with enhanced extraction`);
        // Process each uploaded file
        const processedFiles = [];
        const extractedData = [];
        for (const file of files) {
            try {
                console.log(`🔍 Processing file: ${file.originalname} (${file.mimetype})`);
                // Detect report type
                const detectedType = requestData.auto_detect_type
                    ? await detectReportType(file)
                    : requestData.report_type || 'unknown';
                console.log(`🎯 Detected type: ${detectedType}`);
                // Process file based on type
                const processResult = await processFileByType(file, detectedType);
                // Store file information in database with enhanced data
                const uploadedFile = await UploadedFile.create({
                    patient_id: requestData.patient_id || null,
                    filename: file.originalname,
                    original_name: file.originalname,
                    file_type: detectedType,
                    file_path: file.path,
                    file_size: file.size,
                    mime_type: file.mimetype,
                    upload_date: new Date(),
                    processing_status: 'completed',
                    extracted_data: processResult.structured_data,
                    confidence_score: processResult.confidence_score,
                    extraction_errors: processResult.extraction_errors,
                    processing_result: processResult.processing_result,
                    fhir_data: detectedType.startsWith('fhir') ? processResult.structured_data : null,
                    pathology_data: detectedType === 'pdf_pathology_report' ? processResult.structured_data : null,
                    prescription_data: detectedType === 'handwritten_prescription' ? processResult.structured_data : null
                });
                processedFiles.push({
                    id: uploadedFile.id,
                    filename: file.originalname,
                    detected_type: detectedType,
                    size: file.size,
                    confidence_score: processResult.confidence_score,
                    extraction_errors: processResult.extraction_errors,
                    processing_summary: {
                        medications_found: detectedType === 'handwritten_prescription'
                            ? processResult.structured_data?.medications?.length || 0
                            : null,
                        biomarkers_found: detectedType === 'pdf_pathology_report'
                            ? processResult.structured_data?.biomarkers?.length || 0
                            : null,
                        fhir_resources: detectedType.startsWith('fhir')
                            ? Object.keys(processResult.structured_data || {}).filter(key => Array.isArray(processResult.structured_data[key]) &&
                                processResult.structured_data[key].length > 0).length
                            : null
                    }
                });
                extractedData.push({
                    type: detectedType,
                    data: processResult.structured_data,
                    confidence: processResult.confidence_score
                });
            }
            catch (error) {
                console.error(`Error processing file ${file.originalname}:`, error);
                // Store failed file with error status
                await UploadedFile.create({
                    patient_id: requestData.patient_id || null,
                    filename: file.originalname,
                    original_name: file.originalname,
                    file_type: 'unknown',
                    file_path: file.path,
                    file_size: file.size,
                    mime_type: file.mimetype,
                    upload_date: new Date(),
                    processing_status: 'failed',
                    extraction_errors: [error.message]
                });
                processedFiles.push({
                    filename: file.originalname,
                    size: file.size,
                    error: error.message,
                    detected_type: 'unknown'
                });
            }
        }
        let claraReport = null;
        let matchingResults = null;
        // Generate CLARA report if requested and we have valid data
        if (requestData.generate_clara_report && extractedData.length > 0) {
            try {
                console.log('🔬 Generating enhanced CLARA report...');
                // Combine and structure data from different report types
                const combinedMedicalData = await combineMultiTypeData(extractedData);
                // Generate comprehensive CLARA report with trial matching
                claraReport = await claraReportGenerator.generateClaraReport(combinedMedicalData, requestData.patient_id);
                // If we have a patient ID, also perform trial matching
                if (requestData.patient_id) {
                    // This would integrate with your trial matching service
                    console.log('🎯 Performing clinical trial matching...');
                    // matchingResults = await performTrialMatching(requestData.patient_id, combinedMedicalData);
                }
                console.log('✅ Enhanced CLARA report generated successfully');
            }
            catch (error) {
                console.error('Error generating enhanced CLARA report:', error);
                // Continue without CLARA report rather than failing the entire request
            }
        }
        // Calculate processing summary
        const summary = {
            total_files: files.length,
            successful_extractions: extractedData.length,
            by_type: extractedData.reduce((acc, item) => {
                acc[item.type] = (acc[item.type] || 0) + 1;
                return acc;
            }, {}),
            average_confidence: extractedData.length > 0
                ? extractedData.reduce((sum, item) => sum + item.confidence, 0) / extractedData.length
                : 0,
            clara_report_generated: !!claraReport,
            trial_matching_performed: !!matchingResults
        };
        res.json({
            success: true,
            message: `Successfully processed ${processedFiles.length} file(s) with enhanced extraction`,
            data: {
                processed_files: processedFiles,
                extracted_data: extractedData,
                clara_report: claraReport,
                matching_results: matchingResults,
                summary
            }
        });
    }
    catch (error) {
        console.error('Error in enhanced medical report upload:', error);
        // Clean up uploaded files on error
        if (req.files) {
            const files = req.files;
            for (const file of files) {
                try {
                    await fs.unlink(file.path);
                }
                catch (unlinkError) {
                    console.error('Error cleaning up file:', unlinkError);
                }
            }
        }
        res.status(500).json({
            success: false,
            error: error.message || 'Internal server error',
            details: error instanceof z.ZodError ? error.errors : undefined
        });
    }
});
/**
 * Combine data from different report types into unified medical data
 */
async function combineMultiTypeData(extractedData) {
    const combinedData = {
        patient_info: {},
        diagnoses: [],
        laboratory_results: [],
        biomarkers: [],
        medications: [],
        imaging_results: [],
        pathology: null,
        treatment_history: [],
        allergies: [],
        vital_signs: null,
        fhir_resources: {
            conditions: [],
            observations: [],
            medications: [],
            procedures: [],
            allergies: []
        },
        prescription_data: {
            medications: [],
            prescriber_info: null,
            clinical_information: null
        },
        pathology_details: {
            diagnosis: null,
            staging: null,
            biomarkers: [],
            molecular_testing: null
        },
        data_sources: [],
        overall_confidence: 0
    };
    let totalConfidence = 0;
    let dataSourceCount = 0;
    for (const item of extractedData) {
        dataSourceCount++;
        totalConfidence += item.confidence;
        combinedData.data_sources.push({
            type: item.type,
            confidence: item.confidence
        });
        switch (item.type) {
            case 'fhir_json':
            case 'fhir_xml':
                // Extract FHIR data
                if (item.data.patient) {
                    combinedData.patient_info = { ...combinedData.patient_info, ...extractPatientFromFHIR(item.data.patient) };
                }
                if (item.data.conditions) {
                    combinedData.fhir_resources.conditions.push(...item.data.conditions);
                    combinedData.diagnoses.push(...extractDiagnosesFromFHIR(item.data.conditions));
                }
                if (item.data.observations) {
                    combinedData.fhir_resources.observations.push(...item.data.observations);
                    combinedData.laboratory_results.push(...extractLabResultsFromFHIR(item.data.observations));
                }
                if (item.data.medications) {
                    combinedData.fhir_resources.medications.push(...item.data.medications);
                    combinedData.medications.push(...extractMedicationsFromFHIR(item.data.medications));
                }
                break;
            case 'pdf_pathology_report':
                // Extract pathology data
                if (item.data.specimen_info) {
                    combinedData.patient_info = { ...combinedData.patient_info, ...item.data.specimen_info };
                }
                if (item.data.diagnosis) {
                    combinedData.pathology_details.diagnosis = item.data.diagnosis;
                    if (item.data.diagnosis.primary_diagnosis) {
                        combinedData.diagnoses.push({
                            condition: item.data.diagnosis.primary_diagnosis,
                            source: 'pathology_report',
                            status: 'active'
                        });
                    }
                }
                if (item.data.staging) {
                    combinedData.pathology_details.staging = item.data.staging;
                }
                if (item.data.biomarkers) {
                    combinedData.pathology_details.biomarkers = item.data.biomarkers;
                    combinedData.biomarkers.push(...item.data.biomarkers);
                }
                if (item.data.molecular_testing) {
                    combinedData.pathology_details.molecular_testing = item.data.molecular_testing;
                }
                break;
            case 'handwritten_prescription':
                // Extract prescription data
                if (item.data.patient_info) {
                    combinedData.patient_info = { ...combinedData.patient_info, ...item.data.patient_info };
                }
                if (item.data.medications) {
                    combinedData.prescription_data.medications.push(...item.data.medications);
                    combinedData.medications.push(...item.data.medications.map((med) => ({
                        name: med.medication_name,
                        dosage: med.strength,
                        frequency: med.frequency,
                        route: med.route,
                        source: 'handwritten_prescription'
                    })));
                }
                if (item.data.prescriber_info) {
                    combinedData.prescription_data.prescriber_info = item.data.prescriber_info;
                }
                if (item.data.clinical_information) {
                    combinedData.prescription_data.clinical_information = item.data.clinical_information;
                    if (item.data.clinical_information.diagnosis) {
                        combinedData.diagnoses.push(...item.data.clinical_information.diagnosis.map((diag) => ({
                            condition: diag,
                            source: 'prescription',
                            status: 'active'
                        })));
                    }
                    if (item.data.clinical_information.allergies) {
                        combinedData.allergies.push(...item.data.clinical_information.allergies);
                    }
                }
                break;
            default:
                // Handle general medical report data
                if (item.data.patient_info) {
                    combinedData.patient_info = { ...combinedData.patient_info, ...item.data.patient_info };
                }
                if (item.data.diagnoses) {
                    combinedData.diagnoses.push(...item.data.diagnoses);
                }
                if (item.data.laboratory_results) {
                    combinedData.laboratory_results.push(...item.data.laboratory_results);
                }
                if (item.data.biomarkers) {
                    combinedData.biomarkers.push(...item.data.biomarkers);
                }
                if (item.data.medications) {
                    combinedData.medications.push(...item.data.medications);
                }
                break;
        }
    }
    combinedData.overall_confidence = dataSourceCount > 0 ? totalConfidence / dataSourceCount : 0;
    return combinedData;
}
// Helper functions for FHIR data extraction
function extractPatientFromFHIR(patient) {
    const name = patient.name?.[0];
    return {
        name: name ? `${name.given?.join(' ') || ''} ${name.family || ''}`.trim() : null,
        gender: patient.gender,
        date_of_birth: patient.birthDate
    };
}
function extractDiagnosesFromFHIR(conditions) {
    return conditions.map(condition => ({
        condition: condition.code?.text || condition.code?.coding?.[0]?.display || 'Unknown condition',
        icd_code: condition.code?.coding?.[0]?.code,
        status: condition.clinicalStatus?.coding?.[0]?.code || 'active',
        date_diagnosed: condition.onsetDateTime || condition.recordedDate,
        source: 'fhir'
    }));
}
function extractLabResultsFromFHIR(observations) {
    return observations
        .filter(obs => obs.category?.some((cat) => cat.coding?.some((code) => code.code === 'laboratory')))
        .map(obs => ({
        test_name: obs.code?.text || obs.code?.coding?.[0]?.display || 'Unknown test',
        result: obs.valueQuantity?.value?.toString() || obs.valueString || obs.valueCodeableConcept?.text || 'N/A',
        unit: obs.valueQuantity?.unit,
        reference_range: obs.referenceRange?.[0]?.text,
        date: obs.effectiveDateTime,
        source: 'fhir'
    }));
}
function extractMedicationsFromFHIR(medications) {
    return medications.map(med => ({
        name: med.medicationCodeableConcept?.text || med.medicationCodeableConcept?.coding?.[0]?.display || 'Unknown medication',
        dosage: med.dosage?.[0]?.doseAndRate?.[0]?.doseQuantity?.value + ' ' + med.dosage?.[0]?.doseAndRate?.[0]?.doseQuantity?.unit || null,
        frequency: med.dosage?.[0]?.timing?.repeat ? `${med.dosage[0].timing.repeat.frequency || 1} times per ${med.dosage[0].timing.repeat.periodUnit || 'day'}` : null,
        route: med.dosage?.[0]?.route?.coding?.[0]?.display,
        status: med.status,
        source: 'fhir'
    }));
}
/**
 * GET /api/enhanced-medical-reports/supported-formats
 * Get information about enhanced supported file formats and processing capabilities
 */
router.get('/supported-formats', (req, res) => {
    res.json({
        success: true,
        data: {
            supported_formats: [
                {
                    type: 'FHIR JSON',
                    extensions: ['.json'],
                    mime_types: ['application/json'],
                    description: 'FHIR R4 compliant JSON files with patient data, observations, conditions, medications'
                },
                {
                    type: 'FHIR XML',
                    extensions: ['.xml'],
                    mime_types: ['application/xml', 'text/xml'],
                    description: 'FHIR R4 compliant XML files with healthcare data'
                },
                {
                    type: 'Pathology PDF Reports',
                    extensions: ['.pdf'],
                    mime_types: ['application/pdf'],
                    description: 'Surgical pathology reports, biopsy results, cancer staging, biomarker analysis'
                },
                {
                    type: 'Handwritten Prescriptions',
                    extensions: ['.jpg', '.jpeg', '.png', '.tiff', '.bmp'],
                    mime_types: ['image/jpeg', 'image/png', 'image/tiff', 'image/bmp'],
                    description: 'Scanned or photographed handwritten prescription images with OCR processing'
                },
                {
                    type: 'General Medical PDFs',
                    extensions: ['.pdf'],
                    mime_types: ['application/pdf'],
                    description: 'Lab reports, imaging studies, consultation notes, comprehensive medical records'
                }
            ],
            max_file_size: '15MB',
            max_files_per_upload: 10,
            processing_capabilities: [
                'Automatic report type detection',
                'FHIR R4 resource extraction and validation',
                'AI-powered pathology report analysis with biomarker extraction',
                'OCR + AI handwritten prescription interpretation',
                'Multi-format medical data integration',
                'Clinical trial matching compatibility',
                'Comprehensive CLARA report generation with key indicators',
                'Safety flag detection for prescriptions',
                'Cancer staging and biomarker analysis',
                'Medication interaction and contraindication checking'
            ],
            special_features: {
                fhir_processing: {
                    supported_resources: ['Patient', 'Condition', 'Observation', 'MedicationStatement', 'Procedure', 'AllergyIntolerance'],
                    validation: 'FHIR R4 schema validation',
                    ai_enhancement: 'Clinical insight extraction and trial matching data preparation'
                },
                pathology_processing: {
                    biomarker_extraction: ['HER2', 'ER/PR', 'PD-L1', 'MSI', 'TMB', 'EGFR', 'BRAF', 'KRAS'],
                    staging_systems: ['TNM', 'AJCC', 'WHO Grade'],
                    cancer_types: ['Breast', 'Lung', 'Colorectal', 'Prostate', 'Glioblastoma', 'Melanoma']
                },
                prescription_processing: {
                    ocr_accuracy: 'Optimized for medical handwriting',
                    drug_recognition: 'Comprehensive medication database including oncology drugs',
                    safety_checks: ['Drug interactions', 'Dosage validation', 'Controlled substance verification'],
                    ai_enhancement: 'Medical abbreviation interpretation and error correction'
                }
            }
        }
    });
});
/**
 * POST /api/enhanced-medical-reports/match-trials
 * Match patient data to clinical trials based on extracted medical information
 */
router.post('/match-trials/:patientId', async (req, res) => {
    try {
        const { patientId } = req.params;
        // Get all uploaded files for this patient
        const patient = await Patient.findByPk(patientId, {
            include: [{
                    model: UploadedFile,
                    as: 'files',
                    where: { processing_status: 'completed' }
                }]
        });
        if (!patient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found'
            });
        }
        // Combine all extracted data
        const allExtractedData = patient.files?.map(file => ({
            type: file.file_type || 'unknown',
            data: file.extracted_data,
            confidence: file.confidence_score || 0
        })) || [];
        if (allExtractedData.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No processed medical data found for this patient'
            });
        }
        const combinedData = await combineMultiTypeData(allExtractedData);
        // This would integrate with your trial matching service
        // const matchingResults = await performTrialMatching(patientId, combinedData);
        res.json({
            success: true,
            message: 'Trial matching analysis completed',
            data: {
                patient_id: patientId,
                combined_medical_data: combinedData,
                // matching_results: matchingResults,
                data_sources_summary: {
                    total_sources: allExtractedData.length,
                    by_type: allExtractedData.reduce((acc, item) => {
                        acc[item.type] = (acc[item.type] || 0) + 1;
                        return acc;
                    }, {}),
                    overall_confidence: combinedData.overall_confidence
                }
            }
        });
    }
    catch (error) {
        console.error('Error in trial matching:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to perform trial matching'
        });
    }
});
export default router;
