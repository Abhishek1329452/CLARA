import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { claraReportGenerator } from '../services/claraReportGenerator.js';
import { improvedClaraReportGenerator } from '../services/improvedClaraReportGenerator.js';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
const router = express.Router();
// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(process.cwd(), 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
        files: 5 // Maximum 5 files
    },
    fileFilter: (req, file, cb) => {
        // Accept PDF, common image formats, and text files
        const allowedTypes = ['.pdf', '.png', '.jpg', '.jpeg', '.tiff', '.bmp', '.txt'];
        const fileExtension = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(fileExtension)) {
            cb(null, true);
        }
        else {
            cb(new Error(`File type ${fileExtension} not supported. Allowed types: ${allowedTypes.join(', ')}`));
        }
    }
});
// POST /api/medical-analysis/generate-clara-report - Generate CLARA report from uploaded files
router.post('/generate-clara-report', optionalAuth, upload.array('medical_files', 5), async (req, res) => {
    const uploadedFiles = req.files;
    const filePaths = [];
    try {
        if (!uploadedFiles || uploadedFiles.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded',
                message: 'Please upload at least one medical document (PDF or image)'
            });
        }
        console.log(`📤 Processing ${uploadedFiles.length} uploaded files...`);
        // Store file paths for processing
        uploadedFiles.forEach(file => {
            filePaths.push(file.path);
            console.log(`📄 Uploaded: ${file.originalname} (${file.size} bytes)`);
        });
        // Extract patient ID if provided
        const patientId = req.body.patient_id || extractUserId(req);
        // Generate CLARA report from files using improved service
        console.log('🔬 Starting enhanced CLARA report generation...');
        const startTime = Date.now();
        let claraReport;
        try {
            // Try improved service first for better extraction
            claraReport = await improvedClaraReportGenerator.generateClaraReportFromFiles(filePaths, patientId);
            console.log('✅ Enhanced CLARA report generated successfully');
        }
        catch (enhancedError) {
            console.warn('Enhanced service failed, falling back to basic service:', enhancedError.message);
            // Fallback to basic service
            claraReport = await claraReportGenerator.generateClaraReportFromFiles(filePaths, patientId);
            console.log('✅ Fallback CLARA report generated');
        }
        const processingTime = Date.now() - startTime;
        console.log(`✅ CLARA report generated in ${processingTime}ms`);
        // Clean up uploaded files
        filePaths.forEach(filePath => {
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                    console.log(`🗑️ Cleaned up: ${filePath}`);
                }
            }
            catch (error) {
                console.error(`Error cleaning up file ${filePath}:`, error);
            }
        });
        // Return comprehensive report
        res.json({
            success: true,
            data: {
                report: claraReport,
                processing_info: {
                    files_processed: uploadedFiles.length,
                    processing_time_ms: processingTime,
                    extraction_confidence: claraReport.report_metadata.extraction_confidence,
                    clinical_confidence: claraReport.report_metadata.confidence_level,
                    trials_found: claraReport.clinical_trial_eligibility.matching_trials.length
                }
            },
            metadata: {
                generated_at: new Date().toISOString(),
                method: 'Combined File OCR + AI Analysis',
                version: '2.0'
            }
        });
    }
    catch (error) {
        console.error('Error generating CLARA report:', error);
        // Clean up files on error
        filePaths.forEach(filePath => {
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            }
            catch (cleanupError) {
                console.error(`Error cleaning up file ${filePath}:`, cleanupError);
            }
        });
        res.status(500).json({
            success: false,
            error: 'Report generation failed',
            message: error.message || 'An error occurred while processing your medical documents',
            details: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});
