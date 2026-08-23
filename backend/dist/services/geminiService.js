import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
dotenv.config();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
if (!process.env.GEMINI_API_KEY) {
    throw new Error('Missing GEMINI_API_KEY environment variable');
}
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
export class GeminiService {
    static async generateContent(prompt) {
        try {
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            return {
                success: true,
                result: text
            };
        }
        catch (error) {
            console.error('GeminiService generateContent error:', error);
            return {
                success: false,
                result: '',
                error: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }
    static async extractCriteria(trialText) {
        const prompt = `
    Analyze the following clinical trial eligibility criteria and extract structured inclusion and exclusion criteria.
    Return a JSON object with the following structure:
    {
      "inclusion_criteria": [
        {
          "criterion": "specific requirement",
          "category": "age/condition/biomarker/performance/laboratory/other",
          "operator": ">=|<=|=|range|contains",
          "value": "extracted value",
          "unit": "unit if applicable"
        }
      ],
      "exclusion_criteria": [similar structure],
      "key_biomarkers": ["list of important biomarkers"],
      "age_requirements": {
        "min_age": number,
        "max_age": number,
        "age_unit": "years|months"
      },
      "performance_status": {
        "ecog_max": number,
        "karnofsky_min": number
      }
    }
    
    Clinical Trial Text:
    ${trialText}
    
    Return only valid JSON, no additional text.
    `;
        try {
            const startTime = Date.now();
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            const processingTime = Date.now() - startTime;
            // Parse JSON response
            let parsedResult;
            try {
                parsedResult = JSON.parse(text.replace(/```json|```/g, '').trim());
            }
            catch (parseError) {
                console.error('Failed to parse Gemini response as JSON:', text);
                throw new Error('Invalid JSON response from AI model');
            }
            return {
                result: parsedResult,
                confidence: 0.85, // Base confidence for criteria extraction
                processing_time: processingTime,
                tokens_used: this.estimateTokens(text)
            };
        }
        catch (error) {
            console.error('Error in extractCriteria:', error);
            throw new Error(`AI processing failed: ${error.message}`);
        }
    }
    static async analyzePatientEligibility(patientData, trialCriteria) {
        const prompt = `
    Analyze if the patient meets the clinical trial eligibility criteria.
    
    Patient Data:
    ${JSON.stringify(patientData, null, 2)}
    
    Trial Criteria:
    ${JSON.stringify(trialCriteria, null, 2)}
    
    Provide a detailed analysis in the following JSON format:
    {
      "overall_eligibility": "eligible|potentially_eligible|not_eligible|insufficient_data",
      "confidence_score": 0.0-1.0,
      "matching_criteria": [
        {
          "criterion": "specific criterion",
          "patient_value": "patient's corresponding value",
          "status": "meets|does_not_meet|unclear",
          "confidence": 0.0-1.0,
          "explanation": "detailed explanation"
        }
      ],
      "missing_information": ["list of missing patient data needed for full evaluation"],
      "recommendations": {
        "next_steps": "what should be done next",
        "additional_tests": ["tests that might be needed"],
        "consultation_notes": "notes for healthcare provider"
      },
      "risk_factors": ["potential concerns or risk factors"],
      "summary": "concise summary of the analysis"
    }
    
    Be thorough but practical. Consider both explicit and implicit criteria.
    Return only valid JSON, no additional text.
    `;
        try {
            const startTime = Date.now();
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            const processingTime = Date.now() - startTime;
            let parsedResult;
            try {
                parsedResult = JSON.parse(text.replace(/```json|```/g, '').trim());
            }
            catch (parseError) {
                console.error('Failed to parse Gemini response as JSON:', text);
                throw new Error('Invalid JSON response from AI model');
            }
            return {
                result: parsedResult,
                confidence: parsedResult.confidence_score || 0.75,
                processing_time: processingTime,
                tokens_used: this.estimateTokens(text)
            };
        }
        catch (error) {
            console.error('Error in analyzePatientEligibility:', error);
            throw new Error(`AI processing failed: ${error.message}`);
        }
    }
    static async generateMatchExplanation(matchingData) {
        const prompt = `
    Generate a clear, patient-friendly explanation for why a patient matches or doesn't match a clinical trial.
    
    Matching Data:
    ${JSON.stringify(matchingData, null, 2)}
    
    Create an explanation that:
    1. Is written in plain English (avoid medical jargon where possible)
    2. Explains the key reasons for the match/non-match
    3. Highlights the most important factors
    4. Is encouraging but realistic
    5. Is 2-3 paragraphs maximum
    
    Focus on helping the patient understand the reasoning and next steps.
    `;
        try {
            const result = await model.generateContent(prompt);
            const response = await result.response;
            return response.text().trim();
        }
        catch (error) {
            console.error('Error in generateMatchExplanation:', error);
            throw new Error(`AI explanation generation failed: ${error.message}`);
        }
    }
    static async processNaturalLanguageQuery(query) {
        const prompt = `
    Convert this natural language query into structured search parameters for clinical trials.
    
    Query: "${query}"
    
    Return a JSON object with:
    {
      "conditions": ["extracted medical conditions"],
      "treatments": ["extracted treatments/interventions"],
      "demographics": {
        "age_range": [min, max],
        "gender": "male|female|any",
        "location": "location if mentioned"
      },
      "trial_phase": "I|II|III|IV|any",
      "study_type": "interventional|observational|any",
      "keywords": ["additional search keywords"],
      "intent": "find_trials|check_eligibility|general_info",
      "confidence": 0.0-1.0
    }
    
    Extract as much relevant information as possible. If something is not mentioned, use null or "any".
    Return only valid JSON, no additional text.
    `;
        try {
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            let parsedResult;
            try {
                parsedResult = JSON.parse(text.replace(/```json|```/g, '').trim());
            }
            catch (parseError) {
                console.error('Failed to parse Gemini response as JSON:', text);
                throw new Error('Invalid JSON response from AI model');
            }
            return parsedResult;
        }
        catch (error) {
            console.error('Error in processNaturalLanguageQuery:', error);
            throw new Error(`Natural language processing failed: ${error.message}`);
        }
    }
    static async summarizeTrialForPatient(trial, patientContext) {
        const prompt = `
    Create a patient-friendly summary of this clinical trial.
    
    Trial Data:
    ${JSON.stringify(trial, null, 2)}
    
    ${patientContext ? `Patient Context: ${JSON.stringify(patientContext, null, 2)}` : ''}
    
    Create a summary that includes:
    1. What the trial is testing (in plain language)
    2. Who can participate (key eligibility points)
    3. What participation involves
    4. Potential benefits and risks
    5. Location and contact information
    
    Keep it informative but accessible, around 200-300 words.
    ${patientContext ? 'Tailor the summary to be relevant to the patient context provided.' : ''}
    `;
        try {
            const result = await model.generateContent(prompt);
            const response = await result.response;
            return response.text().trim();
        }
        catch (error) {
            console.error('Error in summarizeTrialForPatient:', error);
            throw new Error(`Trial summarization failed: ${error.message}`);
        }
    }
    static async processGenericRequest(request) {
        let prompt;
        switch (request.task) {
            case 'extract_criteria':
                return await this.extractCriteria(request.text);
            case 'analyze_patient':
                return await this.analyzePatientEligibility(request.text, request.context);
            case 'match_analysis':
                const explanation = await this.generateMatchExplanation(request.context);
                return {
                    result: { explanation },
                    confidence: 0.8,
                    processing_time: 1000, // Estimated
                    tokens_used: this.estimateTokens(explanation)
                };
            case 'generate_explanation':
                const result = await this.generateMatchExplanation(request.context);
                return {
                    result: { explanation: result },
                    confidence: 0.8,
                    processing_time: 1000,
                    tokens_used: this.estimateTokens(result)
                };
            default:
                throw new Error(`Unsupported task type: ${request.task}`);
        }
    }
    static estimateTokens(text) {
        // Rough estimation: ~4 characters per token
        return Math.ceil(text.length / 4);
    }
}
export default GeminiService;
