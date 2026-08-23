import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { improvedClaraReportGenerator } from '../services/improvedClaraReportGenerator.js';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
const router = express.Router();
// Configure multer for file uploads with enhanced settings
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
        fileSize: 20 * 1024 * 1024, // Increased to 20MB limit
        files: 10 // Increased to maximum 10 files
    },
    fileFilter: (req, file, cb) => {
        // Accept PDF, images, and text files
        const allowedTypes = ['.pdf', '.png', '.jpg', '.jpeg', '.tiff', '.tif', '.bmp', '.webp', '.txt'];
        const fileExtension = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(fileExtension)) {
            cb(null, true);
        }
        else {
            cb(new Error(`File type ${fileExtension} not supported. Allowed types: ${allowedTypes.join(', ')}`));
        }
    }
});
// POST /api/improved-medical-analysis/generate-clara-report - Enhanced CLARA report generation
router.post('/generate-clara-report', optionalAuth, upload.array('medical_files', 10), async (req, res) => {
    const uploadedFiles = req.files;
    const filePaths = [];
    try {
        if (!uploadedFiles || uploadedFiles.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded',
                message: 'Please upload at least one medical document (PDF, image, or text file)',
                supported_formats: ['.pdf', '.png', '.jpg', '.jpeg', '.tiff', '.tif', '.bmp', '.webp', '.txt']
            });
        }
        console.log(`📤 Processing ${uploadedFiles.length} uploaded files with enhanced pipeline...`);
        // Store file paths for processing
        uploadedFiles.forEach(file => {
            filePaths.push(file.path);
            console.log(`📄 Uploaded: ${file.originalname} (${file.size} bytes, ${file.mimetype})`);
        });
        // Extract patient ID if provided
        const patientId = req.body.patient_id || extractUserId(req);
        // Generate enhanced CLARA report
        console.log('🚀 Starting enhanced CLARA report generation...');
        const startTime = Date.now();
        const claraReport = await improvedClaraReportGenerator.generateClaraReportFromFiles(filePaths, patientId);
        const processingTime = Date.now() - startTime;
        console.log(`✅ Enhanced CLARA report generated in ${processingTime}ms`);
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
        // Return comprehensive enhanced report
        res.json({
            success: true,
            data: {
                report: claraReport,
                processing_info: {
                    files_processed: uploadedFiles.length,
                    processing_time_ms: processingTime,
                    extraction_confidence: claraReport.report_metadata.extraction_confidence,
                    clinical_confidence: claraReport.report_metadata.confidence_level,
                    trials_found: claraReport.clinical_trial_eligibility.matching_trials.length,
                    processing_method: claraReport.report_metadata.processing_method,
                    ocr_method: claraReport.report_metadata.processing_details.ocr_method,
                    ai_service: claraReport.report_metadata.processing_details.ai_service
                }
            },
            metadata: {
                generated_at: new Date().toISOString(),
                method: 'Enhanced OCR + Robust AI Analysis',
                version: '3.0-Enhanced',
                service_status: {
                    ocr_service: 'Enhanced MultiMethod OCR',
                    ai_service: 'RobustGeminiService with fallbacks',
                    trial_matching: 'Enhanced TrialMatchingService'
                }
            }
        });
    }
    catch (error) {
        console.error('❌ Error generating enhanced CLARA report:', error);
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
        // Provide detailed error response
        res.status(500).json({
            success: false,
            error: 'Enhanced report generation failed',
            message: error.message || 'An error occurred while processing your medical documents',
            details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
            troubleshooting: {
                suggestions: [
                    'Ensure uploaded documents are clear and high-quality',
                    'Try uploading documents one at a time',
                    'Verify documents contain medical text (not just images)',
                    'Contact support if the issue persists'
                ],
                supported_formats: ['.pdf', '.png', '.jpg', '.jpeg', '.tiff', '.tif', '.bmp', '.webp', '.txt'],
                max_file_size: '20MB per file',
                max_files: '10 files per upload'
            }
        });
    }
});
// GET /api/improved-medical-analysis/service-health - Check service health status
router.get('/service-health', optionalAuth, async (req, res) => {
    try {
        console.log('🔍 Performing enhanced service health check...');
        // Initialize services if needed
        await improvedClaraReportGenerator.initialize();
        // Import and check robust service health
        const { default: RobustGeminiService } = await import('../services/robustGeminiService.js');
        const geminiHealth = await RobustGeminiService.healthCheck();
        const healthStatus = {
            overall_status: geminiHealth.healthy ? 'healthy' : 'degraded',
            timestamp: new Date().toISOString(),
            services: {
                ocr_service: {
                    status: 'healthy',
                    description: 'Enhanced MultiMethod OCR with Tesseract and Gemini Vision',
                    features: ['PDF processing', 'Image enhancement', 'Multiple OCR methods', 'Fallback support']
                },
                ai_service: {
                    status: geminiHealth.healthy ? 'healthy' : 'degraded',
                    available_instances: geminiHealth.availableInstances,
                    total_instances: geminiHealth.errors.length + geminiHealth.availableInstances,
                    description: 'RobustGeminiService with multiple API keys and fallbacks',
                    errors: geminiHealth.errors.length > 0 ? geminiHealth.errors : undefined
                },
                trial_matching: {
                    status: 'healthy',
                    description: 'Enhanced clinical trial matching engine',
                    features: ['Biomarker matching', 'Eligibility assessment', 'Confidence scoring']
                }
            },
            capabilities: {
                supported_formats: ['.pdf', '.png', '.jpg', '.jpeg', '.tiff', '.tif', '.bmp', '.webp', '.txt'],
                max_file_size: '20MB',
                max_files: 10,
                processing_methods: ['Hybrid OCR', 'Pure Gemini Vision', 'Pure Tesseract', 'Fallback'],
                ai_features: ['Medical entity extraction', 'Clinical analysis', 'Treatment recommendations', 'Risk assessment']
            },
            performance: {
                typical_processing_time: '30-120 seconds per file',
                confidence_scoring: 'Advanced confidence metrics for all extractions',
                fallback_support: 'Multiple levels of graceful degradation'
            }
        };
        res.json({
            success: true,
            data: healthStatus,
            message: `Service health check completed - Status: ${healthStatus.overall_status}`
        });
    }
    catch (error) {
        console.error('❌ Service health check failed:', error);
        res.status(500).json({
            success: false,
            error: 'Health check failed',
            message: error.message,
            data: {
                overall_status: 'unhealthy',
                timestamp: new Date().toISOString(),
                error_details: process.env.NODE_ENV === 'development' ? error.stack : 'Service initialization failed'
            }
        });
    }
});
// GET /api/improved-medical-analysis/sample-report - Enhanced sample report
router.get('/sample-report', optionalAuth, async (req, res) => {
    try {
        const enhancedSampleReport = {
            id: 'CLARA-ENH-SAMPLE-123456',
            patient_summary: {
                demographics: {
                    age: 52,
                    gender: 'female',
                    ethnicity: 'Caucasian'
                },
                primary_diagnosis: 'Breast Cancer (Invasive Ductal Carcinoma)',
                cancer_stage: 'Stage IIA (T1N1M0)',
                key_biomarkers: [
                    {
                        name: 'HER2',
                        result: 'Negative (IHC 1+)',
                        clinical_significance: 'Not eligible for HER2-targeted therapy',
                        positive: false
                    },
                    {
                        name: 'ER',
                        result: 'Positive (95%)',
                        clinical_significance: 'Hormone receptor positive, eligible for endocrine therapy',
                        positive: true
                    },
                    {
                        name: 'PR',
                        result: 'Positive (80%)',
                        clinical_significance: 'Progesterone receptor positive',
                        positive: true
                    }
                ],
                performance_status: 'ECOG 1',
                ecog_score: 1,
                karnofsky_score: 80
            },
            clinical_assessment: {
                current_condition: 'Early-stage hormone receptor positive, HER2 negative breast cancer with limited nodal involvement',
                disease_progression: 'Stable post-surgery, no evidence of distant metastases',
                prognosis_factors: [
                    'Early stage disease (Stage IIA)',
                    'Hormone receptor positive (ER+/PR+)',
                    'HER2 negative',
                    'Limited lymph node involvement',
                    'Good performance status (ECOG 1)'
                ],
                treatment_response: 'Recently diagnosed, treatment plan in development',
                metastases_present: false
            },
            clinical_trial_eligibility: {
                overall_eligibility: 'high',
                patient_profile_summary: 'Patient with early-stage hormone receptor positive breast cancer, excellent candidate for adjuvant therapy trials',
                matching_trials: [
                    {
                        nct_id: 'NCT04567890',
                        title: 'Phase III Study of Adjuvant Endocrine Therapy in Early Breast Cancer',
                        phase: 'Phase III',
                        eligibility_score: 92,
                        eligibility_status: 'eligible',
                        key_requirements: [
                            'Hormone receptor positive breast cancer',
                            'Stage I-III disease',
                            'Post-menopausal women or pre-menopausal with ovarian suppression',
                            'ECOG performance status 0-2'
                        ],
                        potential_benefits: [
                            'Access to latest endocrine therapy protocols',
                            'Close monitoring and care',
                            'Potential improved disease-free survival'
                        ],
                        match_reasoning: 'Patient meets all major inclusion criteria with high biomarker compatibility',
                        unmet_criteria: []
                    },
                    {
                        nct_id: 'NCT04123456',
                        title: 'Biomarker-Driven Treatment Selection in Early Breast Cancer',
                        phase: 'Phase II',
                        eligibility_score: 85,
                        eligibility_status: 'eligible',
                        key_requirements: [
                            'Early-stage breast cancer (Stage I-II)',
                            'Hormone receptor positive',
                            'Willing to undergo genomic testing'
                        ],
                        potential_benefits: [
                            'Personalized treatment based on genomic profile',
                            'Access to cutting-edge precision medicine',
                            'Comprehensive biomarker analysis'
                        ],
                        match_reasoning: 'Strong match for biomarker-driven precision medicine approach',
                        unmet_criteria: []
                    }
                ],
                eligibility_barriers: [],
                recommendations: [
                    'Discuss clinical trial options with oncology team',
                    'Consider genomic testing for precision medicine trials',
                    'Evaluate patient preferences for treatment location and approach'
                ],
                missing_data_for_matching: []
            },
            report_metadata: {
                generated_date: new Date().toISOString(),
                confidence_level: 92,
                extraction_confidence: 95,
                data_sources: ['Enhanced sample medical reports with realistic clinical data'],
                limitations: ['This is an enhanced sample report for demonstration purposes'],
                disclaimer: 'Enhanced sample report - demonstrates improved processing capabilities with realistic clinical scenarios',
                processing_method: 'Enhanced OCR + AI Analysis',
                processing_details: {
                    ocr_method: 'Enhanced MultiMethod OCR',
                    ai_service: 'RobustGeminiService with advanced prompting',
                    processing_time_ms: 45000,
                    files_processed: 3
                }
            }
        };
        res.json({
            success: true,
            data: enhancedSampleReport,
            message: 'Enhanced sample CLARA report structure with realistic clinical data',
            metadata: {
                sample_type: 'Enhanced demonstration report',
                version: '3.0-Enhanced',
                features_demonstrated: [
                    'Enhanced OCR processing with multiple methods',
                    'Robust AI analysis with fallback support',
                    'Detailed clinical trial matching',
                    'Comprehensive biomarker analysis',
                    'Advanced confidence scoring',
                    'Detailed processing metadata'
                ]
            }
        });
    }
    catch (error) {
        console.error('❌ Error generating enhanced sample report:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate enhanced sample report',
            message: error.message
        });
    }
});
// POST /api/improved-medical-analysis/extract-entities - Enhanced entity extraction only
router.post('/extract-entities', optionalAuth, upload.array('medical_files', 10), async (req, res) => {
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
        console.log(`🔍 Extracting entities from ${uploadedFiles.length} files using enhanced pipeline...`);
        const extractionResults = [];
        for (const file of uploadedFiles) {
            try {
                console.log(`Processing ${file.originalname}...`);
                // Use enhanced OCR service
                const { default: EnhancedOCRServiceV2 } = await import('../services/enhancedOCRServiceV2.js');
                const ocrResult = await EnhancedOCRServiceV2.processFile(file.path, 'hybrid');
                // Use robust Gemini service for entity extraction
                const { default: RobustGeminiService } = await import('../services/robustGeminiService.js');
                const entities = await RobustGeminiService.extractMedicalEntitiesFromText(ocrResult.text);
                extractionResults.push({
                    filename: file.originalname,
                    file_size: file.size,
                    ocr_confidence: ocrResult.confidence,
                    ocr_method: ocrResult.processing_method,
                    extraction_confidence: entities.extraction_confidence || 0,
                    entities: entities,
                    extracted_text_preview: ocrResult.text.substring(0, 500) + (ocrResult.text.length > 500 ? '...' : ''),
                    processing_details: {
                        character_count: ocrResult.character_count,
                        word_count: ocrResult.word_count,
                        detected_sections: ocrResult.detected_sections,
                        medical_indicators: ocrResult.medical_indicators
                    }
                });
                filePaths.push(file.path);
            }
            catch (error) {
                console.error(`❌ Error processing ${file.originalname}:`, error);
                extractionResults.push({
                    filename: file.originalname,
                    file_size: file.size,
                    error: error.message,
                    entities: null,
                    ocr_confidence: 0,
                    extraction_confidence: 0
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
        const successfulExtractions = extractionResults.filter(r => !r.error);
        const avgConfidence = successfulExtractions.length > 0
            ? Math.round(successfulExtractions.reduce((sum, r) => sum + (r.extraction_confidence || 0), 0) / successfulExtractions.length)
            : 0;
        res.json({
            success: true,
            data: {
                extraction_results: extractionResults,
                summary: {
                    files_processed: uploadedFiles.length,
                    successful_extractions: successfulExtractions.length,
                    failed_extractions: extractionResults.filter(r => r.error).length,
                    average_confidence: avgConfidence,
                    total_entities_extracted: successfulExtractions.reduce((sum, r) => {
                        if (!r.entities)
                            return sum;
                        return sum +
                            (r.entities.biomarkers?.length || 0) +
                            (r.entities.lab_results?.length || 0) +
                            (r.entities.medications?.length || 0);
                    }, 0)
                }
            },
            metadata: {
                processing_method: 'Enhanced OCR + Robust AI Entity Extraction',
                version: '3.0-Enhanced',
                timestamp: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('❌ Error in enhanced entity extraction:', error);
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
            error: 'Enhanced entity extraction failed',
            message: error.message || 'An error occurred while extracting medical entities'
        });
    }
});
export default router;