// POST /api/medical-analysis/extract-entities - Extract medical entities from uploaded files
router.post('/extract-entities', optionalAuth, upload.array('medical_files', 5), async (req, res) => {
    const uploadedFiles = req.files;
    const filePaths = [];
    try {
        if (!uploadedFiles || uploadedFiles.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded',
                message: 'Please upload at least one medical document'
            });
        }
        console.log(`🔍 Extracting entities from ${uploadedFiles.length} files...`);
        // Import services dynamically to avoid circular dependencies
        const { default: OCRService } = await import('../services/ocrService.js');
        const { default: MedicalEntityExtractor } = await import('../services/medicalEntityExtractor.js');
        const extractionResults = [];
        for (const file of uploadedFiles) {
            try {
                console.log(`Processing ${file.originalname}...`);
                // Extract text using OCR
                const ocrResult = await OCRService.processFile(file.path);
                // Extract medical entities
                const entities = await MedicalEntityExtractor.extractEntities(ocrResult.text);
                extractionResults.push({
                    filename: file.originalname,
                    ocr_confidence: ocrResult.confidence,
                    extraction_confidence: entities.extraction_confidence,
                    entities: entities,
                    extracted_text_preview: ocrResult.text.substring(0, 500) + '...'
                });
                filePaths.push(file.path);
            }
            catch (error) {
                console.error(`Error processing ${file.originalname}:`, error);
                extractionResults.push({
                    filename: file.originalname,
                    error: error.message,
                    entities: null
                });
            }
        }
        // Clean up uploaded files
        filePaths.forEach(filePath => {
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            }
            catch (error) {
                console.error(`Error cleaning up file ${filePath}:`, error);
            }
        });
        res.json({
            success: true,
            data: {
                extraction_results: extractionResults,
                summary: {
                    files_processed: uploadedFiles.length,
                    successful_extractions: extractionResults.filter(r => !r.error).length,
                    failed_extractions: extractionResults.filter(r => r.error).length
                }
            }
        });
    }
    catch (error) {
        console.error('Error extracting medical entities:', error);
        // Clean up files on error
        filePaths.forEach(filePath => {
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            }
            catch (cleanupError) {
                console.error(`Error cleaning up file ${filePath}:`, cleanupError);
            }
        });
        res.status(500).json({
            success: false,
            error: 'Entity extraction failed',
            message: error.message || 'An error occurred while extracting medical entities'
        });
    }
});
// GET /api/medical-analysis/trials-by-condition - Get trials by medical condition
router.get('/trials-by-condition', optionalAuth, async (req, res) => {
    try {
        const { condition } = req.query;
        if (!condition) {
            return res.status(400).json({
                success: false,
                error: 'Missing condition parameter',
                message: 'Please provide a medical condition to search for trials'
            });
        }
        console.log(`🔍 Searching trials for condition: ${condition}`);
        // Import services dynamically
        const { ClinicalTrialsService } = await import('../services/clinicalTrialsService.js');
        // Search for trials
        const searchResult = await ClinicalTrialsService.searchTrials({
            query: condition,
            filters: {
                status: 'RECRUITING'
            },
            limit: 10
        });
        res.json({
            success: true,
            data: {
                condition: condition,
                trials: searchResult.trials,
                total_count: searchResult.total_count,
                source: searchResult.source
            }
        });
    }
    catch (error) {
        console.error('Error searching trials by condition:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to search trials',
            message: error.message
        });
    }
});
// GET /api/medical-analysis/sample-report - Get a sample CLARA report structure
router.get('/sample-report', optionalAuth, async (req, res) => {
    try {
        const sampleReport = {
            id: 'CLARA-SAMPLE-123456',
            patient_summary: {
                demographics: { age: 45, gender: 'female', ethnicity: 'Caucasian' },
                primary_diagnosis: 'Breast Cancer',
                cancer_stage: 'Stage II',
                key_biomarkers: [
                    { name: 'HER2', result: 'Positive', clinical_significance: 'Indicates potential for targeted therapy', positive: true },
                    { name: 'ER', result: 'Positive', clinical_significance: 'Hormone receptor positive', positive: true }
                ],
                performance_status: 'ECOG 0',
                ecog_score: 0,
                karnofsky_score: 90
            },
            clinical_assessment: {
                current_condition: 'Early-stage hormone receptor positive, HER2 positive breast cancer',
                disease_progression: 'Stable',
                prognosis_factors: ['Early stage', 'HER2 positive', 'Good performance status'],
                treatment_response: 'Responding well to current therapy',
                metastases_present: false
            },
            // ... (rest of the sample structure)
            report_metadata: {
                generated_date: new Date().toISOString(),
                confidence_level: 85,
                extraction_confidence: 88,
                data_sources: ['Sample medical reports'],
                limitations: ['This is a sample report for demonstration purposes'],
                disclaimer: 'Sample report - not based on real patient data',
                processing_method: 'OCR + AI Analysis'
            }
        };
        res.json({
            success: true,
            data: sampleReport,
            message: 'Sample CLARA report structure'
        });
    }
    catch (error) {
        console.error('Error generating sample report:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate sample report',
            message: error.message
        });
    }
});
export default router;
