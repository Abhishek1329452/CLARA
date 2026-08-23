import express from 'express';
import multer from 'multer';
import path from 'path';
import { promises as fs } from 'fs';
import { medicalReportParser } from '../services/medicalReportParser.js';
import { claraReportGenerator } from '../services/claraReportGenerator.js';
import { UploadedFile, Patient } from '../models/index.js';
import { z } from 'zod';
const router = express.Router();
// Configure multer for file uploads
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
const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
        cb(null, true);
    }
    else {
        cb(new Error('Only PDF files are allowed'), false);
    }
};
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
        files: 5 // Maximum 5 files at once
    }
});
// Request validation schemas
const UploadRequestSchema = z.object({
    patient_id: z.string().uuid().optional(),
    report_type: z.enum(['laboratory', 'pathology', 'imaging', 'oncology', 'genomic', 'comprehensive']).optional(),
    generate_clara_report: z.boolean().default(true)
});
const PatientInfoSchema = z.object({
    name: z.string().min(1),
    age: z.number().min(0).max(150),
    gender: z.enum(['male', 'female', 'other']),
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    medical_conditions: z.array(z.string()).default([]),
    current_medications: z.array(z.string()).default([]),
    allergies: z.array(z.string()).default([])
});
/**
 * POST /api/medical-reports/upload
 * Upload and process medical report PDFs
 */
router.post('/upload', upload.array('files', 5), async (req, res) => {
    try {
        console.log('📤 Received medical report upload request');
        // Validate request body
        const requestData = UploadRequestSchema.parse(req.body);
        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded'
            });
        }
        console.log(`📄 Processing ${files.length} uploaded files`);
        // Process each uploaded file
        const processedFiles = [];
        const extractedData = [];
        for (const file of files) {
            try {
                console.log(`🔍 Processing file: ${file.originalname}`);
                // Parse PDF and extract medical data
                const parseResult = await medicalReportParser.parsePDFReport(file.path);
                // Store file information in database
                const uploadedFile = await UploadedFile.create({
                    patient_id: requestData.patient_id || null,
                    filename: file.originalname,
                    file_path: file.path,
                    file_size: file.size,
                    mime_type: file.mimetype,
                    upload_date: new Date(),
                    processing_status: 'completed',
                    extracted_data: parseResult.structured_data,
                    confidence_score: parseResult.confidence_score,
                    extraction_errors: parseResult.extraction_errors
                });
                processedFiles.push({
                    id: uploadedFile.id,
                    filename: file.originalname,
                    size: file.size,
                    confidence_score: parseResult.confidence_score,
                    extraction_errors: parseResult.extraction_errors
                });
                extractedData.push(parseResult.structured_data);
            }
            catch (error) {
                console.error(`Error processing file ${file.originalname}:`, error);
                // Store failed file with error status
                await UploadedFile.create({
                    patient_id: requestData.patient_id || null,
                    filename: file.originalname,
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
                    error: error.message
                });
            }
        }
        let claraReport = null;
        // Generate CLARA report if requested and we have valid data
        if (requestData.generate_clara_report && extractedData.length > 0) {
            try {
                console.log('🔬 Generating CLARA report...');
                // Combine data from multiple files if necessary
                const combinedData = extractedData.length === 1
                    ? extractedData[0]
                    : await medicalReportParser.processMultipleReports(files.map(f => f.path));
                const medicalData = extractedData.length === 1 ? combinedData : combinedData.combined_data;
                // Generate comprehensive CLARA report
                claraReport = await claraReportGenerator.generateClaraReport(medicalData, requestData.patient_id);
                console.log('✅ CLARA report generated successfully');
            }
            catch (error) {
                console.error('Error generating CLARA report:', error);
                // Continue without CLARA report rather than failing the entire request
            }
        }
        res.json({
            success: true,
            message: `Successfully processed ${processedFiles.length} file(s)`,
            data: {
                processed_files: processedFiles,
                extracted_data: extractedData,
                clara_report: claraReport,
                summary: {
                    total_files: files.length,
                    successful_extractions: extractedData.length,
                    clara_report_generated: !!claraReport
                }
            }
        });
    }
    catch (error) {
        console.error('Error in medical report upload:', error);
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
 * POST /api/medical-reports/generate-clara-report
 * Generate CLARA report from existing medical data
 */
router.post('/generate-clara-report', async (req, res) => {
    try {
        const { medical_data, patient_id } = req.body;
        if (!medical_data) {
            return res.status(400).json({
                success: false,
                error: 'Medical data is required'
            });
        }
        console.log('🔬 Generating CLARA report from provided medical data...');
        const claraReport = await claraReportGenerator.generateClaraReport(medical_data, patient_id);
        res.json({
            success: true,
            data: {
                clara_report: claraReport,
                generated_at: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error generating CLARA report:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to generate CLARA report'
        });
    }
});
/**
 * POST /api/medical-reports/create-patient-and-upload
 * Create a new patient and upload their medical reports
 */
router.post('/create-patient-and-upload', upload.array('files', 5), async (req, res) => {
    try {
        console.log('👤 Creating new patient and processing medical reports');
        // Validate patient information
        const patientInfo = PatientInfoSchema.parse(req.body);
        const uploadData = UploadRequestSchema.parse({
            ...req.body,
            generate_clara_report: true
        });
        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No medical report files uploaded'
            });
        }
        // Create new patient
        const patient = await Patient.create({
            user_id: req.user?.id || null, // If user is authenticated
            name: patientInfo.name,
            age: patientInfo.age,
            gender: patientInfo.gender,
            date_of_birth: patientInfo.date_of_birth,
            medical_conditions: patientInfo.medical_conditions,
            medications: patientInfo.current_medications,
            allergies: patientInfo.allergies,
            created_at: new Date(),
            updated_at: new Date()
        });
        console.log(`✅ Created patient: ${patient.id}`);
        // Process medical reports for the new patient
        const processedFiles = [];
        const extractedData = [];
        for (const file of files) {
            try {
                const parseResult = await medicalReportParser.parsePDFReport(file.path);
                const uploadedFile = await UploadedFile.create({
                    patient_id: patient.id,
                    filename: file.originalname,
                    file_path: file.path,
                    file_size: file.size,
                    mime_type: file.mimetype,
                    upload_date: new Date(),
                    processing_status: 'completed',
                    extracted_data: parseResult.structured_data,
                    confidence_score: parseResult.confidence_score,
                    extraction_errors: parseResult.extraction_errors
                });
                processedFiles.push({
                    id: uploadedFile.id,
                    filename: file.originalname,
                    confidence_score: parseResult.confidence_score
                });
                extractedData.push(parseResult.structured_data);
            }
            catch (error) {
                console.error(`Error processing file ${file.originalname}:`, error);
                processedFiles.push({
                    filename: file.originalname,
                    error: error.message
                });
            }
        }
        // Generate CLARA report
        let claraReport = null;
        if (extractedData.length > 0) {
            try {
                const combinedData = extractedData.length === 1
                    ? extractedData[0]
                    : await medicalReportParser.processMultipleReports(files.map(f => f.path));
                const medicalData = extractedData.length === 1 ? combinedData : combinedData.combined_data;
                claraReport = await claraReportGenerator.generateClaraReport(medicalData, patient.id);
            }
            catch (error) {
                console.error('Error generating CLARA report:', error);
            }
        }
        res.json({
            success: true,
            message: 'Patient created and medical reports processed successfully',
            data: {
                patient: {
                    id: patient.id,
                    name: patient.name,
                    age: patient.age,
                    gender: patient.gender
                },
                processed_files: processedFiles,
                clara_report: claraReport,
                summary: {
                    patient_created: true,
                    files_processed: processedFiles.length,
                    successful_extractions: extractedData.length,
                    clara_report_generated: !!claraReport
                }
            }
        });
    }
    catch (error) {
        console.error('Error creating patient and processing reports:', error);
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
            error: error.message || 'Failed to create patient and process reports',
            details: error instanceof z.ZodError ? error.errors : undefined
        });
    }
});
/**
 * GET /api/medical-reports/patient/:patientId
 * Get all medical reports for a specific patient
 */
