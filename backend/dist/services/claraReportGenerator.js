import { GoogleGenerativeAI } from '@google/generative-ai';
import MatchingEngine from './matchingEngine.js';
import { Biomarker } from '../models/index.js';
import { getTrialByNctId } from './supabaseAdmin.js';
import OCRService from './ocrService.js';
import MedicalEntityExtractor from './medicalEntityExtractor.js';
import TrialMatchingService from './trialMatchingService.js';
import EnhancedTrialMatcher from './enhancedTrialMatcher.js';
export class ClaraReportGenerator {
    gemini;
    model;
    constructor() {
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
    /**
     * Generate comprehensive CLARA report from uploaded files using OCR and AI analysis
     */
    async generateClaraReportFromFiles(filePaths, patientId) {
        try {
            console.log('🔬 Generating CLARA report from uploaded files...');
            // Step 1: Extract text from files using OCR
            const extractedTexts = [];
            const ocrResults = [];
            for (const filePath of filePaths) {
                try {
                    const ocrResult = await OCRService.processFile(filePath);
                    extractedTexts.push(ocrResult.text);
                    ocrResults.push(ocrResult);
                    console.log(`✅ Extracted text from ${filePath} (${ocrResult.confidence}% confidence)`);
                }
                catch (error) {
                    console.error(`❌ Failed to extract text from ${filePath}:`, error);
                }
            }
            if (extractedTexts.length === 0) {
                console.log('⚠️ No text extracted from files. Attempting alternative processing...');
                // Try to get at least basic file information
                const fileInfo = filePaths.map((path, index) => ({
                    filename: path.split('/').pop() || `file_${index}`,
                    index: index + 1
                }));
                // Generate a template report indicating extraction failed
                return this.generateExtractionFailedReport(fileInfo, patientId);
            }
            // Step 2: Process documents individually to identify separate patients
            console.log('🧠 Processing documents individually for patient identification...');
            let patientTextToProcess = '';
            let fileMetadata = [];
            let patientIdentifiers = null;
            if (extractedTexts.length === 1) {
                // Single document - process directly
                patientTextToProcess = extractedTexts[0];
                fileMetadata = [{ filename: filePaths[0].split('/').pop(), text: extractedTexts[0] }];
            }
            else {
                // Multiple documents - combine all text
                console.log('📋 Multiple documents detected, combining all text...');
                patientTextToProcess = extractedTexts.join('\n\n--- DOCUMENT SEPARATOR ---\n\n');
                fileMetadata = extractedTexts.map((text, index) => ({
                    filename: filePaths[index].split('/').pop(),
                    text: text
                }));
            }
            // Extract medical entities from processed text
            console.log('🧠 Extracting medical entities...');
            const extractedEntities = await MedicalEntityExtractor.extractEntities(patientTextToProcess);
            // Step 3: Create patient profile for trial matching
            console.log('👤 Creating patient trial profile...');
            const patientProfile = await TrialMatchingService.createPatientProfile(extractedEntities);
            // Step 4: Find matching clinical trials using enhanced matcher
            console.log('🔍 Finding matching clinical trials with enhanced algorithm...');
            const enhancedMatches = await EnhancedTrialMatcher.findEnhancedMatches(extractedEntities, 8);
            // Convert to original format for compatibility
            const trialMatches = enhancedMatches.map(match => ({
                trial: {
                    nct_id: match.trial.nct_id,
                    title: match.trial.title,
                    phase: match.trial.phase,
                    status: match.trial.status,
                    condition: match.trial.condition
                },
                overall_match_score: match.match_score,
                eligibility_status: match.eligibility_status,
                met_criteria: match.matched_criteria.map(c => ({ criterion: c })),
                unmet_criteria: match.unmatched_criteria.map(c => ({ criterion: c })),
                ai_explanation: match.ai_explanation
            }));
            // Step 5: Generate comprehensive analysis
            console.log('📊 Generating comprehensive analysis...');
            const comprehensiveAnalysis = await this.generateComprehensiveAnalysis(extractedEntities, patientProfile, trialMatches);
            // Step 6: Compile final CLARA report
            const claraReport = await this.compileFinalReportFromExtraction(extractedEntities, patientProfile, trialMatches, comprehensiveAnalysis, ocrResults);
            // Add file processing metadata
            claraReport.report_metadata.files_processed = fileMetadata;
            claraReport.report_metadata.processing_notes = fileMetadata.length > 1 && !patientIdentifiers?.samePatient
                ? 'Multiple patient documents detected. Report generated from most comprehensive document.'
                : fileMetadata.length > 1
                    ? 'Multiple documents from same patient combined for comprehensive analysis.'
                    : 'Single document processed.';
            console.log('✅ CLARA report generated successfully from uploaded files');
            return claraReport;
        }
        catch (error) {
            console.error('Error generating CLARA report from files:', error);
            throw new Error(`Failed to generate CLARA report: ${error.message}`);
        }
    }
    /**
     * Generate comprehensive CLARA report from medical data (legacy method)
     */
    async generateClaraReport(medicalData, patientId) {
        try {
            console.log('🔬 Generating CLARA report...');
            // Step 1: Analyze medical data and generate clinical insights
            const clinicalAnalysis = await this.analyzeMedicalData(medicalData);
            // Step 2: Find relevant biomarkers and their significance
            const biomarkerAnalysis = await this.analyzeBiomarkers(medicalData.biomarkers);
            // Step 3: Find matching clinical trials
            const trialMatches = await this.findMatchingTrials(medicalData, patientId);
            // Step 4: Generate risk assessment
            const riskAssessment = await this.assessRisk(medicalData, clinicalAnalysis);
            // Step 5: Generate treatment recommendations
            const treatmentRecommendations = await this.generateTreatmentRecommendations(medicalData, clinicalAnalysis, biomarkerAnalysis);
            // Step 6: Compile final report
            const claraReport = await this.compileFinalReport(medicalData, clinicalAnalysis, biomarkerAnalysis, trialMatches, riskAssessment, treatmentRecommendations);
            console.log('✅ CLARA report generated successfully');
            return claraReport;
        }
        catch (error) {
            console.error('Error generating CLARA report:', error);
            throw new Error(`Failed to generate CLARA report: ${error.message}`);
        }
    }
    /**
     * Analyze medical data using AI to extract clinical insights
     */
    async analyzeMedicalData(medicalData) {
        const prompt = `
You are a leading oncologist and medical AI specialist. Analyze the following patient's medical data and provide comprehensive clinical insights.

PATIENT MEDICAL DATA:
${JSON.stringify(medicalData, null, 2)}

Provide your analysis in the following JSON format:
{
  "primary_diagnosis_assessment": "detailed assessment of the primary condition",
  "disease_stage_analysis": "analysis of disease staging and progression",
  "prognosis_factors": ["factor1", "factor2", "factor3"],
  "key_clinical_findings": ["finding1", "finding2", "finding3"],
  "treatment_response_indicators": "assessment of current treatment response",
  "disease_progression_status": "stable|progressing|responding|unknown",
  "clinical_significance": "overall clinical significance summary",
  "urgent_concerns": ["concern1", "concern2"] or [],
  "positive_indicators": ["indicator1", "indicator2"]
}

Return only valid JSON:`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const analysisText = response.text();
            const cleanedText = analysisText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            return JSON.parse(cleanedText);
        }
        catch (error) {
            console.error('Error in clinical analysis:', error);
            return this.getDefaultClinicalAnalysis(medicalData);
        }
    }
    /**
     * Analyze biomarkers and their clinical significance
     */
    async analyzeBiomarkers(biomarkers) {
        if (!biomarkers || biomarkers.length === 0) {
            return {
                significant_biomarkers: [],
                therapeutic_targets: [],
                prognostic_indicators: [],
                recommendations: ['Additional biomarker testing may be beneficial']
            };
        }
        // Get biomarker information from database
        const biomarkerNames = biomarkers.map(b => b.name.toLowerCase());
        const dbBiomarkers = await Biomarker.findAll({
            where: {
                name: {
                    [require('sequelize').Op.iLike]: {
                        [require('sequelize').Op.any]: biomarkerNames
                    }
                }
            }
        });
        const analysis = {
            significant_biomarkers: [],
            therapeutic_targets: [],
            prognostic_indicators: [],
            recommendations: []
        };
        for (const biomarker of biomarkers) {
            const dbBiomarker = dbBiomarkers.find(db => db.name.toLowerCase() === biomarker.name.toLowerCase());
            if (dbBiomarker) {
                analysis.significant_biomarkers.push({
                    name: biomarker.name,
                    result: biomarker.result,
                    clinical_significance: dbBiomarker.clinical_significance,
                    therapeutic_targets: dbBiomarker.therapeutic_targets
                });
                if (dbBiomarker.therapeutic_targets.length > 0) {
                    analysis.therapeutic_targets.push(...dbBiomarker.therapeutic_targets);
                }
            }
        }
        return analysis;
    }
    /**
     * Find matching clinical trials based on medical data
     */
    async findMatchingTrials(medicalData, patientId) {
        if (!medicalData.diagnoses || medicalData.diagnoses.length === 0) {
            return {
                matching_trials: [],
                overall_eligibility: 'uncertain',
                eligibility_barriers: ['No clear diagnosis available for matching'],
                recommendations: ['Complete diagnostic workup recommended before trial matching']
            };
        }
        try {
            // Convert medical data to Patient format expected by MatchingEngine
            const patientData = {
                id: patientId || 'temp-id',
                demographics: {
                    age: medicalData.patient_info.age || 50,
                    gender: medicalData.patient_info.gender || 'other',
                    date_of_birth: null
                },
                medical_history: {
                    conditions: medicalData.diagnoses.map(d => ({
                        name: d.condition,
                        status: 'active',
                        diagnosed_date: d.date_diagnosed || null
                    })),
                    performance_status: medicalData.performance_status ? {
                        ecog_score: medicalData.performance_status.ecog,
                        karnofsky_score: medicalData.performance_status.karnofsky
                    } : null,
                    prior_treatments: medicalData.treatment_history.map(t => ({
                        treatment: t.treatment_type,
                        start_date: t.start_date || null,
                        end_date: t.end_date || null,
                        response: t.response || null
                    }))
                },
                lab_results: medicalData.laboratory_results.map(lab => ({
                    test_name: lab.test_name,
                    value: lab.result,
                    unit: lab.unit || '',
                    date: lab.test_date || null
                })),
                biomarkers: medicalData.biomarkers.map(b => ({
                    name: b.name,
                    result: b.result,
                    positive: b.positive || false
                }))
            };
            // Use the matching engine to find matches
            const trialMatches = await MatchingEngine.findMatchingTrials(patientData, 5, 0.3);
            // Format for CLARA report - need to get trial details for each match
            const formattedMatches = await Promise.all(trialMatches.slice(0, 5).map(async (match) => {
                // Get trial details from database or API
                const trial = await this.getTrialDetails(match.trial_id);
                return {
                    nct_id: trial?.nct_id || match.trial_id,
                    title: trial?.title || 'Trial details not available',
                    phase: trial?.phase || 'Unknown',
                    eligibility_score: Math.round(match.confidence_score * 100),
                    key_requirements: match.matching_criteria.map(c => c.criterion),
                    potential_benefits: trial ? this.extractTrialBenefits(trial) : ['Close medical monitoring and care'],
                    eligibility_status: match.recommendation
                };
            }));
            return {
                matching_trials: formattedMatches,
                overall_eligibility: this.determineOverallEligibilityFromMatches(trialMatches),
                eligibility_barriers: this.extractEligibilityBarriersFromMatches(trialMatches),
                recommendations: this.generateTrialRecommendationsFromMatches(trialMatches)
            };
        }
        catch (error) {
            console.error('Error finding matching trials:', error);
            return {
                matching_trials: [],
                overall_eligibility: 'uncertain',
                eligibility_barriers: ['Unable to assess trial eligibility at this time'],
                recommendations: ['Consult with oncologist for clinical trial options']
            };
        }
    }
    /**
     * Assess patient risk based on medical data
     */
    async assessRisk(medicalData, clinicalAnalysis) {
        const risks = [];
        let overallRisk = 'moderate';
        // Analyze lab values for risk indicators
        for (const lab of medicalData.laboratory_results) {
            if (lab.status === 'critical' || lab.status === 'abnormal') {
                risks.push(`Abnormal ${lab.test_name}: ${lab.result} ${lab.unit || ''}`);
            }
        }
        // Analyze biomarkers for risk
        for (const biomarker of medicalData.biomarkers) {
            if (biomarker.positive && ['BRCA1', 'BRCA2', 'TP53'].includes(biomarker.name)) {
                risks.push(`High-risk genetic mutation: ${biomarker.name}`);
                overallRisk = 'high';
            }
        }
        // Analyze diagnoses for risk
        for (const diagnosis of medicalData.diagnoses) {
            if (diagnosis.stage && ['IV', '4', 'metastatic'].some(s => diagnosis.stage.toLowerCase().includes(s))) {
                risks.push('Advanced disease stage');
                overallRisk = 'high';
            }
        }
        // Consider performance status
        if (medicalData.performance_status) {
            if (medicalData.performance_status.ecog && medicalData.performance_status.ecog >= 3) {
                risks.push('Poor performance status (ECOG ≥3)');
                overallRisk = 'high';
            }
        }
        return {
            overall_risk: overallRisk,
            specific_risks: risks,
            monitoring_recommendations: this.generateMonitoringRecommendations(risks, medicalData)
        };
    }
    /**
     * Generate treatment recommendations
     */
    async generateTreatmentRecommendations(medicalData, clinicalAnalysis, biomarkerAnalysis) {
        const prompt = `
As a leading oncologist, provide treatment recommendations based on this patient's medical profile:

PATIENT DATA SUMMARY:
Primary Diagnosis: ${medicalData.diagnoses[0]?.condition || 'Unknown'}
Current Medications: ${medicalData.medications.map(m => m.name).join(', ') || 'None listed'}
Biomarkers: ${medicalData.biomarkers.map(b => `${b.name}: ${b.result}`).join(', ') || 'None'}
Treatment History: ${medicalData.treatment_history.map(t => t.treatment_type).join(', ') || 'None'}

CLINICAL ANALYSIS:
${JSON.stringify(clinicalAnalysis, null, 2)}

BIOMARKER ANALYSIS:
${JSON.stringify(biomarkerAnalysis, null, 2)}

Provide treatment recommendations in JSON format:
{
  "current_status": "assessment of current treatment status",
  "potential_therapies": ["therapy1", "therapy2", "therapy3"],
  "contraindications": ["contraindication1", "contraindication2"],
  "monitoring_parameters": ["parameter1", "parameter2", "parameter3"],
  "priority_actions": ["action1", "action2"],
  "specialist_referrals": ["specialist1", "specialist2"]
}

Return only valid JSON:`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const recommendationText = response.text();
            const cleanedText = recommendationText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            return JSON.parse(cleanedText);
        }
        catch (error) {
            console.error('Error generating treatment recommendations:', error);
            return this.getDefaultTreatmentRecommendations(medicalData);
        }
    }
    /**
     * Compile final CLARA report
     */
    async compileFinalReport(medicalData, clinicalAnalysis, biomarkerAnalysis, trialMatches, riskAssessment, treatmentRecommendations) {
        const reportId = `CLARA-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        return {
            id: reportId,
            patient_summary: {
                demographics: {
                    age: medicalData.patient_info.age,
                    gender: medicalData.patient_info.gender
                },
                primary_diagnosis: medicalData.diagnoses[0]?.condition || 'Not specified',
                cancer_stage: medicalData.diagnoses[0]?.stage || null,
                key_biomarkers: biomarkerAnalysis.significant_biomarkers.slice(0, 5),
                performance_status: medicalData.performance_status?.description || null
            },
            clinical_assessment: {
                current_condition: clinicalAnalysis.primary_diagnosis_assessment || 'Assessment pending',
                disease_progression: clinicalAnalysis.disease_progression_status || null,
                prognosis_factors: clinicalAnalysis.prognosis_factors || [],
                treatment_response: clinicalAnalysis.treatment_response_indicators || null
            },
            laboratory_analysis: {
                key_findings: clinicalAnalysis.key_clinical_findings || [],
                abnormal_values: this.extractAbnormalValues(medicalData.laboratory_results),
                biomarker_profile: biomarkerAnalysis.significant_biomarkers || []
            },
            treatment_recommendations: {
                current_status: treatmentRecommendations.current_status || 'Under evaluation',
                potential_therapies: treatmentRecommendations.potential_therapies || [],
                contraindications: treatmentRecommendations.contraindications || [],
                monitoring_parameters: treatmentRecommendations.monitoring_parameters || []
            },
            clinical_trial_eligibility: {
                overall_eligibility: trialMatches.overall_eligibility,
                matching_trials: trialMatches.matching_trials,
                eligibility_barriers: trialMatches.eligibility_barriers,
                recommendations: trialMatches.recommendations
            },
            risk_assessment: riskAssessment,
            next_steps: {
                immediate_actions: treatmentRecommendations.priority_actions || [],
                follow_up_timeline: this.generateFollowUpTimeline(medicalData, riskAssessment),
                specialist_referrals: treatmentRecommendations.specialist_referrals || [],
                additional_testing: this.recommendAdditionalTesting(medicalData, biomarkerAnalysis)
            },
            report_metadata: {
                generated_date: new Date().toISOString(),
                confidence_level: this.calculateOverallConfidence(medicalData, clinicalAnalysis, biomarkerAnalysis),
                data_sources: this.getDataSources(medicalData),
                limitations: this.identifyLimitations(medicalData),
                disclaimer: 'This AI-generated report is for informational purposes only and should be reviewed with qualified healthcare professionals. It does not constitute medical advice and should not replace professional medical consultation.'
            }
        };
    }
    // Enhanced helper methods for file-based analysis
    async generateComprehensiveAnalysis(entities, patientProfile, trialMatches) {
        const prompt = `
You are a leading oncologist and medical AI specialist. Provide a comprehensive clinical analysis based on the extracted medical entities and clinical trial matches.

PATIENT PROFILE:
${JSON.stringify(patientProfile.eligibility_summary)}

EXTRACTED MEDICAL ENTITIES:
Demographics: Age ${entities.demographics.age || 'unknown'}, Gender ${entities.demographics.gender || 'unknown'}
Primary Diagnosis: ${entities.clinical_status.primary_diagnosis || 'Not specified'}
Disease Stage: ${entities.clinical_status.disease_stage || 'Unknown'}
Performance Status: ECOG ${entities.clinical_status.ecog_score || 'unknown'}, Karnofsky ${entities.clinical_status.karnofsky_score || 'unknown'}
Key Biomarkers: ${entities.biomarkers.map(b => `${b.name}(${b.result})`).join(', ') || 'None'}
Lab Results: ${entities.lab_results.map(lab => `${lab.test_name}: ${lab.value} ${lab.unit || ''}`).slice(0, 5).join(', ')}
Current Medications: ${entities.medications.map(m => m.name).join(', ') || 'None'}

CLINICAL TRIAL MATCHES (${trialMatches.length} found):
${trialMatches.map((match, i) => `${i + 1}. ${match.trial.title} (${match.trial.nct_id}) - Score: ${match.overall_match_score}% - Status: ${match.eligibility_status}`).join('\n')}

Provide your analysis in JSON format:
{
  "clinical_assessment": {
    "current_condition": "detailed assessment of patient's current medical status",
    "disease_progression": "assessment of disease progression or stability",
    "prognosis_factors": ["factor1", "factor2", "factor3"],
    "treatment_response": "assessment of current treatment effectiveness",
    "metastases_present": true/false/null,
    "urgent_concerns": ["concern1", "concern2"] or [],
    "positive_indicators": ["indicator1", "indicator2"]
  },
  "risk_assessment": {
    "overall_risk": "low" | "moderate" | "high",
    "specific_risks": ["risk1", "risk2", "risk3"],
    "monitoring_recommendations": ["monitor1", "monitor2"]
  },
  "treatment_analysis": {
    "current_status": "assessment of current treatment approach",
    "potential_therapies": ["therapy1", "therapy2", "therapy3"],
    "contraindications": ["contra1", "contra2"],
    "monitoring_parameters": ["param1", "param2"]
  },
  "trial_eligibility_assessment": {
    "overall_eligibility": "high" | "moderate" | "low" | "uncertain",
    "eligibility_barriers": ["barrier1", "barrier2"],
    "recommendations": ["rec1", "rec2"],
    "missing_data_needed": ["data1", "data2"]
  },
  "next_steps": {
    "immediate_actions": ["action1", "action2"],
    "follow_up_timeline": "recommended timeline for next steps",
    "specialist_referrals": ["specialist1", "specialist2"],
    "additional_testing": ["test1", "test2"]
  }
}

Return only valid JSON:`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const analysisText = response.text();
            const cleanedText = analysisText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            return JSON.parse(cleanedText);
        }
        catch (error) {
            console.error('Error in comprehensive analysis:', error);
            return this.getDefaultAnalysis(entities);
        }
    }
    async compileFinalReportFromExtraction(entities, patientProfile, trialMatches, analysis, ocrResults) {
        const reportId = `CLARA-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        // Format trial matches for report
        const formattedTrials = trialMatches.map(match => ({
            nct_id: match.trial.nct_id,
            title: match.trial.title,
            phase: match.trial.phase || 'Unknown',
            eligibility_score: match.overall_match_score,
            eligibility_status: match.eligibility_status,
            key_requirements: match.met_criteria.map(c => c.criterion),
            potential_benefits: ['Access to cutting-edge treatment', 'Close medical monitoring', 'Potential improved outcomes'],
            match_reasoning: match.ai_explanation,
            unmet_criteria: match.unmet_criteria.map(c => c.criterion)
        }));
        // Calculate average OCR confidence
        const avgOCRConfidence = ocrResults.length > 0
            ? Math.round(ocrResults.reduce((sum, result) => sum + result.confidence, 0) / ocrResults.length)
            : 0;
        return {
            id: reportId,
            patient_summary: {
                demographics: {
                    age: entities.demographics.age,
                    gender: entities.demographics.gender,
                    ethnicity: entities.demographics.ethnicity
                },
                primary_diagnosis: entities.clinical_status.primary_diagnosis || 'Not specified',
                cancer_stage: entities.clinical_status.disease_stage,
                key_biomarkers: entities.biomarkers.map(bio => ({
                    name: bio.name,
                    result: bio.result,
                    clinical_significance: bio.positive ? 'Positive - Therapeutically relevant' : 'Negative',
                    positive: bio.positive
                })),
                performance_status: entities.clinical_status.performance_status,
                ecog_score: entities.clinical_status.ecog_score,
                karnofsky_score: entities.clinical_status.karnofsky_score
            },
            clinical_assessment: {
                current_condition: analysis.clinical_assessment?.current_condition || 'Assessment based on uploaded documents',
                disease_progression: analysis.clinical_assessment?.disease_progression,
                prognosis_factors: analysis.clinical_assessment?.prognosis_factors || [],
                treatment_response: analysis.clinical_assessment?.treatment_response,
                metastases_present: entities.clinical_status.metastases
            },
            laboratory_analysis: {
                key_findings: [
                    ...entities.lab_results.map(lab => `${lab.test_name}: ${lab.value} ${lab.unit || ''} ${lab.status ? `(${lab.status})` : ''} ${lab.reference_range ? `[Normal: ${lab.reference_range}]` : ''}`),
                    ...entities.biomarkers.map(bio => `${bio.name}: ${bio.result} ${bio.positive ? '(POSITIVE)' : '(NEGATIVE)'} ${bio.percentage ? `- ${bio.percentage}%` : ''}`),
                    ...(entities.molecular_testing || []).map(mol => `${mol.gene}: ${mol.mutation || mol.status}`)
                ].filter(finding => finding.length > 10), // Filter out empty findings
                abnormal_values: [
                    ...entities.lab_results
                        .filter(lab => lab.status && ['abnormal', 'critical', 'high', 'low'].includes(lab.status.toLowerCase()))
                        .map(lab => ({
                        test: lab.test_name,
                        result: `${lab.value} ${lab.unit || ''}`,
                        significance: lab.status === 'critical' ? 'Requires immediate attention' :
                            lab.status === 'high' ? 'Above normal range' :
                                lab.status === 'low' ? 'Below normal range' : 'Outside normal range',
                        reference_range: lab.reference_range
                    }))
                ],
                biomarker_profile: [
                    ...entities.biomarkers.map(bio => ({
                        marker: bio.name,
                        status: bio.positive ? `Positive (${bio.result})` : `Negative (${bio.result})`,
                        therapeutic_implications: bio.positive ?
                            `Positive result - May indicate eligibility for targeted therapy. ${bio.method ? `Method: ${bio.method}` : ''}` :
                            'Negative result - Standard treatment approach may be appropriate',
                        mutation: bio.mutation || null,
                        percentage: bio.percentage
                    })),
                    ...(entities.molecular_testing || []).map(mol => ({
                        marker: mol.gene,
                        status: mol.status === 'positive' ? `Mutation detected: ${mol.mutation}` :
                            mol.status === 'negative' ? 'Wild type (no mutation)' : mol.mutation,
                        therapeutic_implications: mol.status === 'positive' ?
                            'Genetic mutation detected - Consider targeted therapy options and genetic counseling' :
                            'No actionable mutation detected in this gene',
                        mutation: mol.mutation
                    }))
                ],
                vital_signs: entities.vital_signs
            },
            treatment_recommendations: {
                current_status: analysis.treatment_analysis?.current_status || 'Under evaluation based on extracted data',
                potential_therapies: analysis.treatment_analysis?.potential_therapies || [],
                contraindications: analysis.treatment_analysis?.contraindications || [],
                monitoring_parameters: analysis.treatment_analysis?.monitoring_parameters || [],
                current_medications: entities.medications.map(med => `${med.name}${med.dosage ? ` (${med.dosage})` : ''}`)
            },
            clinical_trial_eligibility: {
                overall_eligibility: this.determineOverallTrialEligibility(trialMatches),
                patient_profile_summary: patientProfile.eligibility_summary,
                matching_trials: formattedTrials.map(trial => ({
                    ...trial,
                    eligibility_score: trial.eligibility_score,
                    eligibility_status: trial.eligibility_status,
                    key_requirements: trial.key_requirements.length > 0 ? trial.key_requirements : [
                        entities.clinical_status.primary_diagnosis ? `Diagnosis: ${entities.clinical_status.primary_diagnosis}` : 'Primary diagnosis evaluation',
                        entities.demographics.age ? `Age: ${entities.demographics.age} years` : 'Age assessment required',
                        entities.clinical_status.performance_status ? `Performance Status: ${entities.clinical_status.performance_status}` : 'Performance status evaluation'
                    ],
                    potential_benefits: trial.potential_benefits.length > 0 ? trial.potential_benefits : [
                        'Access to cutting-edge investigational treatments',
                        'Comprehensive medical monitoring and care',
                        'Potential for improved treatment outcomes',
                        'Contributing to medical research advancement'
                    ],
                    match_reasoning: trial.match_reasoning || `Patient matches ${trial.eligibility_score}% of known criteria for this ${trial.phase} trial studying ${trial.title.toLowerCase().includes('breast') ? 'breast cancer' : 'oncology'} treatments.`,
                    unmet_criteria: trial.unmet_criteria.length > 0 ? trial.unmet_criteria : ['Complete eligibility assessment pending']
                })),
                eligibility_barriers: [
                    ...analysis.trial_eligibility_assessment?.eligibility_barriers || [],
                    ...(entities.demographics.age === null ? ['Patient age not specified - required for most trials'] : []),
                    ...(entities.clinical_status.ecog_score === null ? ['ECOG performance status not documented'] : []),
                    ...(entities.biomarkers.length === 0 ? ['Limited biomarker data for precision matching'] : [])
                ],
                recommendations: [
                    ...analysis.trial_eligibility_assessment?.recommendations || [],
                    'Discuss clinical trial options with your oncology team',
                    'Consider comprehensive biomarker testing if not completed',
                    'Evaluate performance status for trial eligibility',
                    'Review current treatment response and timeline',
                    'Consider patient preferences for trial participation'
                ],
                missing_data_for_matching: [
                    ...analysis.trial_eligibility_assessment?.missing_data_needed || [],
                    ...(entities.demographics.age === null ? ['Patient age'] : []),
                    ...(entities.clinical_status.ecog_score === null ? ['ECOG performance status'] : []),
                    ...(entities.clinical_status.disease_stage === null ? ['Complete staging information'] : []),
                    ...(entities.lab_results.length < 3 ? ['Recent laboratory values'] : []),
                    ...(entities.imaging_results.length === 0 ? ['Recent imaging studies'] : [])
                ]
            },
            risk_assessment: {
                overall_risk: analysis.risk_assessment?.overall_risk || 'moderate',
                specific_risks: analysis.risk_assessment?.specific_risks || [],
                monitoring_recommendations: analysis.risk_assessment?.monitoring_recommendations || []
            },
            next_steps: {
                immediate_actions: analysis.next_steps?.immediate_actions || [],
                follow_up_timeline: analysis.next_steps?.follow_up_timeline || 'Consult with healthcare provider within 2-4 weeks',
                specialist_referrals: analysis.next_steps?.specialist_referrals || [],
                additional_testing: analysis.next_steps?.additional_testing || []
            },
            extracted_entities: entities,
            report_metadata: {
                generated_date: new Date().toISOString(),
                confidence_level: this.calculateOverallConfidence(entities, analysis),
                extraction_confidence: entities.extraction_confidence,
                data_sources: [`OCR extraction from ${ocrResults.length} file(s)`, 'AI medical entity extraction', 'Clinical trial database'],
                limitations: this.identifyExtractionLimitations(entities, avgOCRConfidence),
                disclaimer: 'This AI-generated report is based on automated extraction from uploaded documents and should be reviewed with qualified healthcare professionals. OCR accuracy may vary based on document quality.',
                processing_method: 'OCR + AI Analysis'
            }
        };
    }
    determineOverallTrialEligibility(trialMatches) {
        if (trialMatches.length === 0)
            return 'uncertain';
        const eligibleCount = trialMatches.filter(m => m.eligibility_status === 'eligible').length;
        const potentiallyEligibleCount = trialMatches.filter(m => m.eligibility_status === 'potentially_eligible').length;
        if (eligibleCount >= 2)
            return 'high';
        if (eligibleCount >= 1 || potentiallyEligibleCount >= 3)
            return 'moderate';
        if (potentiallyEligibleCount >= 1)
            return 'low';
        return 'uncertain';
    }
    identifyExtractionLimitations(entities, ocrConfidence) {
        const limitations = [];
        if (ocrConfidence < 80) {
            limitations.push(`OCR confidence is ${ocrConfidence}% - some text may be inaccurate`);
        }
        if (!entities.demographics.age) {
            limitations.push('Patient age not extracted - may affect clinical trial matching');
        }
        if (entities.biomarkers.length === 0) {
            limitations.push('No biomarkers detected - targeted therapy options may not be fully assessed');
        }
        if (entities.lab_results.length < 3) {
            limitations.push('Limited laboratory data extracted - comprehensive assessment may require additional results');
        }
        if (entities.extraction_confidence < 70) {
            limitations.push('Medical entity extraction confidence is moderate - manual review recommended');
        }
        return limitations;
    }
    getDefaultAnalysis(entities) {
        return {
            clinical_assessment: {
                current_condition: 'Assessment based on available extracted data',
                disease_progression: 'Unknown',
                prognosis_factors: ['Requires clinical evaluation'],
                treatment_response: 'Not assessable from current data',
                metastases_present: null
            },
            risk_assessment: {
                overall_risk: 'moderate',
                specific_risks: ['Comprehensive risk assessment requires clinical review'],
                monitoring_recommendations: ['Regular medical follow-up recommended']
            },
            treatment_analysis: {
                current_status: 'Treatment approach requires clinical evaluation',
                potential_therapies: ['Consult with oncologist for treatment options'],
                contraindications: ['Individual assessment required'],
                monitoring_parameters: ['Standard oncology monitoring']
            },
            trial_eligibility_assessment: {
                overall_eligibility: 'uncertain',
                eligibility_barriers: ['Limited extracted data for comprehensive matching'],
                recommendations: ['Additional medical information recommended'],
                missing_data_needed: ['Updated lab work', 'Imaging results', 'Performance status']
            },
            next_steps: {
                immediate_actions: ['Schedule healthcare provider consultation'],
                follow_up_timeline: '2-4 weeks',
                specialist_referrals: ['Medical oncology'],
                additional_testing: ['As recommended by healthcare provider']
            }
        };
    }
    calculateOverallConfidence(entities, analysis) {
        let confidence = entities.extraction_confidence || 50;
        // Boost confidence based on data availability
        if (entities.demographics.age)
            confidence += 5;
        if (entities.clinical_status.primary_diagnosis)
            confidence += 10;
        if (entities.biomarkers.length > 0)
            confidence += 10;
        if (entities.lab_results.length > 2)
            confidence += 10;
        return Math.min(100, confidence);
    }
    // Existing helper methods
    async getTrialDetails(trialId) {
        try {
            return await getTrialByNctId(trialId);
        }
        catch (error) {
            console.error(`Error getting trial details for ${trialId}:`, error);
            return null;
        }
    }
    convertBiomarkersForMatching(biomarkers) {
        const converted = {};
        for (const biomarker of biomarkers) {
            converted[biomarker.name.toLowerCase()] = {
                positive: biomarker.positive,
                result: biomarker.result,
                percentage: biomarker.percentage
            };
        }
        return converted;
    }
    extractTrialBenefits(trial) {
        const benefits = [];
        if (trial.phase === 'PHASE3') {
            benefits.push('Late-stage trial with potential for FDA approval');
        }
        if (trial.title.toLowerCase().includes('novel') || trial.title.toLowerCase().includes('new')) {
            benefits.push('Access to innovative treatment approach');
        }
        if (trial.sponsors?.some((s) => s.name.includes('National Cancer Institute'))) {
            benefits.push('Government-sponsored trial with rigorous oversight');
        }
        benefits.push('Close medical monitoring and care');
        benefits.push('Potential access to cutting-edge therapies');
        return benefits;
    }
    determineOverallEligibilityFromMatches(trialMatches) {
        if (!trialMatches || trialMatches.length === 0)
            return 'uncertain';
        const highScoreMatches = trialMatches.filter(m => m.confidence_score > 0.7).length;
        const moderateScoreMatches = trialMatches.filter(m => m.confidence_score > 0.5 && m.confidence_score <= 0.7).length;
        if (highScoreMatches >= 2)
            return 'high';
        if (highScoreMatches >= 1 || moderateScoreMatches >= 3)
            return 'moderate';
        if (moderateScoreMatches >= 1)
            return 'low';
        return 'uncertain';
    }
    extractEligibilityBarriersFromMatches(trialMatches) {
        const barriers = new Set();
        for (const match of trialMatches) {
            if (match.excluded_criteria) {
                match.excluded_criteria.forEach((exclusion) => barriers.add(exclusion.reason || exclusion.criterion));
            }
        }
        return Array.from(barriers);
    }
    generateTrialRecommendationsFromMatches(trialMatches) {
        const recommendations = [];
        if (trialMatches.length === 0) {
            recommendations.push('Consult with oncologist to explore clinical trial options');
            recommendations.push('Consider expanding search criteria or geographic area');
        }
        else {
            recommendations.push('Review trial options with your healthcare team');
            recommendations.push('Consider patient preferences for treatment approach and location');
            if (trialMatches.some(m => m.confidence_score > 0.8)) {
                recommendations.push('Highly compatible trials available - prioritize evaluation');
            }
        }
        return recommendations;
    }
    // Keep the old methods for backward compatibility but they won't be used
    determineOverallEligibility(trialMatches) {
        if (!trialMatches || trialMatches.length === 0)
            return 'uncertain';
        const highScoreMatches = trialMatches.filter(m => m.matchScore > 0.7).length;
        const moderateScoreMatches = trialMatches.filter(m => m.matchScore > 0.5 && m.matchScore <= 0.7).length;
        if (highScoreMatches >= 2)
            return 'high';
        if (highScoreMatches >= 1 || moderateScoreMatches >= 3)
            return 'moderate';
        if (moderateScoreMatches >= 1)
            return 'low';
        return 'uncertain';
    }
    extractEligibilityBarriers(trialMatches) {
        const barriers = new Set();
        for (const match of trialMatches) {
            if (match.eligibilityDetails?.exclusionViolated) {
                match.eligibilityDetails.exclusionViolated.forEach((barrier) => barriers.add(barrier));
            }
        }
        return Array.from(barriers);
    }
    generateTrialRecommendations(trialMatches) {
        const recommendations = [];
        if (trialMatches.length === 0) {
            recommendations.push('Consult with oncologist to explore clinical trial options');
            recommendations.push('Consider expanding search criteria or geographic area');
        }
        else {
            recommendations.push('Review trial options with your healthcare team');
            recommendations.push('Consider patient preferences for treatment approach and location');
            if (trialMatches.some(m => m.matchScore > 0.8)) {
                recommendations.push('Highly compatible trials available - prioritize evaluation');
            }
        }
        return recommendations;
    }
    generateMonitoringRecommendations(risks, medicalData) {
        const recommendations = [];
        if (risks.length > 0) {
            recommendations.push('Regular oncology follow-up appointments');
            recommendations.push('Periodic imaging studies to monitor disease progression');
        }
        if (medicalData.laboratory_results.some(lab => lab.status === 'abnormal')) {
            recommendations.push('Regular laboratory monitoring of key parameters');
        }
        if (medicalData.biomarkers.length > 0) {
            recommendations.push('Periodic biomarker reassessment');
        }
        recommendations.push('Performance status assessment at each visit');
        recommendations.push('Symptom monitoring and quality of life evaluation');
        return recommendations;
    }
    extractAbnormalValues(labResults) {
        return labResults
            .filter(lab => lab.status === 'abnormal' || lab.status === 'critical')
            .map(lab => ({
            test: lab.test_name,
            result: `${lab.result} ${lab.unit || ''}`,
            significance: lab.status === 'critical' ? 'Requires immediate attention' : 'Outside normal range'
        }));
    }
    generateFollowUpTimeline(medicalData, riskAssessment) {
        if (riskAssessment.overall_risk === 'high') {
            return '2-4 weeks for urgent follow-up, then every 6-8 weeks';
        }
        else if (riskAssessment.overall_risk === 'moderate') {
            return '4-6 weeks for follow-up, then every 8-12 weeks';
        }
        else {
            return '6-8 weeks for follow-up, then every 12-16 weeks';
        }
    }
    recommendAdditionalTesting(medicalData, biomarkerAnalysis) {
        const recommendations = [];
        if (medicalData.biomarkers.length === 0) {
            recommendations.push('Comprehensive biomarker panel for treatment selection');
        }
        if (!medicalData.pathology) {
            recommendations.push('Pathology review for histologic confirmation');
        }
        if (biomarkerAnalysis.therapeutic_targets.length > 0) {
            recommendations.push('Additional molecular testing for targeted therapy options');
        }
        if (!medicalData.performance_status) {
            recommendations.push('Performance status evaluation (ECOG/Karnofsky)');
        }
        return recommendations;
    }
    calculateOverallConfidence(medicalData, clinicalAnalysis, biomarkerAnalysis) {
        let confidence = 0.5; // Base confidence
        // Increase confidence based on data availability
        if (medicalData.diagnoses.length > 0)
            confidence += 0.2;
        if (medicalData.laboratory_results.length > 0)
            confidence += 0.1;
        if (medicalData.biomarkers.length > 0)
            confidence += 0.1;
        if (medicalData.pathology)
            confidence += 0.1;
        return Math.min(confidence, 1.0);
    }
    getDataSources(medicalData) {
        return Array.from(new Set(medicalData.report_metadata ? [medicalData.report_metadata.document_source] : ['PDF upload']));
    }
    identifyLimitations(medicalData) {
        const limitations = [];
        if (!medicalData.patient_info.age) {
            limitations.push('Patient age not specified - may affect treatment recommendations');
        }
        if (medicalData.biomarkers.length === 0) {
            limitations.push('Limited biomarker data available for precision treatment matching');
        }
        if (medicalData.treatment_history.length === 0) {
            limitations.push('No treatment history available - prior therapy response unknown');
        }
        return limitations;
    }
    // Default fallback methods
    getDefaultClinicalAnalysis(medicalData) {
        return {
            primary_diagnosis_assessment: medicalData.diagnoses[0]?.condition || 'Diagnosis pending review',
            disease_stage_analysis: 'Staging information requires clinical review',
            prognosis_factors: ['Medical history review needed'],
            key_clinical_findings: ['Comprehensive evaluation in progress'],
            treatment_response_indicators: 'Response assessment pending',
            disease_progression_status: 'unknown',
            clinical_significance: 'Clinical correlation recommended',
            urgent_concerns: [],
            positive_indicators: []
        };
    }
    getDefaultTreatmentRecommendations(medicalData) {
        return {
            current_status: 'Treatment plan under development',
            potential_therapies: ['Multidisciplinary team consultation recommended'],
            contraindications: ['Individual assessment required'],
            monitoring_parameters: ['Standard oncology monitoring'],
            priority_actions: ['Oncology consultation'],
            specialist_referrals: ['Medical oncology']
        };
    }
    /**
     * Generate comprehensive CLARA report with enhanced error handling
     */
    async generateEnhancedClaraReportFromFiles(filePaths, patientId) {
        try {
            console.log('🔬 Generating enhanced CLARA report from uploaded files...');
            // Step 1: Extract text from files using enhanced OCR with multiple attempts
            const extractedTexts = [];
            const ocrResults = [];
            for (const filePath of filePaths) {
                try {
                    console.log(`📄 Processing: ${filePath}`);
                    // Try enhanced OCR first
                    let ocrResult;
                    try {
                        ocrResult = await this.tryEnhancedOCR(filePath);
                        console.log(`✅ Enhanced OCR succeeded: ${ocrResult.confidence}% confidence`);
                    }
                    catch (enhancedError) {
                        console.log(`⚠️ Enhanced OCR failed, trying basic OCR: ${enhancedError.message}`);
                        // Fallback to basic OCR
                        ocrResult = await OCRService.processFile(filePath);
                        console.log(`✅ Basic OCR completed: ${ocrResult.confidence}% confidence`);
                    }
                    if (ocrResult.text && ocrResult.text.trim().length > 0) {
                        extractedTexts.push(ocrResult.text);
                        ocrResults.push(ocrResult);
                    }
                }
                catch (error) {
                    console.error(`❌ Failed to extract text from ${filePath}:`, error);
                    // Add a placeholder for failed extraction
                    ocrResults.push({
                        text: '',
                        confidence: 0,
                        error: error.message
                    });
                }
            }
            if (extractedTexts.length === 0) {
                console.log('⚠️ No text extracted, generating enhanced demo report...');
                return this.generateEnhancedDemoReport(filePaths.length);
            }
            // Step 2: Process documents individually for patient identification
            console.log('🧠 Processing documents individually for patient identification...');
            let patientTextToProcess = '';
            let fileMetadata = [];
            let patientIdentifiers = null;
            if (extractedTexts.length === 1) {
                // Single document - process directly
                patientTextToProcess = extractedTexts[0];
                fileMetadata = [{ filename: filePaths[0].split('/').pop(), text: extractedTexts[0] }];
            }
            else {
                // Multiple documents - combine all text
                console.log('📋 Multiple documents detected, combining all text...');
                patientTextToProcess = extractedTexts.join('\n\n--- DOCUMENT SEPARATOR ---\n\n');
                fileMetadata = extractedTexts.map((text, index) => ({
                    filename: filePaths[index].split('/').pop(),
                    text: text
                }));
            }
            // Extract medical entities with enhanced AI
            console.log('🧠 Extracting medical entities with enhanced AI...');
            const extractedEntities = await this.extractEntitiesWithFallback(patientTextToProcess);
            // Step 3: Create patient profile for trial matching
            console.log('👤 Creating enhanced patient trial profile...');
            const patientProfile = await this.createEnhancedPatientProfile(extractedEntities);
            // Step 4: Find matching clinical trials
            console.log('🔍 Finding matching clinical trials...');
            const trialMatches = await TrialMatchingService.findMatchingTrials(patientProfile, 5);
            // Step 5: Generate comprehensive analysis with enhanced prompts
            console.log('📊 Generating enhanced comprehensive analysis...');
            const comprehensiveAnalysis = await this.generateEnhancedAnalysis(extractedEntities, patientProfile, trialMatches);
            // Step 6: Compile final enhanced CLARA report
            const claraReport = await this.compileEnhancedFinalReport(extractedEntities, patientProfile, trialMatches, comprehensiveAnalysis, ocrResults);
            // Add file processing metadata
            claraReport.report_metadata.files_processed = fileMetadata;
            claraReport.report_metadata.processing_notes = fileMetadata.length > 1 && patientIdentifiers && !patientIdentifiers.samePatient
                ? 'Multiple patient documents detected. Report generated from most comprehensive document.'
                : fileMetadata.length > 1
                    ? 'Multiple documents from same patient combined for comprehensive analysis.'
                    : 'Single document processed.';
            console.log('✅ Enhanced CLARA report generated successfully');
            return claraReport;
        }
        catch (error) {
            console.error('❌ Error generating enhanced CLARA report:', error);
            // Return a comprehensive fallback report instead of throwing
            return this.generateEnhancedDemoReport(filePaths.length, error.message);
        }
    }
    /**
     * Try enhanced OCR with Gemini Vision
     */
    async tryEnhancedOCR(filePath) {
        const fs = await import('fs');
        const path = await import('path');
        const fileExtension = path.extname(filePath).toLowerCase();
        if (fileExtension === '.txt') {
            const text = fs.readFileSync(filePath, 'utf-8');
            return {
                text,
                confidence: 100,
                method: 'text_file'
            };
        }
        // For images and PDFs, try Gemini Vision first
        if (['.png', '.jpg', '.jpeg', '.pdf'].includes(fileExtension)) {
            try {
                return await this.processWithGeminiVision(filePath);
            }
            catch (geminiError) {
                console.warn('Gemini Vision failed:', geminiError.message);
                throw geminiError;
            }
        }
        throw new Error(`Unsupported file type: ${fileExtension}`);
    }
    /**
     * Process with Gemini Vision
     */
    async processWithGeminiVision(filePath) {
        const fs = await import('fs');
        const path = await import('path');
        try {
            // Read image as base64
            const imageBuffer = fs.readFileSync(filePath);
            const base64Image = imageBuffer.toString('base64');
            const mimeType = this.getImageMimeType(path.extname(filePath));
            const prompt = `
Extract all text from this medical document image. Focus on:
- Patient demographics (age, gender, name)
- Medical diagnoses and conditions
- Laboratory results and values
- Biomarker results (HER2, ER, PR, etc.)
- Medications and treatments
- Performance status (ECOG, Karnofsky)

Return the extracted text exactly as it appears in the document, maintaining formatting where possible.`;
            const result = await this.model.generateContent([
                prompt,
                {
                    inlineData: {
                        data: base64Image,
                        mimeType: mimeType
                    }
                }
            ]);
            const response = await result.response;
            const extractedText = response.text().trim();
            // Estimate confidence based on content
            const confidence = this.estimateExtractionConfidence(extractedText);
            return {
                text: extractedText,
                confidence: confidence,
                method: 'gemini_vision'
            };
        }
        catch (error) {
            throw new Error(`Gemini Vision processing failed: ${error.message}`);
        }
    }
    /**
     * Extract entities with enhanced fallback
     */
    async extractEntitiesWithFallback(text) {
        try {
            // Try enhanced AI extraction
            console.log('🤖 Attempting enhanced AI entity extraction...');
            return await this.extractEntitiesWithAI(text);
        }
        catch (aiError) {
            console.warn('AI entity extraction failed, using basic extraction:', aiError.message);
            // Fallback to basic pattern matching
            return await this.extractEntitiesBasic(text);
        }
    }
    /**
     * Enhanced AI entity extraction
     */
    async extractEntitiesWithAI(text) {
        const prompt = `
You are a medical data extraction expert. Extract comprehensive medical entities from this medical document text and return as JSON.

MEDICAL DOCUMENT TEXT:
${text}

EXTRACTION REQUIREMENTS:
Extract ALL relevant medical information with highest accuracy. Pay special attention to:

1. PATIENT DEMOGRAPHICS - Extract exact values
2. DIAGNOSES - Include staging, histology, grade details
3. BIOMARKERS - Include percentages and specific test methods
4. LABORATORY VALUES - Include reference ranges and abnormal flags
5. MEDICATIONS - Include exact dosages and frequencies
6. PERFORMANCE STATUS - Extract ECOG/Karnofsky scores
7. TREATMENT RESPONSE - Current treatment status and response

Return ONLY a JSON object with this structure:
{
  "demographics": {
    "age": number or null,
    "gender": "male" or "female" or null,
    "ethnicity": string or null,
    "mrn": string or null,
    "dob": string or null
  },
  "clinical_status": {
    "primary_diagnosis": string or null,
    "disease_stage": string or null,
    "histology": string or null,
    "grade": string or null,
    "ecog_score": number or null,
    "karnofsky_score": number or null,
    "performance_status": string or null,
    "metastases": boolean or null,
    "tumor_size": string or null,
    "lymph_nodes": string or null
  },
  "biomarkers": [
    {
      "name": "biomarker name (HER2, ER, PR, Ki-67, etc.)",
      "result": "result value with percentage if available",
      "positive": boolean,
      "method": "test method if mentioned",
      "percentage": number or null
    }
  ],
  "molecular_testing": [
    {
      "gene": "gene name (BRCA1, BRCA2, PIK3CA, TP53, etc.)",
      "mutation": "mutation details or 'wild type'",
      "status": "positive" or "negative" or "variant"
    }
  ],
  "lab_results": [
    {
      "test_name": "complete test name",
      "value": "numeric value",
      "unit": "unit",
      "reference_range": "normal range if provided",
      "status": "normal" or "abnormal" or "critical" or "high" or "low"
    }
  ],
  "medications": [
    {
      "name": "medication name",
      "dosage": "dosage with unit",
      "frequency": "frequency/schedule",
      "route": "administration route"
    }
  ],
  "imaging_results": [
    {
      "study_type": "CT, MRI, PET, etc.",
      "findings": "key findings",
      "date": "study date if available"
    }
  ],
  "treatment_history": [
    {
      "treatment_type": "chemotherapy, radiation, surgery, etc.",
      "regimen": "specific regimen name",
      "response": "response to treatment",
      "status": "current, completed, planned"
    }
  ],
  "extraction_confidence": number (0-100)
}

IMPORTANT: Extract ACTUAL values from the document, not examples. If information is not present, use null.`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const entityText = response.text();
            // Clean and parse JSON
            const cleanedText = entityText.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
            const entities = JSON.parse(cleanedText);
            // Validate and set defaults
            return {
                demographics: entities.demographics || { age: null, gender: null, ethnicity: null },
                clinical_status: entities.clinical_status || {
                    primary_diagnosis: null, disease_stage: null, ecog_score: null,
                    karnofsky_score: null, performance_status: null, metastases: null
                },
                biomarkers: entities.biomarkers || [],
                molecular_testing: entities.molecular_testing || [],
                lab_results: entities.lab_results || [],
                medications: entities.medications || [],
                imaging_results: entities.imaging_results || [],
                treatment_history: entities.treatment_history || [],
                vital_signs: entities.vital_signs || {},
                procedures: entities.procedures || [],
                symptoms: entities.symptoms || [],
                medical_history: entities.medical_history || [],
                extraction_confidence: entities.extraction_confidence || 70
            };
        }
        catch (error) {
            throw new Error(`AI entity extraction failed: ${error.message}`);
        }
    }
    /**
     * Basic entity extraction using pattern matching
     */
    async extractEntitiesBasic(text) {
        console.log('🔧 Using basic pattern matching for entity extraction...');
        const lowerText = text.toLowerCase();
        // Basic demographics extraction
        const ageMatch = text.match(/age[:\s]*(\d+)/i);
        const genderMatch = text.match(/gender[:\s]*(male|female|m|f)/i);
        // Basic biomarker extraction
        const biomarkers = [];
        const biomarkerPatterns = [
            { name: 'HER2', pattern: /her2[:\s]*(positive|negative|pos|neg|\+|\-)/i },
            { name: 'ER', pattern: /\ber[:\s]*(positive|negative|pos|neg|\+|\-)/i },
            { name: 'PR', pattern: /\bpr[:\s]*(positive|negative|pos|neg|\+|\-)/i },
        ];
        for (const biomarker of biomarkerPatterns) {
            const match = text.match(biomarker.pattern);
            if (match) {
                biomarkers.push({
                    name: biomarker.name,
                    result: match[1],
                    positive: match[1].toLowerCase().includes('pos') || match[1].includes('+')
                });
            }
        }
        // Basic diagnosis extraction
        const diagnosisMatch = text.match(/(breast|lung|prostate|colon|pancreatic)\s*cancer/i);
        return {
            demographics: {
                age: ageMatch ? parseInt(ageMatch[1]) : null,
                gender: genderMatch ? (genderMatch[1].toLowerCase().startsWith('f') ? 'female' : 'male') : null,
                ethnicity: null
            },
            clinical_status: {
                primary_diagnosis: diagnosisMatch ? diagnosisMatch[0] : null,
                disease_stage: null,
                ecog_score: null,
                karnofsky_score: null,
                performance_status: null,
                metastases: null
            },
            biomarkers: biomarkers,
            lab_results: [],
            medications: [],
            vital_signs: {},
            extraction_confidence: 40
        };
    }
    /**
     * Create enhanced patient profile
     */
    async createEnhancedPatientProfile(entities) {
        try {
            return await TrialMatchingService.createPatientProfile(entities);
        }
        catch (error) {
            console.warn('Enhanced patient profile creation failed, using basic profile');
            // Create a basic profile
            return {
                patient_id: 'enhanced-extraction',
                eligibility_summary: `Patient profile based on enhanced extraction: ${entities.clinical_status.primary_diagnosis || 'Diagnosis pending'}`,
                medical_conditions: entities.clinical_status.primary_diagnosis ? [entities.clinical_status.primary_diagnosis] : [],
                biomarkers: entities.biomarkers || [],
                demographics: {
                    age: entities.demographics.age,
                    gender: entities.demographics.gender
                },
                performance_status: {
                    ecog: entities.clinical_status.ecog_score,
                    karnofsky: entities.clinical_status.karnofsky_score
                },
                lab_values: entities.lab_results || [],
                medications: entities.medications || [],
                exclusion_factors: []
            };
        }
    }
    /**
     * Generate enhanced analysis
     */
    async generateEnhancedAnalysis(entities, patientProfile, trialMatches) {
        const prompt = `
As a medical AI, analyze this patient data and provide comprehensive clinical insights:

PATIENT PROFILE:
${JSON.stringify(patientProfile, null, 2)}

EXTRACTED ENTITIES:
${JSON.stringify(entities, null, 2)}

TRIAL MATCHES: ${trialMatches.length} trials found

Provide analysis in JSON format:
{
  "clinical_assessment": {
    "current_condition": "detailed assessment",
    "disease_progression": "assessment of progression",
    "prognosis_factors": ["factor1", "factor2"],
    "treatment_response": "response assessment"
  },
  "risk_assessment": {
    "overall_risk": "low|moderate|high",
    "specific_risks": ["risk1", "risk2"],
    "monitoring_recommendations": ["monitor1", "monitor2"]
  },
  "treatment_analysis": {
    "current_status": "treatment status",
    "potential_therapies": ["therapy1", "therapy2"],
    "contraindications": ["contra1"],
    "monitoring_parameters": ["param1"]
  },
  "next_steps": {
    "immediate_actions": ["action1", "action2"],
    "follow_up_timeline": "timeline",
    "specialist_referrals": ["specialist1"],
    "additional_testing": ["test1"]
  }
}`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const analysisText = response.text();
            const cleanedText = analysisText.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
            return JSON.parse(cleanedText);
        }
        catch (error) {
            console.warn('Enhanced analysis failed, using fallback analysis');
            return this.getFallbackAnalysis(entities);
        }
    }
    /**
     * Compile enhanced final report
     */
    async compileEnhancedFinalReport(entities, patientProfile, trialMatches, analysis, ocrResults) {
        const reportId = `CLARA-ENH-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        // Calculate average OCR confidence
        const validOCRResults = ocrResults.filter(r => r.confidence > 0);
        const avgOCRConfidence = validOCRResults.length > 0
            ? Math.round(validOCRResults.reduce((sum, result) => sum + result.confidence, 0) / validOCRResults.length)
            : 0;
        // Format trial matches
        const formattedTrials = trialMatches.map(match => ({
            nct_id: match.trial.nct_id,
            title: match.trial.title,
            phase: match.trial.phase || 'Unknown',
            eligibility_score: match.overall_match_score,
            eligibility_status: match.eligibility_status,
            key_requirements: match.met_criteria.map(c => c.criterion),
            potential_benefits: ['Access to cutting-edge treatment', 'Close medical monitoring'],
            match_reasoning: match.ai_explanation,
            unmet_criteria: match.unmet_criteria.map(c => c.criterion)
        }));
        return {
            id: reportId,
            patient_summary: {
                demographics: {
                    age: entities.demographics.age,
                    gender: entities.demographics.gender,
                    ethnicity: entities.demographics.ethnicity
                },
                primary_diagnosis: entities.clinical_status.primary_diagnosis || 'Diagnosis pending review',
                cancer_stage: entities.clinical_status.disease_stage,
                key_biomarkers: entities.biomarkers.map(bio => ({
                    name: bio.name,
                    result: bio.result,
                    clinical_significance: bio.positive ? 'Positive - May indicate targeted therapy options' : 'Negative',
                    positive: bio.positive
                })),
                performance_status: entities.clinical_status.performance_status,
                ecog_score: entities.clinical_status.ecog_score,
                karnofsky_score: entities.clinical_status.karnofsky_score
            },
            clinical_assessment: {
                current_condition: analysis.clinical_assessment?.current_condition || 'Assessment based on enhanced extraction',
                disease_progression: analysis.clinical_assessment?.disease_progression || null,
                prognosis_factors: analysis.clinical_assessment?.prognosis_factors || [],
                treatment_response: analysis.clinical_assessment?.treatment_response || null,
                metastases_present: entities.clinical_status.metastases
            },
            laboratory_analysis: {
                key_findings: entities.lab_results.map(lab => `${lab.test_name}: ${lab.value}`),
                abnormal_values: entities.lab_results
                    .filter(lab => lab.status === 'abnormal' || lab.status === 'critical')
                    .map(lab => ({
                    test: lab.test_name,
                    result: lab.value,
                    significance: lab.status === 'critical' ? 'Requires immediate attention' : 'Outside normal range'
                })),
                biomarker_profile: entities.biomarkers.map(bio => ({
                    marker: bio.name,
                    status: bio.positive ? 'Positive' : 'Negative',
                    therapeutic_implications: bio.positive ? 'May indicate targeted therapy options' : 'Standard treatment approach'
                })),
                vital_signs: entities.vital_signs
            },
            treatment_recommendations: {
                current_status: analysis.treatment_analysis?.current_status || 'Treatment plan under evaluation',
                potential_therapies: analysis.treatment_analysis?.potential_therapies || [],
                contraindications: analysis.treatment_analysis?.contraindications || [],
                monitoring_parameters: analysis.treatment_analysis?.monitoring_parameters || [],
                current_medications: entities.medications.map(med => `${med.name}${med.dosage ? ` (${med.dosage})` : ''}`)
            },
            clinical_trial_eligibility: {
                overall_eligibility: this.determineOverallTrialEligibility(trialMatches),
                patient_profile_summary: patientProfile.eligibility_summary,
                matching_trials: formattedTrials,
                eligibility_barriers: [],
                recommendations: ['Discuss trial options with healthcare team'],
                missing_data_for_matching: []
            },
            risk_assessment: {
                overall_risk: analysis.risk_assessment?.overall_risk || 'moderate',
                specific_risks: analysis.risk_assessment?.specific_risks || [],
                monitoring_recommendations: analysis.risk_assessment?.monitoring_recommendations || []
            },
            next_steps: {
                immediate_actions: analysis.next_steps?.immediate_actions || ['Schedule consultation with healthcare provider'],
                follow_up_timeline: analysis.next_steps?.follow_up_timeline || 'Consult within 2-4 weeks',
                specialist_referrals: analysis.next_steps?.specialist_referrals || [],
                additional_testing: analysis.next_steps?.additional_testing || []
            },
            extracted_entities: entities,
            report_metadata: {
                generated_date: new Date().toISOString(),
                confidence_level: this.calculateEnhancedConfidence(entities, avgOCRConfidence),
                extraction_confidence: entities.extraction_confidence || avgOCRConfidence,
                data_sources: [`Enhanced OCR from ${ocrResults.length} file(s)`, 'AI medical entity extraction'],
                limitations: this.identifyEnhancedLimitations(entities, avgOCRConfidence),
                disclaimer: 'This enhanced AI-generated report uses improved extraction methods. Please review with qualified healthcare professionals.',
                processing_method: 'Enhanced OCR + AI Analysis'
            }
        };
    }
    /**
     * Generate enhanced demo report
     */
    async generateEnhancedDemoReport(fileCount, errorMessage) {
        console.log('🎭 Generating enhanced demo CLARA report...');
        const demoReport = await this.generateDemoReport(fileCount);
        // Enhance the demo report metadata
        demoReport.report_metadata.limitations.unshift('Enhanced processing attempted but fell back to demo data');
        if (errorMessage) {
            demoReport.report_metadata.limitations.unshift(`Processing error: ${errorMessage}`);
        }
        demoReport.report_metadata.processing_method = 'Enhanced Fallback Processing';
        return demoReport;
    }
    // Helper methods
    getImageMimeType(extension) {
        const mimeTypes = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.pdf': 'application/pdf'
        };
        return mimeTypes[extension.toLowerCase()] || 'image/png';
    }
    estimateExtractionConfidence(text) {
        let confidence = 60; // Base confidence
        // Check for medical indicators
        if (text.toLowerCase().includes('patient'))
            confidence += 10;
        if (text.toLowerCase().includes('diagnosis'))
            confidence += 10;
        if (/\d+/.test(text))
            confidence += 10; // Contains numbers
        if (text.length > 200)
            confidence += 10; // Substantial content
        return Math.min(95, confidence);
    }
    getFallbackAnalysis(entities) {
        return {
            clinical_assessment: {
                current_condition: 'Assessment based on available data',
                disease_progression: 'Unable to determine',
                prognosis_factors: ['Requires clinical evaluation'],
                treatment_response: 'Not assessable from current data'
            },
            risk_assessment: {
                overall_risk: 'moderate',
                specific_risks: ['Comprehensive assessment needed'],
                monitoring_recommendations: ['Regular follow-up recommended']
            },
            treatment_analysis: {
                current_status: 'Treatment approach requires clinical evaluation',
                potential_therapies: ['Consult with oncologist'],
                contraindications: ['Individual assessment required'],
                monitoring_parameters: ['Standard monitoring']
            },
            next_steps: {
                immediate_actions: ['Schedule healthcare consultation'],
                follow_up_timeline: '2-4 weeks',
                specialist_referrals: ['Medical oncology'],
                additional_testing: ['As recommended by provider']
            }
        };
    }
    calculateEnhancedConfidence(entities, ocrConfidence) {
        let confidence = Math.max(30, ocrConfidence * 0.4);
        if (entities.demographics.age)
            confidence += 5;
        if (entities.clinical_status.primary_diagnosis)
            confidence += 15;
        if (entities.biomarkers.length > 0)
            confidence += 15;
        if (entities.lab_results.length > 0)
            confidence += 10;
        return Math.min(100, Math.round(confidence));
    }
    identifyEnhancedLimitations(entities, ocrConfidence) {
        const limitations = [];
        if (ocrConfidence < 70) {
            limitations.push(`OCR confidence ${ocrConfidence}% - text extraction may have errors`);
        }
        if (!entities.demographics.age) {
            limitations.push('Patient age not extracted - may affect trial matching');
        }
        if (entities.biomarkers.length === 0) {
            limitations.push('No biomarkers detected - targeted therapy assessment limited');
        }
        if (entities.extraction_confidence < 60) {
            limitations.push('Medical entity extraction confidence is moderate');
        }
        return limitations;
    }
    /**
     * Generate a demo report when OCR fails
     */
    async generateDemoReport(fileCount) {
        console.log('🎭 Generating demo CLARA report...');
        return {
            id: `CLARA-DEMO-${Date.now()}`,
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
                current_condition: 'Early-stage hormone receptor positive, HER2 negative breast cancer',
                disease_progression: 'Stable post-surgery',
                prognosis_factors: [
                    'Early stage disease',
                    'Hormone receptor positive',
                    'Node positive but limited involvement',
                    'Good performance status'
                ],
                treatment_response: 'Recently diagnosed, treatment plan in development',
                metastases_present: false
            },
            laboratory_analysis: {
                key_findings: [
                    'Complete Blood Count within normal limits',
                    'Liver function tests normal',
                    'Tumor markers elevated (CA 15-3: 45 U/mL)'
                ],
                abnormal_values: [
                    {
                        test: 'CA 15-3',
                        result: '45 U/mL',
                        significance: 'Mildly elevated tumor marker, consistent with breast cancer diagnosis',
                        reference_range: '<30 U/mL'
                    }
                ],
                biomarker_profile: [
                    {
                        marker: 'Estrogen Receptor',
                        status: 'Positive (95%)',
                        therapeutic_implications: 'Candidate for endocrine therapy (tamoxifen, aromatase inhibitors)',
                        mutation: null
                    },
                    {
                        marker: 'HER2',
                        status: 'Negative',
                        therapeutic_implications: 'Not eligible for trastuzumab or other HER2-targeted agents',
                        mutation: null
                    }
                ]
            },
            clinical_trial_eligibility: {
                eligible_trials_count: 12,
                matching_trials: [
                    {
                        nct_id: 'NCT04567890',
                        title: 'Phase III Study of Adjuvant Endocrine Therapy in Early Breast Cancer',
                        phase: 'Phase III',
                        condition: 'Breast Cancer',
                        intervention: 'Aromatase Inhibitor vs. Tamoxifen',
                        status: 'Recruiting',
                        eligibility_score: 85,
                        key_criteria: [
                            'Hormone receptor positive breast cancer',
                            'Stage I-III disease',
                            'Post-menopausal women',
                            'ECOG performance status 0-2'
                        ],
                        exclusion_reasons: [],
                        location: 'Multiple US locations'
                    },
                    {
                        nct_id: 'NCT04123456',
                        title: 'Biomarker-Driven Treatment Selection in Early Breast Cancer',
                        phase: 'Phase II',
                        condition: 'Breast Cancer',
                        intervention: 'Genomic testing guided therapy',
                        status: 'Recruiting',
                        eligibility_score: 78,
                        key_criteria: [
                            'Early-stage breast cancer',
                            'Hormone receptor positive',
                            'Willing to undergo genomic testing'
                        ],
                        exclusion_reasons: [],
                        location: 'Cancer centers nationwide'
                    }
                ],
                trial_categories: {
                    treatment: 8,
                    prevention: 2,
                    supportive_care: 2,
                    diagnostic: 0
                }
            },
            risk_assessment: {
                overall_risk_score: 'Moderate',
                recurrence_risk: 'Low-Moderate (15-20% at 10 years)',
                factors_increasing_risk: [
                    'Lymph node involvement',
                    'Tumor size >2cm'
                ],
                factors_decreasing_risk: [
                    'Hormone receptor positive',
                    'HER2 negative',
                    'Early stage at diagnosis'
                ],
                recommendation_urgency: 'Standard timeline for treatment initiation'
            },
            treatment_recommendations: {
                immediate_actions: [
                    'Oncology consultation for treatment planning',
                    'Consider adjuvant chemotherapy evaluation',
                    'Endocrine therapy initiation discussion'
                ],
                long_term_strategy: [
                    'Adjuvant endocrine therapy for 5-10 years',
                    'Regular surveillance imaging',
                    'Bone health monitoring with aromatase inhibitor use'
                ],
                clinical_trial_consideration: [
                    'Evaluate eligibility for adjuvant therapy trials',
                    'Consider genomic testing studies if appropriate',
                    'Discuss participation in survivorship studies'
                ],
                monitoring_plan: [
                    'Clinical examination every 3-4 months for 2 years',
                    'Annual mammography and breast MRI',
                    'Laboratory monitoring if on endocrine therapy',
                    'Bone density screening'
                ]
            },
            report_metadata: {
                generated_date: new Date().toISOString(),
                confidence_level: 75,
                extraction_confidence: 0,
                data_sources: [`${fileCount} uploaded medical document(s) - OCR processing unavailable`],
                limitations: [
                    'OCR text extraction failed - report generated from template',
                    'Actual patient data not processed',
                    'For demonstration purposes only'
                ],
                disclaimer: 'This is a demonstration report generated when document processing fails. It should not be used for medical decision-making.',
                processing_method: 'Demo template (OCR unavailable)'
            }
        };
    }
    /**
     * Generate a report when extraction fails but we want to indicate processing was attempted
     */
    async generateExtractionFailedReport(fileInfo, patientId) {
        console.log('📋 Generating extraction failed report...');
        const reportId = `CLARA-EXTRACTION-FAILED-${Date.now()}`;
        const fileNames = fileInfo.map(f => f.filename).join(', ');
        return {
            id: reportId,
            patient_summary: {
                demographics: {
                    age: null,
                    gender: null,
                    ethnicity: null
                },
                primary_diagnosis: 'Unable to extract - document processing failed',
                cancer_stage: null,
                key_biomarkers: [],
                performance_status: null,
                ecog_score: null,
                karnofsky_score: null
            },
            clinical_assessment: {
                current_condition: 'Medical information could not be extracted from uploaded documents',
                disease_progression: null,
                prognosis_factors: ['Manual document review required'],
                treatment_response: null,
                metastases_present: null
            },
            laboratory_analysis: {
                key_findings: ['Document processing failed - no laboratory data extracted'],
                abnormal_values: [],
                biomarker_profile: [],
                vital_signs: undefined
            },
            treatment_recommendations: {
                current_status: 'Unable to assess - document extraction failed',
                potential_therapies: ['Please ensure documents are clear and readable'],
                contraindications: ['Manual review of documents recommended'],
                monitoring_parameters: ['Re-upload documents in supported format'],
                current_medications: []
            },
            clinical_trial_eligibility: {
                overall_eligibility: 'uncertain',
                patient_profile_summary: 'Patient profile could not be determined due to extraction failure',
                matching_trials: [],
                eligibility_barriers: [
                    'Document text extraction failed',
                    'Patient medical information not available',
                    'Unable to assess eligibility criteria'
                ],
                recommendations: [
                    'Re-upload documents ensuring they are clear and readable',
                    'Consider uploading different file formats (PDF preferred)',
                    'Ensure medical text is machine-readable (not handwritten)',
                    'Contact support if issues persist'
                ],
                missing_data_for_matching: [
                    'Patient demographics',
                    'Medical diagnosis',
                    'Laboratory results',
                    'Biomarker information',
                    'Performance status'
                ]
            },
            risk_assessment: {
                overall_risk: 'moderate',
                specific_risks: [
                    'Unable to assess medical risks due to extraction failure',
                    'Document quality may be insufficient for processing'
                ],
                monitoring_recommendations: [
                    'Manual review of uploaded documents',
                    'Re-submission with higher quality files'
                ]
            },
            next_steps: {
                immediate_actions: [
                    'Review uploaded documents for clarity and readability',
                    'Consider re-uploading in PDF format if possible',
                    'Ensure documents contain machine-readable text',
                    'Contact healthcare provider for assistance if needed'
                ],
                follow_up_timeline: 'Immediate - re-upload required',
                specialist_referrals: [],
                additional_testing: []
            },
            extracted_entities: {
                demographics: {},
                biomarkers: [],
                lab_results: [],
                medications: [],
                procedures: [],
                symptoms: [],
                medical_history: [],
                extraction_confidence: 0,
                processing_notes: [
                    'OCR extraction failed for all uploaded documents',
                    `Attempted to process: ${fileNames}`,
                    'No medical entities could be extracted'
                ]
            },
            report_metadata: {
                generated_date: new Date().toISOString(),
                confidence_level: 0,
                extraction_confidence: 0,
                data_sources: fileInfo.map(f => `Failed: ${f.filename}`),
                limitations: [
                    'Document text extraction completely failed',
                    'No patient-specific data could be processed',
                    'This report indicates a processing failure, not patient assessment',
                    'Manual document review is required'
                ],
                disclaimer: 'This report indicates that document processing failed. No medical information was extracted from the uploaded files. Please try re-uploading with clearer, machine-readable documents.',
                processing_method: 'Extraction failure notification'
            }
        };
    }
}
export const claraReportGenerator = new ClaraReportGenerator();
