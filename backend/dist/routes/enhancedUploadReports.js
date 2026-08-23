import express from 'express';
import multer from 'multer';
import path from 'path';
import { promises as fs } from 'fs';
import { z } from 'zod';
import MedicalEntityExtractor from '../services/medicalEntityExtractor.js';
import ComprehensiveTrialMatcher from '../services/comprehensiveTrialMatcher.js';
import PipelineOrchestrator from '../services/pipelineOrchestrator.js';
import ReportFormatter from '../services/reportFormatter.js';
import { supabaseAdmin } from '../services/supabaseAdmin.js';
import { UploadedFile } from '../models/index.js';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
const router = express.Router();
// Enhanced multer configuration for multiple file types
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const uploadDir = path.join(process.cwd(), 'uploads', 'enhanced-reports');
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
        'image/webp',
        'text/plain'
    ];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    }
    else {
        cb(new Error(`Unsupported file type: ${file.mimetype}. Supported types: PDF, PNG, JPG, TIFF, BMP, WebP, TXT`), false);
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
const EnhancedUploadRequestSchema = z.object({
    patient_id: z.string().uuid().optional(),
    patient_name: z.string().optional(),
    processing_method: z.enum(['tesseract', 'gemini', 'hybrid']).default('hybrid'),
    max_trials: z.coerce.number().min(1).max(20).default(10),
    include_risk_assessment: z.boolean().default(true),
    generate_comprehensive_report: z.boolean().default(true),
    report_format: z.enum(['detailed', 'summary', 'clinical']).default('detailed'),
    fhir_data: z.string().optional()
});
/**
 * POST /api/enhanced-reports/upload-and-analyze
 * Upload medical files and generate comprehensive CLARA report with clinical trial matching
 */
router.post('/upload-and-analyze', optionalAuth, upload.array('medical_files', 10), async (req, res) => {
    const startTime = Date.now();
    try {
        console.log('🚀 Enhanced medical report processing started');
        // Validate request
        const requestData = EnhancedUploadRequestSchema.parse(req.body);
        const files = req.files;
        const userId = extractUserId(req);
        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded',
                message: 'Please upload at least one medical document (PDF or image)'
            });
        }
        console.log(`📄 Processing ${files.length} file(s) with ${requestData.processing_method} method`);
        // Convert files to the format expected by PipelineOrchestrator
        console.log('🔄 Converting files for pipeline processing...');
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
        // Use complete pipeline system
        console.log('🚀 Processing through complete CLARA pipeline...');
        const orchestrator = new PipelineOrchestrator();
        const pipelineResults = await orchestrator.processPatientAndMatch(fileBuffers, fhirData, {
            max_trials: requestData.max_trials,
            similarity_threshold: 0.6,
            include_low_confidence_matches: false,
            process_all_trial_types: true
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
        // Generate formatted report
        console.log('📝 Generating formatted CLARA report...');
        const formatter = new ReportFormatter();
        const formattedReport = formatter.formatPipelineResults(pipelineResults);
        // Convert pipeline results to legacy format for compatibility
        const comprehensiveReport = {
            report_id: formattedReport.report_id,
            patient_summary: {
                primary_diagnosis: pipelineResults.patient_profile.primary_diagnosis || 'Not specified',
                age: pipelineResults.patient_profile.demographics.age,
                gender: pipelineResults.patient_profile.demographics.gender,
                key_biomarkers: pipelineResults.patient_profile.biomarker_profile?.markers || [],
                critical_lab_values: pipelineResults.patient_profile.laboratory_profile?.normalized_values || []
            },
            trial_matching_results: {
                total_trials_analyzed: pipelineResults.matching_results.total_trials_evaluated,
                matching_trials: pipelineResults.matching_results.matching_trials.map(match => ({
                    trial: {
                        nct_id: match.nct_id,
                        title: match.trial_title,
                        phase: 'Phase I/II' // Default since not always available
                    },
                    match_score: match.final_match_score,
                    confidence_percentage: match.confidence_percentage,
                    eligibility_status: match.eligibility_status,
                    detailed_criteria_analysis: {
                        met_criteria: match.explanation.matched_criteria.filter(c => c.match_status === 'fully_met'),
                        unmet_criteria: match.explanation.matched_criteria.filter(c => c.match_status === 'not_met'),
                        partial_criteria: match.explanation.matched_criteria.filter(c => c.match_status === 'partially_met')
                    },
                    potential_benefits: [`High match score: ${match.final_match_score}%`, `Priority: ${match.recommendation_priority}`],
                    risk_factors: {
                        overall_risk_level: match.risk_assessment.overall_risk_level,
                        specific_risks: match.risk_assessment.specific_risks
                    }
                })),
                overall_eligibility_assessment: pipelineResults.matching_results.matching_trials.length > 0 ?
                    'Eligible for clinical trials' : 'Limited eligibility identified',
                eligibility_summary: {
                    highly_eligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'highly_eligible').length,
                    eligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'eligible').length,
                    potentially_eligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'potentially_eligible').length,
                    ineligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'ineligible').length,
                    insufficient_data: 0
                },
                category_breakdown: {
                    oncology_trials: pipelineResults.matching_results.matching_trials.length, // Simplified
                    neurology_trials: 0,
                    other_trials: 0
                }
            },
            risk_assessment: {
                overall_clinical_risk: pipelineResults.matching_results.matching_trials.length > 0 ?
                    pipelineResults.matching_results.matching_trials[0].risk_assessment.overall_risk_level : 'unknown',
                specific_risk_factors: pipelineResults.matching_results.matching_trials.flatMap(m => m.risk_assessment.specific_risks).slice(0, 5),
                urgent_concerns: []
            },
            recommendations: {
                immediate_actions: [`Consult with oncology specialist`, `Review ${pipelineResults.matching_results.matching_trials.length} matching trials`],
                specialist_consultations: ['Medical Oncology', 'Clinical Trial Coordinator'],
                additional_testing: pipelineResults.matching_results.matching_trials.length > 0 ?
                    pipelineResults.matching_results.matching_trials[0].explanation.eligibility_gaps.map(gap => gap.recommendation).slice(0, 3) : []
            },
            data_quality_assessment: {
                extraction_confidence: pipelineResults.patient_profile.confidence_score,
                ocr_quality: 'excellent',
                data_completeness_score: pipelineResults.patient_profile.confidence_score,
                missing_critical_data: pipelineResults.matching_results.matching_trials.length > 0 ?
                    pipelineResults.matching_results.matching_trials[0].explanation.eligibility_gaps.map(gap => gap.missing_criterion).slice(0, 3) : []
            },
            report_metadata: {
                files_processed: files.length,
                processing_method: 'complete_pipeline',
                total_processing_time: `${pipelineResults.processing_metadata.total_processing_time_ms}ms`,
                generated_date: new Date().toISOString()
            },
            formatted_report: formattedReport
        };
        // Step 4: Store processing results in database
        console.log('💾 Step 4: Storing results...');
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
        const processingTime = ((Date.now() - startTime) / 1000).toFixed(1);
        // Prepare response based on requested format
        let responseData;
        if (requestData.report_format === 'summary') {
            responseData = {
                report_summary: {
                    report_id: comprehensiveReport.report_id,
                    total_trials_found: comprehensiveReport.trial_matching_results.matching_trials.length,
                    top_match_score: comprehensiveReport.trial_matching_results.matching_trials[0]?.match_score || 0,
                    overall_eligibility: comprehensiveReport.trial_matching_results.overall_eligibility_assessment,
                    primary_diagnosis: comprehensiveReport.patient_summary.primary_diagnosis,
                    key_biomarkers_count: comprehensiveReport.patient_summary.key_biomarkers.length,
                    risk_level: comprehensiveReport.risk_assessment.overall_clinical_risk,
                    data_quality: comprehensiveReport.data_quality_assessment.ocr_quality
                },
                top_matching_trials: comprehensiveReport.trial_matching_results.matching_trials.slice(0, 3).map(trial => ({
                    nct_id: trial.trial.nct_id,
                    title: trial.trial.title,
                    match_score: trial.match_score,
                    confidence_percentage: trial.confidence_percentage,
                    eligibility_status: trial.eligibility_status,
                    phase: trial.trial.phase
                })),
                formatted_report: formattedReport
            };
        }
        else {
            responseData = {
                comprehensive_report: comprehensiveReport,
                detailed_matching_results: comprehensiveReport.trial_matching_results.matching_trials,
                formatted_report: formattedReport,
                pipeline_results: pipelineResults
            };
        }
        console.log(`✅ Enhanced processing completed in ${processingTime}s`);
        res.json({
            success: true,
            message: `Successfully processed ${files.length} file(s) and generated comprehensive CLARA report`,
            data: {
                ...responseData,
                processing_summary: {
                    files_processed: files.length,
                    pipeline_stages_completed: pipelineResults.processing_metadata.stages_completed,
                    total_processing_time: `${processingTime}s`,
                    patient_confidence_score: pipelineResults.patient_profile.confidence_score,
                    trials_analyzed: pipelineResults.processed_trials,
                    matching_trials_found: pipelineResults.matching_results.matching_trials.length,
                    high_priority_matches: pipelineResults.matching_results.matching_trials.filter(m => m.recommendation_priority === 'high').length,
                    pipeline_version: pipelineResults.processing_metadata.pipeline_version,
                    method_used: 'complete_pipeline'
                },
                uploaded_files: uploadedFiles,
                patient_summary: {
                    patient_id: pipelineResults.patient_profile.patient_id,
                    age: pipelineResults.patient_profile.demographics.age,
                    gender: pipelineResults.patient_profile.demographics.gender,
                    primary_diagnosis: pipelineResults.patient_profile.primary_diagnosis,
                    biomarkers_found: pipelineResults.patient_profile.biomarker_profile?.markers.length || 0,
                    lab_values_found: pipelineResults.patient_profile.laboratory_profile?.normalized_values.length || 0,
                    medications_found: pipelineResults.patient_profile.current_medications?.length || 0,
                    extraction_confidence: pipelineResults.patient_profile.confidence_score
                }
            }
        });
    }
    catch (error) {
        console.error('Enhanced upload processing error:', error);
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
            error: 'Processing failed',
            message: errorMessage,
            details: error instanceof z.ZodError ? error.errors : undefined,
            processing_time: `${((Date.now() - startTime) / 1000).toFixed(1)}s`
        });
    }
});
/**
 * POST /api/enhanced-reports/analyze-text
 * Analyze provided text directly without file upload
 */
