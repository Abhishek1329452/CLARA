import express from 'express';
import multer from 'multer';
import path from 'path';
import { promises as fs } from 'fs';
import { z } from 'zod';
import PipelineOrchestrator from '../services/pipelineOrchestrator.js';
import ReportFormatter from '../services/reportFormatter.js';
import { UploadedFile } from '../models/index.js';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
const router = express.Router();
// Enhanced multer configuration for multiple file types
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const uploadDir = path.join(process.cwd(), 'uploads', 'pipeline-reports');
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
    const allowedTypes = [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/tiff',
        'image/bmp',
        'image/webp'
    ];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    }
    else {
        cb(new Error(`Unsupported file type: ${file.mimetype}. Supported types: PDF, PNG, JPG, TIFF, BMP, WebP`), false);
    }
};
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 25 * 1024 * 1024, // 25MB limit per file
        files: 10 // Maximum 10 files at once
    }
});
// Request validation schemas
const PipelineUploadRequestSchema = z.object({
    patient_id: z.string().uuid().optional(),
    patient_name: z.string().optional(),
    max_trials: z.coerce.number().min(1).max(50).default(20),
    similarity_threshold: z.coerce.number().min(0.1).max(1.0).default(0.6),
    include_low_confidence_matches: z.boolean().default(false),
    process_all_trial_types: z.boolean().default(true),
    report_format: z.enum(['json', 'formatted', 'both']).default('both'),
    fhir_data: z.string().optional()
});
/**
 * POST /api/pipeline-reports/process-complete
 * Complete pipeline processing with all three pipelines: Trial Parsing, EMR Normalization, and Advanced Matching
 */
router.post('/process-complete', optionalAuth, upload.array('medical_files', 10), async (req, res) => {
    const startTime = Date.now();
    try {
        console.log('🚀 Starting Complete Pipeline Processing');
        console.log('=======================================');
        // Validate request
        const requestData = PipelineUploadRequestSchema.parse(req.body);
        const files = req.files;
        const userId = extractUserId(req);
        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded',
                message: 'Please upload at least one medical document (PDF or image)'
            });
        }
        console.log(`📄 Processing ${files.length} file(s) with complete pipeline`);
        // Convert files to the format expected by PipelineOrchestrator
        const fileBuffers = await Promise.all(files.map(async (file) => {
            const buffer = await fs.readFile(file.path);
            return {
                fileName: file.originalname,
                buffer,
                mimeType: file.mimetype
            };
        }));
        // Parse FHIR data if provided
        let fhirData = null;
        if (requestData.fhir_data) {
            try {
                fhirData = JSON.parse(requestData.fhir_data);
            }
            catch (error) {
                console.warn('Invalid FHIR data provided, proceeding without it');
            }
        }
        // Initialize pipeline orchestrator
        const orchestrator = new PipelineOrchestrator();
        // Process patient and match with complete pipeline
        const pipelineResults = await orchestrator.processPatientAndMatch(fileBuffers, fhirData, {
            max_trials: requestData.max_trials,
            similarity_threshold: requestData.similarity_threshold,
            include_low_confidence_matches: requestData.include_low_confidence_matches,
            process_all_trial_types: requestData.process_all_trial_types
        });
        if (!pipelineResults.success) {
            return res.status(422).json({
                success: false,
                error: 'Pipeline processing failed',
                message: 'The complete pipeline processing encountered errors',
                details: {
                    errors: pipelineResults.processing_metadata.errors_encountered,
                    stages_completed: pipelineResults.processing_metadata.stages_completed,
                    processing_time: pipelineResults.processing_metadata.total_processing_time_ms
                }
            });
        }
        // Generate formatted report if requested
        let formattedReport = null;
        if (requestData.report_format === 'formatted' || requestData.report_format === 'both') {
            console.log('📝 Generating formatted report...');
            const formatter = new ReportFormatter();
            formattedReport = formatter.formatPipelineResults(pipelineResults);
        }
        // Store files in database
        const uploadedFiles = [];
        for (const file of files) {
            try {
                const uploadedFile = await UploadedFile.create({
                    patient_id: requestData.patient_id || null,
                    filename: file.originalname,
                    file_path: file.path,
                    file_size: file.size,
                    mime_type: file.mimetype,
                    upload_date: new Date(),
                    processing_status: 'completed',
                    extracted_data: {
                        pipeline_version: pipelineResults.processing_metadata.pipeline_version,
                        patient_profile: pipelineResults.patient_profile,
                        matching_results_summary: {
                            total_matches: pipelineResults.matching_results.matching_trials.length,
                            highly_eligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'highly_eligible').length,
                            eligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'eligible').length
                        }
                    },
                    confidence_score: pipelineResults.patient_profile.confidence_score,
                    extraction_errors: pipelineResults.processing_metadata.errors_encountered
                });
                uploadedFiles.push({
                    id: uploadedFile.id,
                    filename: file.originalname,
                    size: file.size,
                    confidence: pipelineResults.patient_profile.confidence_score,
                    processing_status: 'completed'
                });
            }
            catch (error) {
                console.error(`Error storing file ${file.originalname}:`, error);
                uploadedFiles.push({
                    filename: file.originalname,
                    size: file.size,
                    error: 'Failed to store in database'
                });
            }
        }
        const totalProcessingTime = ((Date.now() - startTime) / 1000).toFixed(1);
        // Prepare response based on requested format
        let responseData = {};
        if (requestData.report_format === 'json' || requestData.report_format === 'both') {
            responseData.pipeline_results = pipelineResults;
        }
        if (requestData.report_format === 'formatted' || requestData.report_format === 'both') {
            responseData.formatted_report = formattedReport;
        }
        console.log(`✅ Complete pipeline processing finished in ${totalProcessingTime}s`);
        res.json({
            success: true,
            message: `Successfully processed ${files.length} file(s) through complete CLARA pipeline`,
            data: {
                ...responseData,
                processing_summary: {
                    files_processed: files.length,
                    pipeline_stages_completed: pipelineResults.processing_metadata.stages_completed,
                    total_processing_time: `${totalProcessingTime}s`,
                    patient_confidence_score: pipelineResults.patient_profile.confidence_score,
                    trials_analyzed: pipelineResults.processed_trials,
                    matching_trials_found: pipelineResults.matching_results.matching_trials.length,
                    high_priority_matches: pipelineResults.matching_results.matching_trials.filter(m => m.recommendation_priority === 'high').length,
                    pipeline_version: pipelineResults.processing_metadata.pipeline_version
                },
                uploaded_files: uploadedFiles,
                patient_summary: {
                    patient_id: pipelineResults.patient_profile.patient_id,
                    age: pipelineResults.patient_profile.demographics.age,
                    gender: pipelineResults.patient_profile.demographics.gender,
                    primary_diagnosis: pipelineResults.patient_profile.primary_diagnosis,
                    biomarkers_found: pipelineResults.patient_profile.biomarker_profile?.markers.length || 0,
                    lab_values_found: pipelineResults.patient_profile.laboratory_profile?.normalized_values.length || 0,
                    medications_found: pipelineResults.patient_profile.current_medications?.length || 0
                }
            }
        });
    }
    catch (error) {
        console.error('Complete pipeline processing error:', error);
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
        const errorMessage = error instanceof z.ZodError
            ? 'Invalid request parameters'
            : error.message || 'Internal processing error';
        res.status(500).json({
            success: false,
            error: 'Pipeline processing failed',
            message: errorMessage,
            details: error instanceof z.ZodError ? error.errors : undefined,
            processing_time: `${((Date.now() - startTime) / 1000).toFixed(1)}s`
        });
    }
});
/**
 * POST /api/pipeline-reports/test-components
 * Test individual pipeline components
 */
