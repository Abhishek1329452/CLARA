#!/usr/bin/env tsx
import { TrialParsingPipeline } from './trialParsingPipeline.js';
import { EMRNormalizationPipeline } from './emrNormalizationPipeline.js';
import { AdvancedMatchingAlgorithm } from './advancedMatchingAlgorithm.js';
import { supabase } from '../config/supabase.js';
import MedicalEntityExtractor from './medicalEntityExtractor.js';
import EnhancedOCRService from './enhancedOCRService.js';
export class PipelineOrchestrator {
    trialParser;
    emrNormalizer;
    matchingAlgorithm;
    constructor() {
        this.trialParser = new TrialParsingPipeline();
        this.emrNormalizer = new EMRNormalizationPipeline();
        this.matchingAlgorithm = new AdvancedMatchingAlgorithm();
    }
    async processPatientAndMatch(patientFiles, fhirData, options = {}) {
        const startTime = Date.now();
        const stagesCompleted = [];
        const errorsEncountered = [];
        const processingOptions = {
            max_trials: options.max_trials || 50,
            similarity_threshold: options.similarity_threshold || 0.6,
            include_low_confidence_matches: options.include_low_confidence_matches || false,
            process_all_trial_types: options.process_all_trial_types || true,
            ...options
        };
        try {
            console.log('🚀 Starting End-to-End Pipeline Processing');
            console.log('===============================================');
            // Stage 1: OCR and Entity Extraction
            console.log('\n📄 Stage 1: OCR and Medical Entity Extraction');
            const ocrResults = [];
            const extractedEntities = { entities: [] };
            for (const file of patientFiles) {
                try {
                    console.log(`Processing file: ${file.fileName}`);
                    // OCR processing
                    const ocrResult = await EnhancedOCRService.processFileFromBuffer(file.buffer, file.fileName, file.mimeType);
                    ocrResults.push(ocrResult);
                    // Entity extraction
                    const entities = await MedicalEntityExtractor.extractEntities(ocrResult.text);
                    if (entities) {
                        extractedEntities.entities.push(entities);
                    }
                    else {
                        console.warn(`No entities extracted from ${file.fileName}`);
                        extractedEntities.entities.push({
                            demographics: { age: null, gender: null },
                            clinical_status: { primary_diagnosis: '', disease_stage: '', ecog_score: null },
                            biomarkers: [],
                            lab_results: [],
                            medications: [],
                            medical_history: [],
                            extraction_confidence: 0
                        });
                    }
                    console.log(`✅ Processed ${file.fileName}: ${ocrResult.text.length} characters extracted`);
                }
                catch (error) {
                    console.error(`❌ Error processing ${file.fileName}:`, error);
                    errorsEncountered.push(`OCR error for ${file.fileName}: ${error.message}`);
                }
            }
            if (ocrResults.length === 0) {
                throw new Error('No files could be processed successfully');
            }
            stagesCompleted.push('ocr_and_extraction');
            // Stage 2: Patient Profile Normalization
            console.log('\n🔬 Stage 2: Patient Profile Normalization');
            // Combine all extracted entities
            const combinedEntities = this.combineExtractedEntities(extractedEntities.entities);
            const patientProfile = await this.emrNormalizer.normalizePatientProfile(`PATIENT-${Date.now()}`, combinedEntities, fhirData, ocrResults.map(r => r.text).join('\n\n'));
            console.log(`✅ Patient profile normalized: ${patientProfile.patient_id}`);
            console.log(`   Demographics: Age ${patientProfile.demographics.age}, Gender ${patientProfile.demographics.gender}`);
            console.log(`   Biomarkers: ${patientProfile.biomarker_profile?.markers.length || 0} found`);
            console.log(`   Lab values: ${patientProfile.laboratory_profile?.normalized_values.length || 0} normalized`);
            stagesCompleted.push('patient_normalization');
            // Stage 3: Trial Data Preparation
            console.log('\n🏥 Stage 3: Trial Data Preparation');
            const trialsData = await this.loadAndProcessTrials(processingOptions);
            console.log(`✅ Loaded and processed ${trialsData.length} trials`);
            stagesCompleted.push('trial_preparation');
            // Stage 4: Advanced Matching
            console.log('\n🎯 Stage 4: Advanced Trial Matching');
            const matchingResults = await this.matchingAlgorithm.matchPatientToTrials(patientProfile, trialsData);
            console.log(`✅ Matching completed: ${matchingResults.matching_trials.length} matches found`);
            console.log(`   Highly Eligible: ${matchingResults.matching_trials.filter(m => m.eligibility_status === 'highly_eligible').length}`);
            console.log(`   Eligible: ${matchingResults.matching_trials.filter(m => m.eligibility_status === 'eligible').length}`);
            console.log(`   Potentially Eligible: ${matchingResults.matching_trials.filter(m => m.eligibility_status === 'potentially_eligible').length}`);
            stagesCompleted.push('advanced_matching');
            // Stage 5: Results Optimization
            console.log('\n⚡ Stage 5: Results Optimization');
            const optimizedResults = this.optimizeMatchingResults(matchingResults, processingOptions);
            console.log(`✅ Results optimized: ${optimizedResults.matching_trials.length} final matches`);
            stagesCompleted.push('results_optimization');
            const totalProcessingTime = Date.now() - startTime;
            console.log(`\n🎉 Pipeline completed successfully in ${totalProcessingTime}ms`);
            return {
                success: true,
                patient_profile: patientProfile,
                matching_results: optimizedResults,
                processed_trials: trialsData.length,
                processing_metadata: {
                    pipeline_version: '2.0.0',
                    total_processing_time_ms: totalProcessingTime,
                    stages_completed: stagesCompleted,
                    errors_encountered: errorsEncountered,
                    generated_timestamp: new Date().toISOString()
                }
            };
        }
        catch (error) {
            console.error('❌ Pipeline processing failed:', error);
            errorsEncountered.push(`Pipeline error: ${error.message}`);
            return {
                success: false,
                patient_profile: null,
                matching_results: null,
                processed_trials: 0,
                processing_metadata: {
                    pipeline_version: '2.0.0',
                    total_processing_time_ms: Date.now() - startTime,
                    stages_completed: stagesCompleted,
                    errors_encountered: errorsEncountered,
                    generated_timestamp: new Date().toISOString()
                }
            };
        }
    }
    combineExtractedEntities(entitiesArray) {
        if (!entitiesArray || entitiesArray.length === 0) {
            return {
                demographics: { age: null, gender: null },
                clinical_status: { primary_diagnosis: '', disease_stage: '', ecog_score: null },
                biomarkers: [],
                lab_results: [],
                medications: [],
                medical_history: [],
                extraction_confidence: 70
            };
        }
        const combined = {
            demographics: { age: null, gender: null },
            clinical_status: { primary_diagnosis: '', disease_stage: '', ecog_score: null },
            biomarkers: [],
            lab_results: [],
            medications: [],
            medical_history: [],
            extraction_confidence: 0
        };
        let totalConfidence = 0;
        let entityCount = 0;
        for (const entities of entitiesArray) {
            if (entities.demographics?.age && !combined.demographics.age) {
                combined.demographics.age = entities.demographics.age;
            }
            if (entities.demographics?.gender && !combined.demographics.gender) {
                combined.demographics.gender = entities.demographics.gender;
            }
            if (entities.clinical_status?.primary_diagnosis && !combined.clinical_status.primary_diagnosis) {
                combined.clinical_status.primary_diagnosis = entities.clinical_status.primary_diagnosis;
            }
            if (entities.clinical_status?.disease_stage && !combined.clinical_status.disease_stage) {
                combined.clinical_status.disease_stage = entities.clinical_status.disease_stage;
            }
            if (entities.clinical_status?.ecog_score && !combined.clinical_status.ecog_score) {
                combined.clinical_status.ecog_score = entities.clinical_status.ecog_score;
            }
            // Combine arrays, avoiding duplicates
            if (entities.biomarkers) {
                for (const biomarker of entities.biomarkers) {
                    if (!combined.biomarkers.find(b => b.name === biomarker.name)) {
                        combined.biomarkers.push(biomarker);
                    }
                }
            }
            if (entities.lab_results) {
                for (const lab of entities.lab_results) {
                    if (!combined.lab_results.find(l => l.test_name === lab.test_name)) {
                        combined.lab_results.push(lab);
                    }
                }
            }
            if (entities.medications) {
                for (const med of entities.medications) {
                    if (!combined.medications.find(m => m.name === med.name)) {
                        combined.medications.push(med);
                    }
                }
            }
            if (entities.medical_history) {
                combined.medical_history = [...combined.medical_history, ...entities.medical_history];
            }
            if (entities.extraction_confidence) {
                totalConfidence += entities.extraction_confidence;
                entityCount++;
            }
        }
        combined.extraction_confidence = entityCount > 0 ? totalConfidence / entityCount : 70;
        return combined;
    }
    async loadAndProcessTrials(options) {
        try {
            // Load trials from database
            const { data: trials, error } = await supabase
                .from('clinical_trials')
                .select('*')
                .limit(options.max_trials);
            if (error) {
                console.error('Error loading trials:', error);
                throw new Error(`Failed to load trials: ${error.message}`);
            }
            if (!trials || trials.length === 0) {
                throw new Error('No trials found in database');
            }
            console.log(`📊 Processing ${trials.length} trials with structured criteria...`);
            const processedTrials = [];
            for (const trial of trials) {
                try {
                    // Parse trial criteria using our pipeline
                    const eligibilityCriteria = trial.eligibility_criteria ||
                        trial.inclusion_criteria ||
                        trial.criteria ||
                        'No criteria available';
                    const structuredCriteria = await this.trialParser.parseTrialCriteria(trial.nct_id, trial.title || trial.brief_title || 'Untitled Trial', eligibilityCriteria);
                    processedTrials.push({
                        trial_data: trial,
                        structured_criteria: structuredCriteria
                    });
                }
                catch (error) {
                    console.warn(`Warning: Could not process trial ${trial.nct_id}:`, error.message);
                    // Continue with other trials
                }
            }
            console.log(`✅ Successfully processed ${processedTrials.length} trials with structured criteria`);
            return processedTrials;
        }
        catch (error) {
            console.error('Error in loadAndProcessTrials:', error);
            throw error;
        }
    }
    optimizeMatchingResults(results, options) {
        let optimizedMatches = [...results.matching_trials];
        // Filter by confidence if specified
        if (!options.include_low_confidence_matches) {
            optimizedMatches = optimizedMatches.filter(match => match.confidence_percentage >= 70);
        }
        // Sort by match score and recommendation priority
        optimizedMatches.sort((a, b) => {
            // Primary sort: recommendation priority
            const priorityWeight = { high: 3, medium: 2, low: 1 };
            const priorityDiff = priorityWeight[b.recommendation_priority] - priorityWeight[a.recommendation_priority];
            if (priorityDiff !== 0)
                return priorityDiff;
            // Secondary sort: match score
            return b.final_match_score - a.final_match_score;
        });
        // Limit results to reasonable number
        optimizedMatches = optimizedMatches.slice(0, 20);
        return {
            ...results,
            matching_trials: optimizedMatches
        };
    }
    // Helper method for testing individual components
    async testPipelineComponents() {
        console.log('🧪 Testing Pipeline Components');
        console.log('==============================');
        try {
            // Test 1: Trial Parser
            console.log('\n📋 Testing Trial Parsing Pipeline...');
            const sampleCriteria = `
        Inclusion Criteria:
        - Age 18-65 years
        - ER positive breast cancer
        - ECOG performance status 0-1
        - Adequate bone marrow function (hemoglobin ≥ 10 g/dL)
      `;
            const parsedTrial = await this.trialParser.parseTrialCriteria('TEST001', 'Test Trial', sampleCriteria);
            console.log('✅ Trial parsing successful');
            // Test 2: EMR Normalizer
            console.log('\n🔬 Testing EMR Normalization Pipeline...');
            const sampleEntities = {
                demographics: { age: 45, gender: 'female' },
                clinical_status: { primary_diagnosis: 'Breast Cancer', disease_stage: 'Stage II' },
                biomarkers: [{ name: 'ER', result: 'Positive', positive: true }],
                lab_results: [{ test_name: 'Hemoglobin', value: 12.5, unit: 'g/dL', status: 'normal' }],
                medications: [],
                medical_history: [],
                extraction_confidence: 85
            };
            const normalizedProfile = await this.emrNormalizer.normalizePatientProfile(sampleEntities, null, 'Sample clinical notes');
            console.log('✅ EMR normalization successful');
            // Test 3: Matching Algorithm
            console.log('\n🎯 Testing Advanced Matching Algorithm...');
            const testTrials = [{ trial_data: { nct_id: 'TEST001', title: 'Test Trial' }, structured_criteria: parsedTrial }];
            const matchingResults = await this.matchingAlgorithm.matchPatientToTrials(normalizedProfile, testTrials);
            console.log('✅ Matching algorithm successful');
            console.log('\n🎉 All pipeline components tested successfully!');
        }
        catch (error) {
            console.error('❌ Component testing failed:', error);
            throw error;
        }
    }
}
export default PipelineOrchestrator;
