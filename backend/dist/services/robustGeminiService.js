import { GoogleGenerativeAI } from '@google/generative-ai';
export class RobustGeminiService {
    static instances = [];
    static currentIndex = 0;
    static config;
    static isInitialized = false;
    static initialize(config) {
        // Default configuration
        this.config = {
            apiKeys: [
                process.env.GEMINI_API_KEY,
                process.env.GEMINI_API_KEY_2,
                process.env.GEMINI_API_KEY_3,
                // Add more API keys here
            ].filter(key => key && key.length > 0),
            retryAttempts: 3,
            retryDelay: 1000,
            fallbackEnabled: true,
            ...config
        };
        // Initialize Gemini instances for each API key
        this.instances = [];
        for (const apiKey of this.config.apiKeys) {
            try {
                const gemini = new GoogleGenerativeAI(apiKey);
                this.instances.push(gemini);
                console.log(`✅ Initialized Gemini instance ${this.instances.length}`);
            }
            catch (error) {
                console.warn(`⚠️ Failed to initialize Gemini instance:`, error.message);
            }
        }
        if (this.instances.length === 0) {
            console.error('❌ No valid Gemini API keys found!');
            throw new Error('No valid Gemini API keys available');
        }
        this.isInitialized = true;
        console.log(`🚀 RobustGeminiService initialized with ${this.instances.length} instances`);
    }
    static async generateContent(prompt, options) {
        if (!this.isInitialized) {
            this.initialize();
        }
        const modelConfig = {
            model: options?.model || 'gemini-1.5-flash',
            generationConfig: {
                temperature: options?.temperature || 0.2,
                topK: 1,
                topP: 0.9,
                maxOutputTokens: options?.maxOutputTokens || 4096,
            }
        };
        // Try each instance with retries
        for (let instanceAttempt = 0; instanceAttempt < this.instances.length; instanceAttempt++) {
            const instanceIndex = (this.currentIndex + instanceAttempt) % this.instances.length;
            const gemini = this.instances[instanceIndex];
            for (let retry = 0; retry < this.config.retryAttempts; retry++) {
                try {
                    console.log(`🤖 Attempting generation with instance ${instanceIndex + 1}, retry ${retry + 1}`);
                    const model = gemini.getGenerativeModel(modelConfig);
                    const result = await model.generateContent(prompt);
                    const response = await result.response;
                    const text = response.text();
                    // Update current index for round-robin load balancing
                    this.currentIndex = (instanceIndex + 1) % this.instances.length;
                    console.log(`✅ Generation successful with instance ${instanceIndex + 1}`);
                    return {
                        success: true,
                        result: text,
                        instanceUsed: instanceIndex + 1
                    };
                }
                catch (error) {
                    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                    console.warn(`⚠️ Instance ${instanceIndex + 1}, retry ${retry + 1} failed:`, errorMessage);
                    // Check if this is a quota/rate limit error
                    const isQuotaError = errorMessage.toLowerCase().includes('quota') ||
                        errorMessage.toLowerCase().includes('rate limit') ||
                        errorMessage.toLowerCase().includes('exhausted') ||
                        errorMessage.toLowerCase().includes('limit exceeded');
                    if (isQuotaError) {
                        console.log(`🔄 Quota limit hit on instance ${instanceIndex + 1}, trying next instance`);
                        break; // Skip to next instance immediately for quota errors
                    }
                    // For other errors, wait before retry
                    if (retry < this.config.retryAttempts - 1) {
                        await this.delay(this.config.retryDelay * (retry + 1));
                    }
                }
            }
        }
        // If all instances failed, return fallback response
        if (this.config.fallbackEnabled) {
            console.log('🔄 All instances failed, using fallback response');
            return {
                success: true,
                result: this.generateFallbackResponse(prompt),
                error: 'Used fallback response due to API limitations'
            };
        }
        return {
            success: false,
            result: '',
            error: 'All Gemini instances exhausted and fallback disabled'
        };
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
            const response = await this.generateContent(prompt);
            const processingTime = Date.now() - startTime;
            if (!response.success) {
                throw new Error(response.error || 'Failed to generate response');
            }
            // Parse JSON response
            let parsedResult;
            try {
                const cleanedText = response.result.replace(/```json|```/g, '').trim();
                parsedResult = JSON.parse(cleanedText);
            }
            catch (parseError) {
                console.error('Failed to parse Gemini response as JSON:', response.result);
                throw new Error('Invalid JSON response from AI model');
            }
            return {
                result: parsedResult,
                confidence: 0.85,
                processing_time: processingTime,
                tokens_used: this.estimateTokens(response.result),
                instance_used: response.instanceUsed
            };
        }
        catch (error) {
            console.error('Error in extractCriteria:', error);
            // Return fallback criteria structure
            return {
                result: this.getFallbackCriteriaStructure(),
                confidence: 0.3,
                processing_time: 100,
                tokens_used: 0,
                error: error.message
            };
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
            const response = await this.generateContent(prompt);
            const processingTime = Date.now() - startTime;
            if (!response.success) {
                throw new Error(response.error || 'Failed to generate response');
            }
            let parsedResult;
            try {
                const cleanedText = response.result.replace(/```json|```/g, '').trim();
                parsedResult = JSON.parse(cleanedText);
            }
            catch (parseError) {
                console.error('Failed to parse Gemini response as JSON:', response.result);
                throw new Error('Invalid JSON response from AI model');
            }
            return {
                result: parsedResult,
                confidence: parsedResult.confidence_score || 0.75,
                processing_time: processingTime,
                tokens_used: this.estimateTokens(response.result),
                instance_used: response.instanceUsed
            };
        }
        catch (error) {
            console.error('Error in analyzePatientEligibility:', error);
            // Return fallback eligibility analysis
            return {
                result: this.getFallbackEligibilityAnalysis(),
                confidence: 0.3,
                processing_time: 100,
                tokens_used: 0,
                error: error.message
            };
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
            const response = await this.generateContent(prompt);
            if (!response.success) {
                return this.getFallbackExplanation();
            }
            return response.result.trim();
        }
        catch (error) {
            console.error('Error in generateMatchExplanation:', error);
            return this.getFallbackExplanation();
        }
    }
    static async extractMedicalEntitiesFromText(text) {
        const prompt = `
    Extract medical entities from the following medical document text. Return structured JSON data:

    ${text}

    Extract and return in this JSON format:
    {
      "demographics": {
        "age": number or null,
        "gender": "male|female|other" or null,
        "ethnicity": string or null
      },
      "clinical_status": {
        "primary_diagnosis": string or null,
        "disease_stage": string or null,
        "ecog_score": number or null,
        "karnofsky_score": number or null,
        "performance_status": string or null,
        "metastases": boolean or null
      },
      "biomarkers": [
        {
          "name": string,
          "result": string,
          "positive": boolean,
          "percentage": number or null,
          "method": string or null
        }
      ],
      "lab_results": [
        {
          "test_name": string,
          "value": string,
          "unit": string or null,
          "status": "normal|abnormal|critical" or null,
          "reference_range": string or null
        }
      ],
      "medications": [
        {
          "name": string,
          "dosage": string or null,
          "frequency": string or null,
          "status": "current|discontinued" or null
        }
      ],
      "vital_signs": {
        "blood_pressure": string or null,
        "heart_rate": number or null,
        "weight": number or null,
        "height": number or null,
        "bmi": number or null
      },
      "extraction_confidence": number (0-100)
    }

    Return only valid JSON, no additional text.
    `;
        try {
            const response = await this.generateContent(prompt, {
                maxOutputTokens: 6144,
                temperature: 0.1
            });
            if (!response.success) {
                throw new Error(response.error || 'Failed to extract entities');
            }
            let parsedResult;
            try {
                const cleanedText = response.result.replace(/```json|```/g, '').trim();
                parsedResult = JSON.parse(cleanedText);
            }
            catch (parseError) {
                console.error('Failed to parse entity extraction response:', response.result);
                throw new Error('Invalid JSON response from AI model');
            }
            return parsedResult;
        }
        catch (error) {
            console.error('Error in extractMedicalEntitiesFromText:', error);
            return this.getFallbackMedicalEntities();
        }
    }
    // Fallback methods
    static generateFallbackResponse(prompt) {
        if (prompt.toLowerCase().includes('json')) {
            return '{"error": "API quotas exhausted", "fallback": true}';
        }
        return 'I apologize, but I am currently experiencing high demand. Please try again in a few moments or consult with your healthcare provider for immediate assistance.';
    }
    static getFallbackCriteriaStructure() {
        return {
            inclusion_criteria: [
                {
                    criterion: "Confirmed diagnosis as per protocol",
                    category: "condition",
                    operator: "contains",
                    value: "diagnosis required",
                    unit: null
                }
            ],
            exclusion_criteria: [
                {
                    criterion: "Inability to provide informed consent",
                    category: "other",
                    operator: "contains",
                    value: "consent required",
                    unit: null
                }
            ],
            key_biomarkers: ["Biomarker analysis pending"],
            age_requirements: {
                min_age: 18,
                max_age: 99,
                age_unit: "years"
            },
            performance_status: {
                ecog_max: 2,
                karnofsky_min: 60
            }
        };
    }
    static getFallbackEligibilityAnalysis() {
        return {
            overall_eligibility: "insufficient_data",
            confidence_score: 0.3,
            matching_criteria: [
                {
                    criterion: "General eligibility assessment",
                    patient_value: "Data extraction pending",
                    status: "unclear",
                    confidence: 0.3,
                    explanation: "Unable to fully assess eligibility due to service limitations"
                }
            ],
            missing_information: ["Complete medical record review needed"],
            recommendations: {
                next_steps: "Schedule consultation with healthcare provider",
                additional_tests: ["As recommended by medical team"],
                consultation_notes: "Manual review of eligibility criteria recommended"
            },
            risk_factors: ["Assessment pending medical review"],
            summary: "Eligibility assessment requires healthcare provider review due to technical limitations."
        };
    }
    static getFallbackExplanation() {
        return "Thank you for your interest in clinical trials. Due to current system limitations, we're unable to provide a detailed analysis at this time. Please consult with your healthcare provider who can review your medical information and help determine if you might be eligible for relevant clinical trials. Your medical team has access to the most up-to-date trial information and can provide personalized guidance based on your specific medical situation.";
    }
    static getFallbackMedicalEntities() {
        return {
            demographics: {
                age: null,
                gender: null,
                ethnicity: null
            },
            clinical_status: {
                primary_diagnosis: null,
                disease_stage: null,
                ecog_score: null,
                karnofsky_score: null,
                performance_status: null,
                metastases: null
            },
            biomarkers: [],
            lab_results: [],
            medications: [],
            vital_signs: {
                blood_pressure: null,
                heart_rate: null,
                weight: null,
                height: null,
                bmi: null
            },
            extraction_confidence: 0
        };
    }
    static delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    static estimateTokens(text) {
        // Rough estimation: ~4 characters per token
        return Math.ceil(text.length / 4);
    }
    // Health check method
    static async healthCheck() {
        const errors = [];
        let healthyInstances = 0;
        for (let i = 0; i < this.instances.length; i++) {
            try {
                const testPrompt = "Hello, respond with 'OK' if you're working.";
                const response = await this.generateContent(testPrompt, {
                    maxOutputTokens: 10,
                    temperature: 0
                });
                if (response.success) {
                    healthyInstances++;
                }
                else {
                    errors.push(`Instance ${i + 1}: ${response.error}`);
                }
            }
            catch (error) {
                errors.push(`Instance ${i + 1}: ${error.message}`);
            }
        }
        return {
            healthy: healthyInstances > 0,
            availableInstances: healthyInstances,
            errors
        };
    }
}
export default RobustGeminiService;