router.post('/analyze-text', optionalAuth, async (req, res) => {
    try {
        const { medical_text, max_trials = 10, patient_info } = req.body;
        if (!medical_text || medical_text.trim().length < 100) {
            return res.status(400).json({
                success: false,
                error: 'Insufficient text',
                message: 'Please provide at least 100 characters of medical text'
            });
        }
        console.log('🧠 Analyzing provided medical text...');
        // Extract medical entities from text
        const extractedEntities = await MedicalEntityExtractor.extractEntities(medical_text);
        // Create mock OCR result for text input
        const mockOCRResult = {
            text: medical_text,
            confidence: 95,
            processing_method: 'direct_text',
            extraction_quality: 'excellent',
            character_count: medical_text.length,
            word_count: medical_text.split(/\s+/).length,
            detected_sections: [],
            medical_indicators: []
        };
        // Generate comprehensive report
        const trialMatcher = new ComprehensiveTrialMatcher();
        const comprehensiveReport = await trialMatcher.generateComprehensiveReport([mockOCRResult], extractedEntities, max_trials);
        res.json({
            success: true,
            message: 'Text analysis completed successfully',
            data: {
                comprehensive_report: comprehensiveReport,
                extracted_entities: extractedEntities,
                analysis_summary: {
                    text_length: medical_text.length,
                    biomarkers_found: extractedEntities.biomarkers.length,
                    lab_results_found: extractedEntities.lab_results.length,
                    trials_analyzed: comprehensiveReport.trial_matching_results.total_trials_analyzed,
                    top_match_score: comprehensiveReport.trial_matching_results.matching_trials[0]?.match_score || 0
                }
            }
        });
    }
    catch (error) {
        console.error('Text analysis error:', error);
        res.status(500).json({
            success: false,
            error: 'Analysis failed',
            message: error.message || 'Failed to analyze provided text'
        });
    }
});
/**
 * GET /api/enhanced-reports/report/:reportId
 * Get detailed report by ID
 */