router.get('/patient/:patientId', async (req, res) => {
    try {
        const { patientId } = req.params;
        const patient = await Patient.findByPk(patientId, {
            include: [{
                    model: UploadedFile,
                    as: 'files',
                    attributes: ['id', 'filename', 'upload_date', 'processing_status', 'confidence_score']
                }]
        });
        if (!patient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found'
            });
        }
        res.json({
            success: true,
            data: {
                patient: {
                    id: patient.id,
                    name: patient.name,
                    age: patient.age,
                    gender: patient.gender
                },
                medical_reports: patient.files || []
            }
        });
    }
    catch (error) {
        console.error('Error fetching patient medical reports:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch patient medical reports'
        });
    }
});
/**
 * GET /api/medical-reports/file/:fileId
 * Get detailed information about a specific medical report file
 */
router.get('/file/:fileId', async (req, res) => {
    try {
        const { fileId } = req.params;
        const file = await UploadedFile.findByPk(fileId);
        if (!file) {
            return res.status(404).json({
                success: false,
                error: 'File not found'
            });
        }
        res.json({
            success: true,
            data: {
                id: file.id,
                filename: file.filename,
                upload_date: file.upload_date,
                processing_status: file.processing_status,
                confidence_score: file.confidence_score,
                extracted_data: file.extracted_data,
                extraction_errors: file.extraction_errors
            }
        });
    }
    catch (error) {
        console.error('Error fetching file details:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch file details'
        });
    }
});
/**
 * GET /api/medical-reports/supported-formats
 * Get information about supported file formats and processing capabilities
 */
router.get('/supported-formats', (req, res) => {
    res.json({
        success: true,
        data: {
            supported_formats: ['PDF'],
            max_file_size: '10MB',
            max_files_per_upload: 5,
            supported_report_types: [
                'laboratory',
                'pathology',
                'imaging',
                'oncology',
                'genomic',
                'comprehensive'
            ],
            processing_capabilities: [
                'Text extraction from PDF',
                'AI-powered medical data extraction',
                'Biomarker identification',
                'Clinical trial matching',
                'Standardized CLARA report generation'
            ]
        }
    });
});
export default router;
