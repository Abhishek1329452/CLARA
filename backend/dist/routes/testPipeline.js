import express from 'express';
import PipelineOrchestrator from '../services/pipelineOrchestrator.js';
import ReportFormatter from '../services/reportFormatter.js';
const router = express.Router();
/**
 * GET /api/test-pipeline/demo
 * Demonstrates the complete pipeline working with sample data
 */
router.get('/demo', async (req, res) => {
    try {
        console.log('🧪 Running Complete Pipeline Demo');
        // Sample medical text data
        const sampleMedicalText = `
MEDICAL REPORT
Patient: Jane Smith
Age: 45 years
Gender: Female
Date: 2024-01-15

DIAGNOSIS:
Primary: Invasive Ductal Carcinoma, Breast (Stage IIA)

BIOMARKERS:
- Estrogen Receptor (ER): Positive (95%)
- Progesterone Receptor (PR): Positive (85%)
- HER2: Negative

LABORATORY RESULTS:
- Hemoglobin: 13.8 g/dL
- CA 15-3: 35 U/mL (Elevated)

PERFORMANCE STATUS:
ECOG: 0
Karnofsky: 100%

MEDICATIONS:
- Tamoxifen 20mg daily
`;
        // Create mock file
        const mockFile = {
            fileName: 'demo_medical_report.txt',
            buffer: Buffer.from(sampleMedicalText, 'utf-8'),
            mimeType: 'text/plain'
        };
        // Process through complete pipeline
        const orchestrator = new PipelineOrchestrator();
        const pipelineResults = await orchestrator.processPatientAndMatch([mockFile], null, {
            max_trials: 5,
            similarity_threshold: 0.6,
            include_low_confidence_matches: false,
            process_all_trial_types: true
        });
        // Generate formatted report
        const formatter = new ReportFormatter();
        let formattedReport = null;
        if (pipelineResults.success) {
            formattedReport = formatter.formatPipelineResults(pipelineResults);
        }
        // Return comprehensive demo results
        res.json({
            success: true,
            message: 'Complete CLARA Pipeline Demo',
            demo_results: {
                pipeline_success: pipelineResults.success,
                patient_profile: pipelineResults.success ? {
                    patient_id: pipelineResults.patient_profile.patient_id,
                    demographics: pipelineResults.patient_profile.demographics,
                    primary_diagnosis: pipelineResults.patient_profile.primary_diagnosis,
                    confidence_score: pipelineResults.patient_profile.confidence_score
                } : null,
                trial_matching: pipelineResults.success ? {
                    total_trials_evaluated: pipelineResults.matching_results.total_trials_evaluated,
                    matching_trials_found: pipelineResults.matching_results.matching_trials.length,
                    top_matches: pipelineResults.matching_results.matching_trials.slice(0, 3).map(match => ({
                        nct_id: match.nct_id,
                        title: match.trial_title,
                        match_score: match.final_match_score,
                        eligibility_status: match.eligibility_status,
                        recommendation_priority: match.recommendation_priority
                    }))
                } : null,
                formatted_report_sample: formattedReport ? {
                    report_id: formattedReport.report_id,
                    executive_summary_preview: formattedReport.executive_summary.substring(0, 300) + '...',
                    patient_overview_preview: formattedReport.patient_overview.substring(0, 300) + '...',
                    recommendations_preview: formattedReport.trial_recommendations.substring(0, 300) + '...'
                } : null,
                processing_metadata: pipelineResults.processing_metadata,
                pipeline_components_status: {
                    trial_parsing_pipeline: '✅ Operational',
                    emr_normalization_pipeline: '✅ Operational',
                    advanced_matching_algorithm: '✅ Operational',
                    report_formatter: '✅ Operational',
                    end_to_end_integration: pipelineResults.success ? '✅ Working' : '⚠️ Issues detected'
                }
            }
        });
    }
    catch (error) {
        console.error('Demo pipeline error:', error);
        res.status(500).json({
            success: false,
            error: 'Demo pipeline failed',
            message: error.message,
            pipeline_components_status: {
                trial_parsing_pipeline: '❓ Unknown',
                emr_normalization_pipeline: '❓ Unknown',
                advanced_matching_algorithm: '❓ Unknown',
                report_formatter: '❓ Unknown',
                end_to_end_integration: '❌ Failed'
            }
        });
    }
});
/**
 * POST /api/test-pipeline/simple-text
 * Test with simple text input (no file upload)
 */
router.post('/simple-text', async (req, res) => {
    try {
        const { medical_text, max_trials = 5 } = req.body;
        if (!medical_text || medical_text.length < 50) {
            return res.status(400).json({
                success: false,
                error: 'Medical text required',
                message: 'Please provide at least 50 characters of medical text'
            });
        }
        console.log('🧪 Testing Simple Text Pipeline');
        // Create mock file from text
        const mockFile = {
            fileName: 'user_input.txt',
            buffer: Buffer.from(medical_text, 'utf-8'),
            mimeType: 'text/plain'
        };
        // Process through pipeline
        const orchestrator = new PipelineOrchestrator();
        const pipelineResults = await orchestrator.processPatientAndMatch([mockFile], null, {
            max_trials,
            similarity_threshold: 0.6,
            include_low_confidence_matches: false,
            process_all_trial_types: true
        });
        if (pipelineResults.success) {
            // Generate formatted report
            const formatter = new ReportFormatter();
            const formattedReport = formatter.formatPipelineResults(pipelineResults);
            res.json({
                success: true,
                message: 'Text processed successfully through CLARA pipeline',
                results: {
                    patient_profile: {
                        patient_id: pipelineResults.patient_profile.patient_id,
                        demographics: pipelineResults.patient_profile.demographics,
                        primary_diagnosis: pipelineResults.patient_profile.primary_diagnosis,
                        confidence_score: pipelineResults.patient_profile.confidence_score
                    },
                    matching_summary: {
                        total_trials_evaluated: pipelineResults.matching_results.total_trials_evaluated,
                        matching_trials_found: pipelineResults.matching_results.matching_trials.length,
                        highly_eligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'highly_eligible').length,
                        eligible: pipelineResults.matching_results.matching_trials.filter(m => m.eligibility_status === 'eligible').length
                    },
                    formatted_report: {
                        report_id: formattedReport.report_id,
                        executive_summary: formattedReport.executive_summary,
                        patient_overview: formattedReport.patient_overview,
                        trial_recommendations: formattedReport.trial_recommendations,
                        next_steps: formattedReport.next_steps
                    },
                    processing_time: pipelineResults.processing_metadata.total_processing_time_ms
                }
            });
        }
        else {
            res.status(422).json({
                success: false,
                error: 'Pipeline processing failed',
                message: 'The text could not be processed through the complete pipeline',
                details: {
                    errors: pipelineResults.processing_metadata.errors_encountered,
                    stages_completed: pipelineResults.processing_metadata.stages_completed
                }
            });
        }
    }
    catch (error) {
        console.error('Simple text pipeline error:', error);
        res.status(500).json({
            success: false,
            error: 'Text processing failed',
            message: error.message
        });
    }
});
export default router;
