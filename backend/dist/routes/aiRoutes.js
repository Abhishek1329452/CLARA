import express from 'express';
import GeminiService from '../services/geminiService.js';
import { validateRequest, AIProcessingSchema, NaturalLanguageQuerySchema } from '../middleware/validation.js';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
import { saveSearchHistory } from '../services/supabaseAdmin.js';
const router = express.Router();
// POST /api/ai/chat - AI Assistant Chat endpoint
router.post('/chat', optionalAuth, async (req, res) => {
    try {
        const { message, context, systemPrompt } = req.body;
        if (!message) {
            return res.status(400).json({
                success: false,
                error: 'Message is required'
            });
        }
        const startTime = Date.now();
        // Use Gemini to generate a conversational response
        const prompt = `${systemPrompt || 'You are a helpful AI assistant for CLARA, a clinical trial matching platform.'}

User message: ${message}

Respond naturally and helpfully, maintaining the robot personality if specified in the system prompt.`;
        const result = await GeminiService.processGenericRequest({
            text: prompt,
            task: 'conversational_response',
            context: context || 'AI Assistant Chat'
        });
        const processingTime = Date.now() - startTime;
        res.json({
            success: true,
            response: result.result || result.analysis || 'I\'m here to help! Ask me anything about CLARA!',
            metadata: {
                processing_time_ms: processingTime,
                ai_model: 'gemini-1.5-flash',
                timestamp: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error in AI chat:', error);
        res.status(500).json({
            success: false,
            error: 'AI chat failed',
            message: 'Sorry, I\'m having trouble thinking right now! Please try again.'
        });
    }
});
// POST /api/ai/process - Generic AI processing endpoint
router.post('/process', optionalAuth, validateRequest(AIProcessingSchema), async (req, res) => {
    try {
        const { text, task, context } = req.body;
        const startTime = Date.now();
        const result = await GeminiService.processGenericRequest({
            text,
            task,
            context
        });
        const processingTime = Date.now() - startTime;
        res.json({
            success: true,
            data: result,
            metadata: {
                task_type: task,
                processing_time_ms: processingTime,
                ai_model: 'gemini-1.5-flash',
                timestamp: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error in AI processing:', error);
        res.status(500).json({
            success: false,
            error: 'AI processing failed',
            message: error.message
        });
    }
});
// POST /api/ai/extract-criteria - Extract criteria from trial text
router.post('/extract-criteria', optionalAuth, async (req, res) => {
    try {
        const { text, trial_id } = req.body;
        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'Missing text',
                message: 'Text is required for criteria extraction'
            });
        }
        const startTime = Date.now();
        const result = await GeminiService.extractCriteria(text);
        const processingTime = Date.now() - startTime;
        res.json({
            success: true,
            data: {
                extracted_criteria: result.result,
                confidence: result.confidence,
                processing_info: {
                    processing_time_ms: processingTime,
                    tokens_used: result.tokens_used,
                    ai_model: 'gemini-1.5-flash'
                }
            },
            metadata: {
                trial_id: trial_id || null,
                extraction_time: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error in criteria extraction:', error);
        res.status(500).json({
            success: false,
            error: 'Criteria extraction failed',
            message: error.message
        });
    }
});
// POST /api/ai/analyze-eligibility - Analyze patient eligibility
router.post('/analyze-eligibility', optionalAuth, async (req, res) => {
    try {
        const { patient_data, trial_criteria } = req.body;
        if (!patient_data || !trial_criteria) {
            return res.status(400).json({
                success: false,
                error: 'Missing data',
                message: 'Both patient_data and trial_criteria are required'
            });
        }
        const startTime = Date.now();
        const result = await GeminiService.analyzePatientEligibility(patient_data, trial_criteria);
        const processingTime = Date.now() - startTime;
        res.json({
            success: true,
            data: {
                eligibility_analysis: result.result,
                confidence: result.confidence,
                processing_info: {
                    processing_time_ms: processingTime,
                    tokens_used: result.tokens_used,
                    ai_model: 'gemini-1.5-flash'
                }
            },
            metadata: {
                analysis_time: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error in eligibility analysis:', error);
        res.status(500).json({
            success: false,
            error: 'Eligibility analysis failed',
            message: error.message
        });
    }
});
// POST /api/ai/natural-language-query - Process natural language queries
router.post('/natural-language-query', optionalAuth, validateRequest(NaturalLanguageQuerySchema), async (req, res) => {
    try {
        const { query, include_suggestions } = req.body;
        const userId = extractUserId(req);
        const startTime = Date.now();
        const result = await GeminiService.processNaturalLanguageQuery(query);
        const processingTime = Date.now() - startTime;
        // Save search query if user is authenticated
        if (userId) {
            await saveSearchHistory(userId, query, 'natural_language', 0);
        }
        let suggestions = [];
        if (include_suggestions) {
            suggestions = [
                `Find ${result.conditions?.[0] || 'trials'} trials in my area`,
                `Show me phase ${result.trial_phase || 'II'} trials`,
                `What are the eligibility requirements?`
            ];
        }
        res.json({
            success: true,
            data: {
                parsed_query: result,
                search_parameters: {
                    conditions: result.conditions || [],
                    treatments: result.treatments || [],
                    demographics: result.demographics || {},
                    trial_phase: result.trial_phase,
                    study_type: result.study_type,
                    keywords: result.keywords || []
                },
                suggestions: suggestions,
                processing_info: {
                    processing_time_ms: processingTime,
                    confidence: result.confidence || 0.8,
                    intent: result.intent || 'find_trials'
                }
            },
            metadata: {
                original_query: query,
                query_time: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error in natural language processing:', error);
        res.status(500).json({
            success: false,
            error: 'Natural language processing failed',
            message: error.message
        });
    }
});
// POST /api/ai/generate-explanation - Generate human-readable explanations
router.post('/generate-explanation', optionalAuth, async (req, res) => {
    try {
        const { matching_data, explanation_type = 'patient_friendly' } = req.body;
        if (!matching_data) {
            return res.status(400).json({
                success: false,
                error: 'Missing data',
                message: 'matching_data is required'
            });
        }
        const startTime = Date.now();
        const explanation = await GeminiService.generateMatchExplanation(matching_data);
        const processingTime = Date.now() - startTime;
        res.json({
            success: true,
            data: {
                explanation: explanation,
                explanation_type: explanation_type,
                processing_info: {
                    processing_time_ms: processingTime,
                    ai_model: 'gemini-1.5-flash'
                }
            },
            metadata: {
                generation_time: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error in explanation generation:', error);
        res.status(500).json({
            success: false,
            error: 'Explanation generation failed',
            message: error.message
        });
    }
});
// POST /api/ai/summarize-trial - Generate patient-friendly trial summary
router.post('/summarize-trial', optionalAuth, async (req, res) => {
    try {
        const { trial_data, patient_context } = req.body;
        if (!trial_data) {
            return res.status(400).json({
                success: false,
                error: 'Missing data',
                message: 'trial_data is required'
            });
        }
        const startTime = Date.now();
        const summary = await GeminiService.summarizeTrialForPatient(trial_data, patient_context);
        const processingTime = Date.now() - startTime;
        res.json({
            success: true,
            data: {
                summary: summary,
                trial_info: {
                    nct_id: trial_data.nct_id,
                    title: trial_data.title,
                    phase: trial_data.phase,
                    status: trial_data.status
                },
                processing_info: {
                    processing_time_ms: processingTime,
                    ai_model: 'gemini-1.5-flash',
                    personalized: !!patient_context
                }
            },
            metadata: {
                summary_time: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error in trial summarization:', error);
        res.status(500).json({
            success: false,
            error: 'Trial summarization failed',
            message: error.message
        });
    }
});
// GET /api/ai/capabilities - Get AI service capabilities and status
router.get('/capabilities', async (req, res) => {
    try {
        res.json({
            success: true,
            data: {
                available_tasks: [
                    'extract_criteria',
                    'analyze_patient',
                    'match_analysis',
                    'generate_explanation'
                ],
                supported_features: [
                    'natural_language_query',
                    'criteria_extraction',
                    'eligibility_analysis',
                    'match_explanation',
                    'trial_summarization'
                ],
                ai_model: {
                    name: 'gemini-1.5-flash',
                    provider: 'Google',
                    capabilities: [
                        'text_processing',
                        'json_structured_output',
                        'medical_knowledge',
                        'multi_language_support'
                    ]
                },
                rate_limits: {
                    requests_per_minute: 60,
                    requests_per_hour: 1000,
                    max_tokens_per_request: 1000000
                },
                service_status: 'operational'
            },
            metadata: {
                version: '1.0.0',
                last_updated: new Date().toISOString()
            }
        });
    }
    catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to get capabilities',
            message: error.message
        });
    }
});
export default router;
