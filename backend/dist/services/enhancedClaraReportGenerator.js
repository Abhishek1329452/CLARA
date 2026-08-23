import { GoogleGenerativeAI } from '@google/generative-ai';
import { SimpleOCRService } from './simpleOCRService.js';
import MedicalEntityExtractor from './medicalEntityExtractor.js';
import TrialMatchingService from './trialMatchingService.js';
import fs from 'fs';
import path from 'path';
export class EnhancedClaraReportGenerator {
    gemini;
    model;
    constructor() {
        if (!process.env.GEMINI_API_KEY) {
            throw new Error('GEMINI_API_KEY is required for CLARA report generation');
        }
        this.gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.model = this.gemini.getGenerativeModel({
            model: 'gemini-1.5-flash',
            generationConfig: {
                temperature: 0.2,
                topK: 1,
                topP: 0.9,
                maxOutputTokens: 4096,
            }
        });
    }
    async generateReportFromFiles(filePaths, patientId) {
        console.log('🔬 Generating Enhanced CLARA Report...');
        console.log(`📁 Processing ${filePaths.length} files`);
        try {
            // Step 1: Extract text from all files
            const extractionResults = await this.extractTextFromFiles(filePaths);
            // Step 2: Check if we have any successful extractions
            const successfulExtractions = extractionResults.filter(r => r.extraction_success);
            if (successfulExtractions.length === 0) {
                console.log('⚠️ No successful text extractions found');
                return this.generateFailureReport(extractionResults, patientId);
            }
            // Step 3: Combine extracted text
            const combinedText = successfulExtractions
                .map(r => r.extracted_text)
                .join('\n\n--- DOCUMENT SEPARATOR ---\n\n');
            console.log(`📄 Successfully extracted ${combinedText.length} characters total`);
            // Step 4: Extract medical entities
            console.log('🧠 Extracting medical entities...');
            const medicalEntities = await MedicalEntityExtractor.extractEntities(combinedText);
            // Step 5: Generate patient profile for trial matching
            console.log('👤 Creating patient trial profile...');
            const patientProfile = await TrialMatchingService.createPatientProfile(medicalEntities);
            // Step 6: Find matching clinical trials
            console.log('🔍 Finding matching clinical trials...');
            const trialMatches = await this.findMatchingTrials(patientProfile);
            // Step 7: Generate AI insights and analysis
            console.log('🤖 Generating AI insights...');
            const aiInsights = await this.generateAIInsights(combinedText, medicalEntities, trialMatches);
            // Step 8: Compile final report
            const report = await this.compileReport(medicalEntities, patientProfile, trialMatches, aiInsights, extractionResults, patientId);
            console.log('✅ Enhanced CLARA Report generated successfully');
            return report;
        }
        catch (error) {
            console.error('❌ Error generating CLARA report:', error.message);
            throw error;
        }
    }
    async extractTextFromFiles(filePaths) {
        const results = [];
        for (const filePath of filePaths) {
            const filename = path.basename(filePath);
            console.log(`📄 Processing: ${filename}`);
            try {
                const fileExtension = path.extname(filePath).toLowerCase();
                let extractionResult;
                if (fileExtension === '.pdf') {
                    extractionResult = await SimpleOCRService.extractFromPDF(filePath);
                }
                else if (['.png', '.jpg', '.jpeg', '.bmp', '.gif'].includes(fileExtension)) {
                    extractionResult = await SimpleOCRService.extractFromImage(filePath);
                }
                else {
                    // Try to read as text file
                    const text = fs.readFileSync(filePath, 'utf-8');
                    extractionResult = {
                        text,
                        success: true,
                        processing_method: 'text_file',
                        confidence: 100,
                        character_count: text.length
                    };
                }
                results.push({
                    filename,
                    extraction_success: extractionResult.success || false,
                    method_used: extractionResult.processing_method || 'unknown',
                    character_count: extractionResult.character_count || 0,
                    extracted_text: extractionResult.text || '',
                    confidence: extractionResult.confidence || 0,
                    error: extractionResult.error
                });
            }
            catch (error) {
                console.error(`❌ Failed to process ${filename}:`, error.message);
                results.push({
                    filename,
                    extraction_success: false,
                    method_used: 'error',
                    character_count: 0,
                    extracted_text: '',
                    confidence: 0,
                    error: error.message
                });
            }
        }
        return results;
    }
    async findMatchingTrials(patientProfile) {
        try {
            // Use the existing trial matching service
            const matches = await TrialMatchingService.findMatchingTrials(patientProfile, 10);
            console.log(`🎯 Found ${matches.length} potential trial matches`);
            return matches;
        }
        catch (error) {
            console.warn('⚠️ Trial matching failed:', error.message);
            return [];
        }
    }
    async generateAIInsights(combinedText, medicalEntities, trialMatches) {
        try {
            const prompt = `Analyze this medical data and provide clinical insights:

PATIENT DATA:
${combinedText.substring(0, 3000)}

EXTRACTED ENTITIES:
- Conditions: ${medicalEntities.conditions.join(', ')}
- Medications: ${medicalEntities.medications.join(', ')}
- Biomarkers: ${Object.entries(medicalEntities.biomarkers).map(([k, v]) => `${k}: ${v}`).join(', ')}
- Lab Values: ${Object.entries(medicalEntities.labValues).map(([k, v]) => `${k}: ${v}`).join(', ')}

MATCHING TRIALS: ${trialMatches.length} trials found

Please provide a JSON response with:
{
  "treatment_recommendations": ["recommendation1", "recommendation2"],
  "clinical_significance": "overall assessment",
  "next_steps": ["step1", "step2"],
  "risk_factors": ["factor1", "factor2"],
  "prognostic_indicators": ["indicator1", "indicator2"]
}

Focus on actionable insights for oncology treatment planning.`;
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            try {
                return JSON.parse(text.replace(/```json\n?|\n?```/g, ''));
            }
            catch {
                // Fallback if JSON parsing fails
                return {
                    treatment_recommendations: ['Consult with oncology team for treatment planning'],
                    clinical_significance: 'Medical record analysis completed. Professional review recommended.',
                    next_steps: ['Schedule follow-up appointment', 'Discuss treatment options'],
                    risk_factors: ['Patient-specific factors require clinical evaluation'],
                    prognostic_indicators: ['Detailed prognostic assessment pending clinical review']
                };
            }
        }
        catch (error) {
            console.warn('⚠️ AI insights generation failed:', error.message);
            return {
                treatment_recommendations: [],
                clinical_significance: 'AI analysis unavailable',
                next_steps: [],
                risk_factors: [],
                prognostic_indicators: []
            };
        }
    }
    async compileReport(medicalEntities, patientProfile, trialMatches, aiInsights, extractionResults, patientId) {
        const reportId = `clara-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        return {
            id: reportId,
            patient_summary: {
                demographics: {
                    age: patientProfile.demographics?.age || null,
                    gender: patientProfile.demographics?.gender || null,
                    ethnicity: patientProfile.demographics?.ethnicity || null
                },
                primary_diagnosis: patientProfile.conditions?.[0] || 'Diagnosis pending review',
                cancer_stage: patientProfile.cancerStage || null,
                key_biomarkers: Object.entries(medicalEntities.biomarkers).map(([name, result]) => ({
                    name,
                    result: result.toString(),
                    clinical_significance: 'Requires clinical interpretation',
                    positive: result.toString().toLowerCase().includes('positive')
                })),
                performance_status: patientProfile.performanceStatus || null
            },
            clinical_assessment: {
                current_condition: patientProfile.conditions?.join(', ') || 'Under evaluation',
                disease_progression: null,
                prognosis_factors: aiInsights.prognostic_indicators || [],
                treatment_response: null,
                metastases_present: null
            },
            laboratory_analysis: {
                key_findings: Object.entries(medicalEntities.labValues || {})
                    .map(([test, value]) => `${test}: ${value}`)
                    .slice(0, 10),
                abnormal_values: Object.entries(medicalEntities.labValues || {}).map(([test, result]) => ({
                    test,
                    result: result.toString(),
                    significance: 'Clinical correlation recommended'
                })),
                biomarker_profile: Object.entries(medicalEntities.biomarkers || {}).map(([marker, status]) => ({
                    marker,
                    status: status.toString(),
                    therapeutic_implications: 'Consult oncology for targeted therapy options'
                }))
            },
            trial_recommendations: {
                matching_trials: trialMatches.slice(0, 5).map(match => ({
                    nct_id: match.nctId,
                    title: match.title,
                    phase: match.phase || 'Unknown',
                    status: match.status || 'Unknown',
                    match_score: Math.round(match.matchScore * 100),
                    match_reasons: match.matchingCriteria || [],
                    location: match.location || 'Multiple locations',
                    sponsor: match.sponsor || 'Various sponsors',
                    eligibility_summary: match.eligibilityCriteria || 'See full protocol',
                    primary_endpoint: match.primaryEndpoint || 'Not specified',
                    target_conditions: match.conditions || [],
                    required_biomarkers: match.biomarkers || []
                })),
                total_matches: trialMatches.length,
                search_criteria: patientProfile.conditions || []
            },
            ai_insights: aiInsights,
            extraction_metadata: {
                processing_method: 'Enhanced OCR + AI Analysis',
                confidence_score: Math.round(extractionResults.reduce((sum, r) => sum + (r.confidence || 0), 0) /
                    Math.max(extractionResults.length, 1)),
                files_processed: extractionResults,
                timestamp: new Date().toISOString(),
                limitations: [
                    'AI-generated insights require clinical validation',
                    'Trial matching based on available data only',
                    'Not a substitute for professional medical advice'
                ],
                success: extractionResults.some(r => r.extraction_success)
            }
        };
    }
    generateFailureReport(extractionResults, patientId) {
        const reportId = `clara-failed-${Date.now()}`;
        return {
            id: reportId,
            patient_summary: {
                demographics: { age: null, gender: null },
                primary_diagnosis: 'Unable to extract patient data',
                cancer_stage: null,
                key_biomarkers: [],
                performance_status: null
            },
            clinical_assessment: {
                current_condition: 'Data extraction failed',
                disease_progression: null,
                prognosis_factors: [],
                treatment_response: null,
                metastases_present: null
            },
            laboratory_analysis: {
                key_findings: [],
                abnormal_values: [],
                biomarker_profile: []
            },
            trial_recommendations: {
                matching_trials: [],
                total_matches: 0,
                search_criteria: []
            },
            ai_insights: {
                treatment_recommendations: [
                    'Please upload text-based PDF or individual image files',
                    'Ensure medical documents are clearly readable',
                    'Consider using structured data formats when possible'
                ],
                clinical_significance: 'Unable to analyze due to extraction failure',
                next_steps: [
                    'Upload alternative file formats',
                    'Ensure documents are not password protected',
                    'Contact support if issues persist'
                ],
                risk_factors: [],
                prognostic_indicators: []
            },
            extraction_metadata: {
                processing_method: 'Failed OCR Processing',
                confidence_score: 0,
                files_processed: extractionResults,
                timestamp: new Date().toISOString(),
                limitations: [
                    'Text extraction failed for all uploaded files',
                    'Image-based PDFs require OCR dependencies',
                    'System ready for alternative file formats'
                ],
                success: false
            }
        };
    }
}
export default EnhancedClaraReportGenerator;