router.post('/test-components', optionalAuth, async (req, res) => {
    try {
        console.log('🧪 Testing Pipeline Components');
        const orchestrator = new PipelineOrchestrator();
        await orchestrator.testPipelineComponents();
        res.json({
            success: true,
            message: 'All pipeline components tested successfully',
            data: {
                components_tested: [
                    'Trial Parsing Pipeline',
                    'EMR Normalization Pipeline',
                    'Advanced Matching Algorithm'
                ],
                test_results: 'All components operational',
                timestamp: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Component testing error:', error);
        res.status(500).json({
            success: false,
            error: 'Component testing failed',
            message: error.message,
            details: 'One or more pipeline components failed testing'
        });
    }
});
/**
 * POST /api/pipeline-reports/analyze-text-complete
 * Analyze provided text using complete pipeline without file upload
 */
router.post('/analyze-text-complete', optionalAuth, async (req, res) => {
    const startTime = Date.now();
    try {
        const { medical_text, fhir_data, max_trials = 20, similarity_threshold = 0.6, report_format = 'both' } = req.body;
        if (!medical_text || medical_text.trim().length < 100) {
            return res.status(400).json({
                success: false,
                error: 'Insufficient text',
                message: 'Please provide at least 100 characters of medical text'
            });
        }
        console.log('🧠 Analyzing provided text with complete pipeline...');
        // Create a mock file for text input
        const textAsFile = {
            fileName: 'direct_text_input.txt',
            buffer: Buffer.from(medical_text, 'utf-8'),
            mimeType: 'text/plain'
        };
        // Parse FHIR data if provided
        let parsedFhirData = null;
        if (fhir_data) {
            try {
                parsedFhirData = typeof fhir_data === 'string' ? JSON.parse(fhir_data) : fhir_data;
            }
            catch (error) {
                console.warn('Invalid FHIR data provided, proceeding without it');
            }
        }
        // Process through complete pipeline
        const orchestrator = new PipelineOrchestrator();
        const pipelineResults = await orchestrator.processPatientAndMatch([textAsFile], parsedFhirData, {
            max_trials,
            similarity_threshold,
            include_low_confidence_matches: false,
            process_all_trial_types: true
        });
        // Generate formatted report if requested
        let formattedReport = null;
        if (report_format === 'formatted' || report_format === 'both') {
            const formatter = new ReportFormatter();
            formattedReport = formatter.formatPipelineResults(pipelineResults);
        }
        const totalProcessingTime = ((Date.now() - startTime) / 1000).toFixed(1);
        // Prepare response
        let responseData = {};
        if (report_format === 'json' || report_format === 'both') {
            responseData.pipeline_results = pipelineResults;
        }
        if (report_format === 'formatted' || report_format === 'both') {
            responseData.formatted_report = formattedReport;
        }
        res.json({
            success: true,
            message: 'Text analysis completed successfully with complete pipeline',
            data: {
                ...responseData,
                analysis_summary: {
                    text_length: medical_text.length,
                    processing_time: `${totalProcessingTime}s`,
                    pipeline_stages_completed: pipelineResults.processing_metadata.stages_completed,
                    patient_confidence: pipelineResults.patient_profile.confidence_score,
                    trials_analyzed: pipelineResults.processed_trials,
                    matching_trials: pipelineResults.matching_results.matching_trials.length,
                    top_match_score: pipelineResults.matching_results.matching_trials[0]?.final_match_score || 0,
                    pipeline_version: pipelineResults.processing_metadata.pipeline_version
                }
            }
        });
    }
    catch (error) {
        console.error('Text analysis error:', error);
        res.status(500).json({
            success: false,
            error: 'Analysis failed',
            message: error.message || 'Failed to analyze provided text with complete pipeline',
            processing_time: `${((Date.now() - startTime) / 1000).toFixed(1)}s`
        });
    }
});
/**
 * GET /api/pipeline-reports/pipeline-status
 * Get status and capabilities of the complete pipeline system
 */
router.get('/pipeline-status', (req, res) => {
    res.json({
        success: true,
        data: {
            pipeline_version: '2.0.0',
            status: 'operational',
            components: {
                trial_parsing_pipeline: {
                    status: 'active',
                    description: 'Extracts trial eligibility criteria into structured JSON with embeddings',
                    capabilities: [
                        'Age range extraction and normalization',
                        'Biomarker requirement identification',
                        'Laboratory value criteria parsing',
                        'Performance status requirements',
                        'Vector embedding generation for similarity matching'
                    ]
                },
                emr_normalization_pipeline: {
                    status: 'active',
                    description: 'Processes FHIR data and clinical notes into normalized patient profiles',
                    capabilities: [
                        'FHIR data processing and standardization',
                        'OCR text integration with clinical records',
                        'Laboratory value normalization and ratio computation',
                        'Biomarker profile standardization',
                        'Patient vector embedding generation'
                    ]
                },
                advanced_matching_algorithm: {
                    status: 'active',
                    description: 'Compares trials and patients with explainability and confidence scores',
                    capabilities: [
                        'Vector similarity computation using cosine similarity',
                        'Rule-based criteria matching with confidence scoring',
                        'Exclusion detection and penalty application',
                        'Detailed explainability with evidence spans',
                        'Risk assessment and recommendation prioritization'
                    ]
                },
                report_formatter: {
                    status: 'active',
                    description: 'Converts JSON outputs to readable report format',
                    capabilities: [
                        'Executive summary generation',
                        'Detailed patient overview formatting',
                        'Trial recommendation prioritization',
                        'Risk assessment presentation',
                        'Technical details and metadata inclusion'
                    ]
                }
            },
            supported_inputs: [
                'PDF medical documents',
                'Medical images (PNG, JPG, TIFF, BMP, WebP)',
                'Direct text input',
                'FHIR data (optional for enhanced normalization)'
            ],
            output_formats: [
                'JSON (complete pipeline results)',
                'Formatted report (human-readable)',
                'Both formats combined'
            ],
            processing_stages: [
                '1. OCR and Medical Entity Extraction',
                '2. Patient Profile Normalization',
                '3. Trial Data Preparation with Structured Criteria',
                '4. Advanced Trial Matching with Explainability',
                '5. Results Optimization and Report Generation'
            ],
            database_integration: {
                trials_available: '240+ comprehensive clinical trials',
                categories: ['Oncology (120+ trials)', 'Neurology (120+ trials)'],
                local_processing: true,
                external_dependencies: 'Gemini API for enhanced OCR (optional)'
            },
            quality_assurance: {
                confidence_scoring: 'All components provide confidence percentages',
                error_handling: 'Comprehensive error tracking and recovery',
                data_validation: 'Multi-stage validation with quality assessment',
                fallback_mechanisms: 'Graceful degradation for missing data'
            }
        }
    });
});
export default router;
