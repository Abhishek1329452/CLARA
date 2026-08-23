import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from './supabaseAdmin.js';
export class TrialParsingPipeline {
    gemini;
    model;
    constructor() {
        this.gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.model = this.gemini.getGenerativeModel({
            model: 'gemini-1.5-flash',
            generationConfig: {
                temperature: 0.1,
                topK: 1,
                topP: 0.8,
                maxOutputTokens: 4096,
            }
        });
    }
    /**
     * Parse raw trial eligibility text into structured criteria
     */
    async parseTrialCriteria(trialId, eligibilityText) {
        console.log(`🔍 Parsing trial criteria for ${trialId}`);
        try {
            // Step 1: Extract structured criteria using AI
            const structuredCriteria = await this.extractStructuredCriteria(eligibilityText);
            // Step 2: Normalize units and values
            const normalizedCriteria = await this.normalizeCriteriaUnits(structuredCriteria);
            // Step 3: Generate embedding for similarity matching
            const embedding = await this.generateTrialEmbedding(eligibilityText, normalizedCriteria);
            // Step 4: Calculate confidence score
            const confidenceScore = this.calculateParsingConfidence(normalizedCriteria, eligibilityText);
            const result = {
                ...normalizedCriteria,
                trial_embedding: embedding,
                parsed_at: new Date().toISOString(),
                confidence_score: confidenceScore
            };
            return result;
        }
        catch (error) {
            console.error(`Error parsing trial ${trialId}:`, error);
            throw new Error(`Trial parsing failed: ${error.message}`);
        }
    }
    /**
     * Extract structured criteria using AI
     */
    async extractStructuredCriteria(eligibilityText) {
        const prompt = `
You are a clinical trial eligibility expert. Parse the following eligibility criteria text and extract structured data.

ELIGIBILITY CRITERIA:
${eligibilityText}

Extract and return ONLY valid JSON in this exact format:
{
  "inclusion_criteria": {
    "age_range": {"min": number, "max": number, "unit": "years"},
    "gender": ["male", "female", "all"],
    "performance_status": {"ecog": [0,1,2], "karnofsky": [80,90,100]},
    "biomarkers": [
      {
        "name": "HER2",
        "required_status": "positive",
        "threshold": 3,
        "unit": "+"
      }
    ],
    "lab_values": [
      {
        "test_name": "Hemoglobin",
        "operator": ">=",
        "value": 10,
        "unit": "g/dL"
      }
    ],
    "diagnoses": ["breast cancer", "invasive ductal carcinoma"],
    "prior_treatments": ["surgery", "chemotherapy"],
    "disease_stage": ["Stage I", "Stage II", "Stage III"]
  },
  "exclusion_criteria": {
    "conditions": ["heart failure", "liver disease"],
    "medications": ["warfarin", "immunosuppressants"],
    "lab_contraindications": [
      {
        "test_name": "Creatinine",
        "operator": ">",
        "value": 2.0,
        "unit": "mg/dL"
      }
    ],
    "pregnancy": true,
    "other_exclusions": ["active infection", "brain metastases"]
  },
  "key_indicators": ["HER2 positive", "hormone receptor status", "performance status"]
}

IMPORTANT:
1. Extract exact numeric values where mentioned
2. Standardize medication/condition names
3. Include all biomarkers with their required status
4. Convert all lab values to standard units
5. Return only the JSON object, no additional text

ELIGIBILITY TEXT TO PARSE:
${eligibilityText}
`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            let text = response.text().trim();
            // Clean the response
            text = text.replace(/```json\s*/g, '').replace(/```\s*/g, '');
            // Extract JSON from response
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                text = jsonMatch[0];
            }
            return JSON.parse(text);
        }
        catch (error) {
            console.error('AI extraction failed:', error);
            // Fallback to basic parsing
            return this.fallbackCriteriaExtraction(eligibilityText);
        }
    }
    /**
     * Normalize units to standard formats
     */
    async normalizeCriteriaUnits(criteria) {
        const normalized = JSON.parse(JSON.stringify(criteria)); // Deep clone
        // Normalize lab values
        if (normalized.inclusion_criteria?.lab_values) {
            for (const lab of normalized.inclusion_criteria.lab_values) {
                lab.normalized_value = this.normalizeLabValue(lab.test_name, lab.value, lab.unit);
            }
        }
        if (normalized.exclusion_criteria?.lab_contraindications) {
            for (const lab of normalized.exclusion_criteria.lab_contraindications) {
                lab.normalized_value = this.normalizeLabValue(lab.test_name, lab.value, lab.unit);
            }
        }
        return normalized;
    }
    /**
     * Normalize lab values to standard units
     */
    normalizeLabValue(testName, value, unit) {
        const test = testName.toLowerCase();
        // Common lab value conversions
        const conversions = {
            'hemoglobin': {
                'g/dl': 1,
                'g/l': 0.1,
                'mmol/l': 0.62
            },
            'creatinine': {
                'mg/dl': 1,
                'μmol/l': 0.0113,
                'umol/l': 0.0113
            },
            'glucose': {
                'mg/dl': 1,
                'mmol/l': 18.02
            },
            'cholesterol': {
                'mg/dl': 1,
                'mmol/l': 38.67
            }
        };
        // Find matching test
        for (const [testKey, unitConversions] of Object.entries(conversions)) {
            if (test.includes(testKey)) {
                const conversion = unitConversions[unit.toLowerCase()];
                if (conversion) {
                    return value * conversion;
                }
            }
        }
        return value; // Return original if no conversion found
    }
    /**
     * Generate embedding vector for trial similarity
     */
    async generateTrialEmbedding(eligibilityText, structuredCriteria) {
        try {
            // Create a comprehensive text representation
            const embeddingText = this.createEmbeddingText(eligibilityText, structuredCriteria);
            // For now, create a simple hash-based embedding
            // In production, you might use a proper embedding model
            return this.createSimpleEmbedding(embeddingText);
        }
        catch (error) {
            console.error('Embedding generation failed:', error);
            return this.createSimpleEmbedding(eligibilityText);
        }
    }
    /**
     * Create text representation for embedding
     */
    createEmbeddingText(eligibilityText, criteria) {
        const parts = [];
        parts.push(eligibilityText);
        if (criteria.inclusion_criteria?.diagnoses) {
            parts.push(criteria.inclusion_criteria.diagnoses.join(' '));
        }
        if (criteria.inclusion_criteria?.biomarkers) {
            parts.push(criteria.inclusion_criteria.biomarkers.map((b) => `${b.name} ${b.required_status}`).join(' '));
        }
        if (criteria.key_indicators) {
            parts.push(criteria.key_indicators.join(' '));
        }
        return parts.join(' ').toLowerCase();
    }
    /**
     * Create simple embedding using text features
     */
    createSimpleEmbedding(text) {
        const features = [
            // Age-related features
            text.includes('age') ? 1 : 0,
            text.includes('years') ? 1 : 0,
            // Gender features
            text.includes('male') || text.includes('female') ? 1 : 0,
            // Performance status features
            text.includes('ecog') || text.includes('performance') ? 1 : 0,
            text.includes('karnofsky') ? 1 : 0,
            // Cancer features
            text.includes('cancer') ? 1 : 0,
            text.includes('carcinoma') ? 1 : 0,
            text.includes('tumor') ? 1 : 0,
            text.includes('stage') ? 1 : 0,
            // Biomarker features
            text.includes('her2') ? 1 : 0,
            text.includes('er') || text.includes('estrogen') ? 1 : 0,
            text.includes('pr') || text.includes('progesterone') ? 1 : 0,
            text.includes('positive') ? 1 : 0,
            text.includes('negative') ? 1 : 0,
            // Lab features
            text.includes('hemoglobin') ? 1 : 0,
            text.includes('creatinine') ? 1 : 0,
            text.includes('glucose') ? 1 : 0,
            // Treatment features
            text.includes('chemotherapy') ? 1 : 0,
            text.includes('radiation') ? 1 : 0,
            text.includes('surgery') ? 1 : 0,
            // Exclusion features
            text.includes('pregnancy') ? 1 : 0,
            text.includes('infection') ? 1 : 0,
            text.includes('liver') ? 1 : 0,
            text.includes('kidney') ? 1 : 0,
            // Text length normalized
            Math.min(text.length / 1000, 1),
            // Word count normalized
            Math.min(text.split(' ').length / 100, 1)
        ];
        // Pad to 128 dimensions
        while (features.length < 128) {
            features.push(0);
        }
        return features.slice(0, 128);
    }
    /**
     * Calculate parsing confidence score
     */
    calculateParsingConfidence(criteria, originalText) {
        let score = 50; // Base score
        // Check if we extracted key components
        if (criteria.inclusion_criteria?.age_range?.min || criteria.inclusion_criteria?.age_range?.max)
            score += 10;
        if (criteria.inclusion_criteria?.gender?.length > 0)
            score += 5;
        if (criteria.inclusion_criteria?.diagnoses?.length > 0)
            score += 15;
        if (criteria.inclusion_criteria?.biomarkers?.length > 0)
            score += 10;
        if (criteria.inclusion_criteria?.lab_values?.length > 0)
            score += 10;
        if (criteria.exclusion_criteria?.conditions?.length > 0)
            score += 5;
        if (criteria.key_indicators?.length > 0)
            score += 5;
        return Math.min(100, score);
    }
    /**
     * Fallback criteria extraction using regex
     */
    fallbackCriteriaExtraction(text) {
        const inclusion_criteria = {
            age_range: this.extractAgeRange(text),
            gender: this.extractGender(text),
            performance_status: this.extractPerformanceStatus(text),
            biomarkers: this.extractBiomarkers(text),
            lab_values: this.extractLabValues(text),
            diagnoses: this.extractDiagnoses(text),
            prior_treatments: [],
            disease_stage: this.extractStaging(text)
        };
        const exclusion_criteria = {
            conditions: this.extractExclusions(text),
            medications: [],
            lab_contraindications: [],
            pregnancy: text.toLowerCase().includes('pregnancy'),
            other_exclusions: []
        };
        return {
            inclusion_criteria,
            exclusion_criteria,
            key_indicators: this.extractKeyIndicators(text)
        };
    }
    extractAgeRange(text) {
        const ageMatch = text.match(/(\d+)\s*(?:to|-)\s*(\d+)\s*years?/i) ||
            text.match(/age[s]?\s*(\d+)[-–](\d+)/i) ||
            text.match(/(\d+)\s*years?\s*(?:to|or)\s*older/i);
        if (ageMatch) {
            return {
                min: parseInt(ageMatch[1]),
                max: ageMatch[2] ? parseInt(ageMatch[2]) : null,
                unit: 'years'
            };
        }
        return { unit: 'years' };
    }
    extractGender(text) {
        const lower = text.toLowerCase();
        if (lower.includes('male') && lower.includes('female'))
            return ['male', 'female'];
        if (lower.includes('male'))
            return ['male'];
        if (lower.includes('female'))
            return ['female'];
        return ['all'];
    }
    extractPerformanceStatus(text) {
        const ecogMatch = text.match(/ecog\s*(?:performance\s*status\s*)?[≤<=]\s*(\d+)/i);
        const karnofsky = text.match(/karnofsky\s*[≥>=]\s*(\d+)/i);
        return {
            ecog: ecogMatch ? [0, parseInt(ecogMatch[1])] : undefined,
            karnofsky: karnofsky ? [parseInt(karnofsky[1]), 100] : undefined
        };
    }
    extractBiomarkers(text) {
        const biomarkers = [];
        // Common biomarkers
        const biomarkerPatterns = [
            { name: 'HER2', pattern: /her2[^a-z]*([+\-]|positive|negative)/i },
            { name: 'ER', pattern: /(?:estrogen receptor|er)[^a-z]*([+\-]|positive|negative)/i },
            { name: 'PR', pattern: /(?:progesterone receptor|pr)[^a-z]*([+\-]|positive|negative)/i },
            { name: 'PD-L1', pattern: /pd-?l1[^a-z]*([+\-]|positive|negative)/i }
        ];
        for (const { name, pattern } of biomarkerPatterns) {
            const match = text.match(pattern);
            if (match) {
                const status = match[1].toLowerCase();
                biomarkers.push({
                    name,
                    required_status: status.includes('+') || status.includes('positive') ? 'positive' : 'negative'
                });
            }
        }
        return biomarkers;
    }
    extractLabValues(text) {
        const labValues = [];
        // Common lab patterns
        const patterns = [
            /hemoglobin\s*[≥>=]\s*([\d.]+)\s*(g\/dl|g\/l)/gi,
            /creatinine\s*[≤<=]\s*([\d.]+)\s*(mg\/dl|μmol\/l)/gi,
            /platelet\s*[≥>=]\s*([\d,]+)\s*\/μl/gi
        ];
        patterns.forEach(pattern => {
            let match;
            while ((match = pattern.exec(text)) !== null) {
                labValues.push({
                    test_name: match[0].split(/[≥>=≤<=]/)[0].trim(),
                    operator: match[0].includes('≥') || match[0].includes('>=') ? '>=' : '<=',
                    value: parseFloat(match[1].replace(',', '')),
                    unit: match[2] || ''
                });
            }
        });
        return labValues;
    }
    extractDiagnoses(text) {
        const diagnoses = [];
        const patterns = [
            /(?:histologically confirmed|diagnosis of|confirmed)\s*([^.]+(?:cancer|carcinoma|tumor|sarcoma|lymphoma|leukemia))/gi,
            /(breast cancer|lung cancer|colorectal cancer|prostate cancer)/gi
        ];
        patterns.forEach(pattern => {
            let match;
            while ((match = pattern.exec(text)) !== null) {
                diagnoses.push(match[1].trim());
            }
        });
        return [...new Set(diagnoses)];
    }
    extractStaging(text) {
        const stages = [];
        const stageMatch = text.match(/stage\s+([IVX]+|[1-4])/gi);
        if (stageMatch) {
            stageMatch.forEach(match => {
                stages.push(match);
            });
        }
        return [...new Set(stages)];
    }
    extractExclusions(text) {
        const exclusions = [];
        // Look for exclusion criteria section
        const exclusionSection = text.match(/exclusion criteria[:\s]*(.*?)(?=inclusion|$)/is);
        if (exclusionSection) {
            const conditions = exclusionSection[1].match(/([^.]+(?:disease|infection|metastases|failure))/gi);
            if (conditions) {
                exclusions.push(...conditions.map(c => c.trim()));
            }
        }
        return [...new Set(exclusions)];
    }
    extractKeyIndicators(text) {
        const indicators = [];
        // Extract the most important criteria
        if (text.includes('HER2'))
            indicators.push('HER2 status');
        if (text.includes('hormone receptor') || text.includes('ER') || text.includes('PR')) {
            indicators.push('hormone receptor status');
        }
        if (text.includes('performance status') || text.includes('ECOG')) {
            indicators.push('performance status');
        }
        if (text.includes('age'))
            indicators.push('age requirement');
        if (text.includes('stage'))
            indicators.push('disease stage');
        return indicators;
    }
    /**
     * Process all trials in database to extract structured criteria
     */
    async processAllTrials() {
        console.log('🔄 Processing all trials for structured criteria extraction...');
        try {
            // Get all trials
            const { data: trials, error } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id, eligibility_criteria, structured_criteria');
            if (error)
                throw error;
            console.log(`📊 Found ${trials?.length || 0} trials to process`);
            let processed = 0;
            let errors = 0;
            for (const trial of trials || []) {
                try {
                    // Skip if already processed
                    if (trial.structured_criteria &&
                        typeof trial.structured_criteria === 'object' &&
                        trial.structured_criteria.trial_embedding) {
                        continue;
                    }
                    const eligibilityText = trial.eligibility_criteria || 'No eligibility criteria available';
                    const structuredCriteria = await this.parseTrialCriteria(trial.nct_id, eligibilityText);
                    // Update trial with structured criteria
                    const { error: updateError } = await supabaseAdmin
                        .from('clinical_trials')
                        .update({
                        structured_criteria: structuredCriteria
                    })
                        .eq('nct_id', trial.nct_id);
                    if (updateError) {
                        console.error(`Error updating trial ${trial.nct_id}:`, updateError);
                        errors++;
                    }
                    else {
                        processed++;
                        if (processed % 10 === 0) {
                            console.log(`✅ Processed ${processed} trials...`);
                        }
                    }
                }
                catch (error) {
                    console.error(`Error processing trial ${trial.nct_id}:`, error);
                    errors++;
                }
            }
            console.log(`🎉 Trial parsing complete: ${processed} processed, ${errors} errors`);
        }
        catch (error) {
            console.error('Error in processAllTrials:', error);
            throw error;
        }
    }
}
export default TrialParsingPipeline;