router.get('/report/:reportId', optionalAuth, async (req, res) => {
    try {
        const { reportId } = req.params;
        // For now, return a message since we're not storing reports yet
        // In production, you'd retrieve from database
        res.json({
            success: false,
            error: 'Report storage not implemented',
            message: 'Report retrieval will be implemented in the next version'
        });
    }
    catch (error) {
        console.error('Report retrieval error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve report',
            message: error.message
        });
    }
});
/**
 * GET /api/enhanced-reports/trial-details/:nctId
 * Get detailed trial information with patient-specific analysis
 */
router.get('/trial-details/:nctId', optionalAuth, async (req, res) => {
    try {
        const { nctId } = req.params;
        if (!nctId || !nctId.match(/^NCT\d{8}$/)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid NCT ID',
                message: 'NCT ID must be in format NCTxxxxxxxx'
            });
        }
        // Get trial from our comprehensive database
        const { data: trial, error } = await supabaseAdmin
            .from('clinical_trials')
            .select('*')
            .eq('nct_id', nctId)
            .single();
        if (error || !trial) {
            return res.status(404).json({
                success: false,
                error: 'Trial not found',
                message: `Trial with NCT ID ${nctId} not found in CLARA database`
            });
        }
        // Parse JSON fields
        const enhancedTrial = {
            ...trial,
            conditions: Array.isArray(trial.conditions) ? trial.conditions :
                (typeof trial.conditions === 'string' ? JSON.parse(trial.conditions || '[]') : []),
            locations: Array.isArray(trial.locations) ? trial.locations :
                (typeof trial.locations === 'string' ? JSON.parse(trial.locations || '[]') : []),
            sponsors: Array.isArray(trial.sponsors) ? trial.sponsors :
                (typeof trial.sponsors === 'string' ? JSON.parse(trial.sponsors || '[]') : []),
            interventions: Array.isArray(trial.interventions) ? trial.interventions :
                (typeof trial.interventions === 'string' ? JSON.parse(trial.interventions || '[]') : []),
            study_arms: Array.isArray(trial.study_arms) ? trial.study_arms :
                (typeof trial.study_arms === 'string' ? JSON.parse(trial.study_arms || '[]') : []),
            primary_outcomes: Array.isArray(trial.primary_outcomes) ? trial.primary_outcomes :
                (typeof trial.primary_outcomes === 'string' ? JSON.parse(trial.primary_outcomes || '[]') : []),
            secondary_outcomes: Array.isArray(trial.secondary_outcomes) ? trial.secondary_outcomes :
                (typeof trial.secondary_outcomes === 'string' ? JSON.parse(trial.secondary_outcomes || '[]') : []),
            structured_criteria: typeof trial.structured_criteria === 'object' ? trial.structured_criteria :
                (typeof trial.structured_criteria === 'string' ? JSON.parse(trial.structured_criteria || '{}') : {})
        };
        res.json({
            success: true,
            data: {
                trial: enhancedTrial,
                metadata: {
                    source: 'CLARA Comprehensive Database',
                    last_updated: trial.last_updated,
                    complete_local_data: true,
                    external_url: trial.external_url
                },
                analysis_tools: {
                    eligibility_assessment: 'Available with patient data upload',
                    risk_analysis: 'Available with comprehensive report generation',
                    geographic_accessibility: 'Available for location-based matching'
                }
            }
        });
    }
    catch (error) {
        console.error('Trial details error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve trial details',
            message: error.message
        });
    }
});
/**
 * GET /api/enhanced-reports/supported-features
 * Get information about supported features and processing capabilities
 */
router.get('/supported-features', (req, res) => {
    res.json({
        success: true,
        data: {
            supported_file_types: [
                'PDF documents',
                'PNG images',
                'JPEG images',
                'TIFF images',
                'BMP images',
                'WebP images'
            ],
            processing_methods: {
                tesseract: {
                    description: 'Traditional OCR with medical optimization',
                    strengths: ['Reliable text extraction', 'No API costs', 'Works offline'],
                    best_for: 'Clear, well-formatted documents'
                },
                gemini: {
                    description: 'AI-powered vision analysis',
                    strengths: ['Advanced context understanding', 'Medical terminology recognition', 'Handles complex layouts'],
                    best_for: 'Complex medical documents, handwritten notes'
                },
                hybrid: {
                    description: 'Combines Tesseract and Gemini for optimal results',
                    strengths: ['Best accuracy', 'Fallback options', 'Quality assessment'],
                    best_for: 'Critical medical documents requiring highest accuracy'
                }
            },
            analysis_capabilities: [
                'Medical entity extraction (biomarkers, lab results, medications)',
                'Clinical trial matching with confidence scores',
                'Risk factor assessment',
                'Geographic accessibility analysis',
                'Comprehensive CLARA report generation',
                'Multi-document processing and correlation'
            ],
            trial_database: {
                total_trials: '240+ comprehensive trials',
                categories: ['Oncology (120+ trials)', 'Neurology (120+ trials)'],
                data_completeness: 'Full local data - no external redirects needed',
                matching_features: [
                    'AI-powered eligibility assessment',
                    'Confidence percentage scoring',
                    'Risk factor analysis',
                    'Geographic accessibility',
                    'Phase-appropriate recommendations'
                ]
            },
            report_formats: {
                detailed: 'Complete analysis with all trial matches and detailed criteria',
                summary: 'Executive summary with top matches and key insights',
                clinical: 'Clinical-focused format for healthcare provider review'
            },
            limitations: [
                'OCR accuracy depends on document quality',
                'AI analysis is for informational purposes only',
                'All treatment decisions require medical professional consultation',
                'Trial eligibility requires formal medical evaluation'
            ]
        }
    });
});
export default router;
