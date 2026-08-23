import EnhancedOCRServiceV2, { OCRResult } from './enhancedOCRServiceV2.js';
import FixedOCRService from './fixedOCRService.js';
import RobustGeminiService from './robustGeminiService.js';
import TrialMatchingService, { PatientTrialProfile, TrialMatchResult } from './trialMatchingService.js';

export interface ImprovedClaraReport {
  id: string;
  patient_summary: {
    demographics: {
      age: number | null;
      gender: string | null;
      ethnicity?: string | null;
    };
    primary_diagnosis: string;
    cancer_stage: string | null;
    key_biomarkers: Array<{
      name: string;
      result: string;
      clinical_significance: string;
      positive: boolean;
    }>;
    performance_status: string | null;
    ecog_score?: number | null;
    karnofsky_score?: number | null;
  };
  clinical_assessment: {
    current_condition: string;
    disease_progression: string | null;
    prognosis_factors: string[];
    treatment_response: string | null;
    metastases_present: boolean | null;
  };
  laboratory_analysis: {
    key_findings: string[];
    abnormal_values: Array<{
      test: string;
      result: string;
      significance: string;
      reference_range?: string;
    }>;
    biomarker_profile: Array<{
      marker: string;
      status: string;
      therapeutic_implications: string;
      mutation?: string;
    }>;
    vital_signs?: {
      blood_pressure?: string;
      heart_rate?: number;
      weight?: number;
      bmi?: number;
    };
  };
  treatment_recommendations: {
    current_status: string;
    potential_therapies: string[];
    contraindications: string[];
    monitoring_parameters: string[];
    current_medications: string[];
  };
  clinical_trial_eligibility: {
    overall_eligibility: 'high' | 'moderate' | 'low' | 'uncertain';
    patient_profile_summary: string;
    matching_trials: Array<{
      nct_id: string;
      title: string;
      phase: string;
      eligibility_score: number;
      eligibility_status: 'eligible' | 'potentially_eligible' | 'not_eligible' | 'insufficient_data';
      key_requirements: string[];
      potential_benefits: string[];
      match_reasoning: string;
      unmet_criteria: string[];
    }>;
    eligibility_barriers: string[];
    recommendations: string[];
    missing_data_for_matching: string[];
  };
  risk_assessment: {
    overall_risk: 'low' | 'moderate' | 'high';
    specific_risks: string[];
    monitoring_recommendations: string[];
  };
  next_steps: {
    immediate_actions: string[];
    follow_up_timeline: string;
    specialist_referrals: string[];
    additional_testing: string[];
  };
  extracted_entities: any;
  report_metadata: {
    generated_date: string;
    confidence_level: number;
    extraction_confidence: number;
    data_sources: string[];
    limitations: string[];
    disclaimer: string;
    processing_method: 'Enhanced OCR + AI Analysis' | 'Fallback Processing';
    processing_details: {
      ocr_method: string;
      ai_service: string;
      processing_time_ms: number;
      files_processed: number;
    };
  };
}

export class ImprovedClaraReportGenerator {
  private static isInitialized = false;

  static async initialize(): Promise<void> {
    if (this.isInitialized) return;

    console.log('🚀 Initializing Improved CLARA Report Generator...');

    try {
      // Initialize enhanced services
      await EnhancedOCRServiceV2.initializeServices();
      RobustGeminiService.initialize();

      // Perform health checks
      const geminiHealth = await RobustGeminiService.healthCheck();
      console.log(`🔍 Gemini Health: ${geminiHealth.healthy ? '✅' : '❌'} (${geminiHealth.availableInstances} instances)`);

      this.isInitialized = true;
      console.log('✅ Improved CLARA Report Generator initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Improved CLARA Report Generator:', error);
      throw error;
    }
  }

  /**
   * Generate comprehensive CLARA report from uploaded files using enhanced processing
   */
  static async generateClaraReportFromFiles(
    filePaths: string[],
    patientId?: string
  ): Promise<ImprovedClaraReport> {
    const startTime = Date.now();

    try {
      await this.initialize();
      console.log('🔬 Generating improved CLARA report from uploaded files...');

      // Step 1: Enhanced OCR processing with multiple methods
      console.log('📖 Starting enhanced OCR extraction...');
      const ocrResults = await this.performEnhancedOCRExtraction(filePaths);

      if (ocrResults.length === 0 || ocrResults.every(r => r.confidence === 0)) {
        console.log('⚠️ OCR extraction failed completely, generating enhanced fallback report...');
        return this.generateEnhancedFallbackReport(filePaths.length, Date.now() - startTime);
      }

      // Step 2: Combine and analyze OCR results
      const combinedText = this.combineOCRResults(ocrResults);
      console.log(`📄 Combined text length: ${combinedText.length} characters`);

      // Step 3: Enhanced medical entity extraction with robust AI
      console.log('🧠 Starting enhanced medical entity extraction...');
      const extractedEntities = await this.performEnhancedEntityExtraction(combinedText);

      // Step 4: Create enhanced patient profile
      console.log('👤 Creating enhanced patient trial profile...');
      const patientProfile = await this.createEnhancedPatientProfile(extractedEntities);

      // Step 5: Enhanced trial matching
      console.log('🔍 Performing enhanced trial matching...');
      const trialMatches = await this.performEnhancedTrialMatching(patientProfile);

      // Step 6: Generate comprehensive clinical analysis
      console.log('📊 Generating comprehensive clinical analysis...');
      const clinicalAnalysis = await this.generateEnhancedClinicalAnalysis(
        extractedEntities,
        patientProfile,
        trialMatches
      );

      // Step 7: Compile final enhanced report
      const claraReport = await this.compileEnhancedFinalReport(
        extractedEntities,
        patientProfile,
        trialMatches,
        clinicalAnalysis,
        ocrResults,
        Date.now() - startTime
      );

      console.log('✅ Enhanced CLARA report generated successfully');
      return claraReport;

    } catch (error) {
      console.error('❌ Error generating enhanced CLARA report:', error);

      // Generate emergency fallback report with error details
      return this.generateEmergencyFallbackReport(filePaths.length, error.message, Date.now() - startTime);
    }
  }

  private static async performEnhancedOCRExtraction(filePaths: string[]): Promise<OCRResult[]> {
    const results: OCRResult[] = [];

    for (let i = 0; i < filePaths.length; i++) {
      const filePath = filePaths[i];
      console.log(`📄 Processing file ${i + 1}/${filePaths.length}: ${filePath}`);

      try {
        // Try fixed OCR service first (works without ImageMagick)
        let result = await FixedOCRService.extractFromPDF(filePath);

        // If fixed service fails, try the enhanced service as fallback
        if (!result.success || result.confidence < 30) {
          console.log('🔄 Fixed OCR had low confidence, trying enhanced service...');
          try {
            const enhancedResult = await EnhancedOCRServiceV2.processFile(filePath, 'hybrid');
            if (enhancedResult.confidence > result.confidence) {
              result = {
                text: enhancedResult.text,
                confidence: enhancedResult.confidence,
                processing_method: enhancedResult.processing_method,
                character_count: enhancedResult.character_count,
                word_count: enhancedResult.word_count,
                success: true
              };
            }
          } catch (enhancedError) {
            console.warn('Enhanced OCR service also failed:', enhancedError.message);
          }
        }


        // Convert to compatible OCRResult format
        const ocrResult: OCRResult = {
          text: result.text,
          confidence: result.confidence,
          processing_method: result.processing_method as any,
          extraction_quality: result.confidence > 80 ? 'excellent' : result.confidence > 60 ? 'good' : result.confidence > 40 ? 'fair' : 'poor',
          character_count: result.character_count,
          word_count: result.word_count,
          detected_sections: [],
          medical_indicators: [],
          error: result.error
        };

        results.push(ocrResult);
        console.log(`✅ File processed: ${result.confidence}% confidence, ${result.word_count} words, method: ${result.processing_method}`);

      } catch (error) {
        console.error(`❌ Failed to process ${filePath}:`, error);
        results.push({
          text: '',
          confidence: 0,
          processing_method: 'fallback',
          extraction_quality: 'poor',
          character_count: 0,
          word_count: 0,
          detected_sections: [],
          medical_indicators: [],
          error: error.message
        });
      }
    }

    return results;
  }

  private static combineOCRResults(ocrResults: OCRResult[]): string {
    const validResults = ocrResults.filter(r => r.text.length > 0);

    if (validResults.length === 0) {
      return '';
    }

    return validResults
      .map((result, index) => `\\n=== DOCUMENT ${index + 1} ===\\n${result.text}`)
      .join('\\n\\n');
  }

  private static async performEnhancedEntityExtraction(text: string): Promise<any> {
    if (!text.trim()) {
      return this.getEmptyEntitiesStructure();
    }

    try {
      console.log('🤖 Using RobustGeminiService for entity extraction...');
      const entities = await RobustGeminiService.extractMedicalEntitiesFromText(text);

      // Enhance extraction confidence based on text quality
      const textQuality = this.assessTextQuality(text);
      if (entities.extraction_confidence) {
        entities.extraction_confidence = Math.min(entities.extraction_confidence + textQuality, 100);
      } else {
        entities.extraction_confidence = Math.max(50, textQuality);
      }

      console.log(`✅ Entity extraction completed with ${entities.extraction_confidence}% confidence`);
      return entities;

    } catch (error) {
      console.error('❌ Enhanced entity extraction failed:', error);

      // Fallback to basic text analysis
      return this.performBasicTextAnalysis(text);
    }
  }

  private static assessTextQuality(text: string): number {
    let quality = 30; // Base quality

    // Check for medical terms
    const medicalTerms = ['patient', 'diagnosis', 'treatment', 'laboratory', 'biomarker', 'cancer'];
    const foundMedicalTerms = medicalTerms.filter(term =>
      text.toLowerCase().includes(term)
    ).length;
    quality += foundMedicalTerms * 5;

    // Check for structured data
    if (/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/.test(text)) quality += 10; // Dates
    if (/\d+\.?\d*\s*(mg|ml|%)/.test(text)) quality += 10; // Lab values
    if (text.length > 500) quality += 10; // Substantial content
    if (text.length > 1000) quality += 10; // Rich content

    // Check for common medical sections
    const sections = ['diagnosis', 'laboratory', 'pathology', 'treatment'];
    const foundSections = sections.filter(section =>
      text.toLowerCase().includes(section)
    ).length;
    quality += foundSections * 5;

    return Math.min(100, quality);
  }

  private static performBasicTextAnalysis(text: string): any {
    console.log('🔧 Performing basic text analysis as fallback...');

    const entities = this.getEmptyEntitiesStructure();

    // Basic pattern matching for critical information
    const ageMatch = text.match(/age[:\\s]*(\\d+)/i);
    if (ageMatch) {
      entities.demographics.age = parseInt(ageMatch[1]);
    }

    const genderMatch = text.match(/gender[:\\s]*(male|female|m|f)/i);
    if (genderMatch) {
      entities.demographics.gender = genderMatch[1].toLowerCase().startsWith('f') ? 'female' : 'male';
    }

    // Basic biomarker detection
    const biomarkerPatterns = [
      { name: 'HER2', pattern: /her2[:\\s]*(positive|negative|pos|neg|\\+|\\-)/i },
      { name: 'ER', pattern: /\\ber[:\\s]*(positive|negative|pos|neg|\\+|\\-)/i },
      { name: 'PR', pattern: /\\bpr[:\\s]*(positive|negative|pos|neg|\\+|\\-)/i },
    ];

    for (const biomarker of biomarkerPatterns) {
      const match = text.match(biomarker.pattern);
      if (match) {
        entities.biomarkers.push({
          name: biomarker.name,
          result: match[1],
          positive: match[1].toLowerCase().includes('pos') || match[1].includes('+'),
          percentage: null,
          method: 'Text pattern matching'
        });
      }
    }

    // Basic diagnosis detection
    const cancerMatch = text.match(/(breast|lung|prostate|colon|pancreatic)\\s*cancer/i);
    if (cancerMatch) {
      entities.clinical_status.primary_diagnosis = cancerMatch[0];
    }

    entities.extraction_confidence = Math.min(40, this.assessTextQuality(text));

    return entities;
  }

  private static async createEnhancedPatientProfile(entities: any): Promise<PatientTrialProfile> {
    try {
      return await TrialMatchingService.createPatientProfile(entities);
    } catch (error) {
      console.error('❌ Enhanced patient profile creation failed:', error);

      // Create basic profile from available data
      return {
        patient_id: 'unknown',
        eligibility_summary: `Patient profile based on extracted data: ${entities.clinical_status.primary_diagnosis || 'Diagnosis pending'}`,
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

  private static async performEnhancedTrialMatching(patientProfile: PatientTrialProfile): Promise<TrialMatchResult[]> {
    try {
      return await TrialMatchingService.findMatchingTrials(patientProfile, 5);
    } catch (error) {
      console.error('❌ Enhanced trial matching failed:', error);
      return [];
    }
  }

  private static async generateEnhancedClinicalAnalysis(
    entities: any,
    patientProfile: PatientTrialProfile,
    trialMatches: TrialMatchResult[]
  ): Promise<any> {
    try {
      const analysisPrompt = `
      You are a leading oncologist and medical AI specialist. Provide a comprehensive clinical analysis based on the extracted medical data.

      EXTRACTED MEDICAL ENTITIES:
      ${JSON.stringify(entities, null, 2)}

      PATIENT PROFILE SUMMARY:
      ${patientProfile.eligibility_summary}

      CLINICAL TRIAL MATCHES (${trialMatches.length} found):
      ${trialMatches.map((match, i) =>
        `${i+1}. ${match.trial.title} (${match.trial.nct_id}) - Score: ${match.overall_match_score}% - Status: ${match.eligibility_status}`
      ).join('\\n')}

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

      const response = await RobustGeminiService.generateContent(analysisPrompt, {
        temperature: 0.1,
        maxOutputTokens: 6144
      });

      if (response.success) {
        try {
          const cleanedText = response.result.replace(/```json|```/g, '').trim();
          return JSON.parse(cleanedText);
        } catch (parseError) {
          console.error('Failed to parse clinical analysis response');
          return this.getFallbackClinicalAnalysis(entities);
        }
      } else {
        console.warn('Clinical analysis AI failed, using fallback');
        return this.getFallbackClinicalAnalysis(entities);
      }

    } catch (error) {
      console.error('❌ Enhanced clinical analysis failed:', error);
      return this.getFallbackClinicalAnalysis(entities);
    }
  }

  private static async compileEnhancedFinalReport(
    entities: any,
    patientProfile: PatientTrialProfile,
    trialMatches: TrialMatchResult[],
    analysis: any,
    ocrResults: OCRResult[],
    processingTime: number
  ): Promise<ImprovedClaraReport> {
    const reportId = `CLARA-ENH-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;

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
    const validOCRResults = ocrResults.filter(r => r.confidence > 0);
    const avgOCRConfidence = validOCRResults.length > 0
      ? Math.round(validOCRResults.reduce((sum, result) => sum + result.confidence, 0) / validOCRResults.length)
      : 0;

    // Determine processing method used
    const ocrMethods = [...new Set(ocrResults.map(r => r.processing_method))];
    const primaryOCRMethod = ocrMethods.includes('gemini_vision') ? 'Gemini Vision' :
                            ocrMethods.includes('hybrid') ? 'Hybrid (Tesseract + Gemini)' :
                            ocrMethods.includes('tesseract') ? 'Tesseract OCR' : 'Fallback';

    return {
      id: reportId,
      patient_summary: {
        demographics: {
          age: entities.demographics?.age || null,
          gender: entities.demographics?.gender || null,
          ethnicity: entities.demographics?.ethnicity || null
        },
        primary_diagnosis: entities.clinical_status?.primary_diagnosis || 'Diagnosis pending review',
        cancer_stage: entities.clinical_status?.disease_stage || null,
        key_biomarkers: (entities.biomarkers || []).map((bio: any) => ({
          name: bio.name,
          result: bio.result,
          clinical_significance: bio.positive ? 'Positive - May indicate targeted therapy options' : 'Negative',
          positive: bio.positive
        })),
        performance_status: entities.clinical_status?.performance_status || null,
        ecog_score: entities.clinical_status?.ecog_score || null,
        karnofsky_score: entities.clinical_status?.karnofsky_score || null
      },
      clinical_assessment: {
        current_condition: analysis.clinical_assessment?.current_condition || 'Assessment based on available extracted data',
        disease_progression: analysis.clinical_assessment?.disease_progression || null,
        prognosis_factors: analysis.clinical_assessment?.prognosis_factors || [],
        treatment_response: analysis.clinical_assessment?.treatment_response || null,
        metastases_present: entities.clinical_status?.metastases || null
      },
      laboratory_analysis: {
        key_findings: (entities.lab_results || []).map((lab: any) =>
          `${lab.test_name}: ${lab.value} ${lab.unit || ''} (${lab.status || 'status unknown'})`
        ),
        abnormal_values: (entities.lab_results || [])
          .filter((lab: any) => lab.status === 'abnormal' || lab.status === 'critical')
          .map((lab: any) => ({
            test: lab.test_name,
            result: `${lab.value} ${lab.unit || ''}`,
            significance: lab.status === 'critical' ? 'Requires immediate attention' : 'Outside normal range',
            reference_range: lab.reference_range || 'Reference range not specified'
          })),
        biomarker_profile: (entities.biomarkers || []).map((bio: any) => ({
          marker: bio.name,
          status: bio.positive ? 'Positive' : 'Negative',
          therapeutic_implications: bio.positive ? 'May indicate targeted therapy options' : 'Standard treatment approach',
          mutation: bio.mutation || null
        })),
        vital_signs: entities.vital_signs || {}
      },
      treatment_recommendations: {
        current_status: analysis.treatment_analysis?.current_status || 'Treatment plan under evaluation based on extracted data',
        potential_therapies: analysis.treatment_analysis?.potential_therapies || [],
        contraindications: analysis.treatment_analysis?.contraindications || [],
        monitoring_parameters: analysis.treatment_analysis?.monitoring_parameters || [],
        current_medications: (entities.medications || []).map((med: any) =>
          `${med.name}${med.dosage ? ` (${med.dosage})` : ''}`
        )
      },
      clinical_trial_eligibility: {
        overall_eligibility: this.determineOverallTrialEligibility(trialMatches),
        patient_profile_summary: patientProfile.eligibility_summary,
        matching_trials: formattedTrials,
        eligibility_barriers: analysis.trial_eligibility_assessment?.eligibility_barriers || [],
        recommendations: analysis.trial_eligibility_assessment?.recommendations || [],
        missing_data_for_matching: analysis.trial_eligibility_assessment?.missing_data_needed || []
      },
      risk_assessment: {
        overall_risk: analysis.risk_assessment?.overall_risk || 'moderate',
        specific_risks: analysis.risk_assessment?.specific_risks || [],
        monitoring_recommendations: analysis.risk_assessment?.monitoring_recommendations || []
      },
      next_steps: {
        immediate_actions: analysis.next_steps?.immediate_actions || ['Schedule consultation with healthcare provider'],
        follow_up_timeline: analysis.next_steps?.follow_up_timeline || 'Consult with healthcare provider within 2-4 weeks',
        specialist_referrals: analysis.next_steps?.specialist_referrals || [],
        additional_testing: analysis.next_steps?.additional_testing || []
      },
      extracted_entities: entities,
      report_metadata: {
        generated_date: new Date().toISOString(),
        confidence_level: this.calculateOverallConfidence(entities, avgOCRConfidence, analysis),
        extraction_confidence: entities.extraction_confidence || avgOCRConfidence,
        data_sources: [`Enhanced OCR extraction from ${ocrResults.length} file(s)`, 'AI medical entity extraction', 'Clinical trial database'],
        limitations: this.identifyEnhancedLimitations(entities, avgOCRConfidence, ocrResults),
        disclaimer: 'This AI-generated report is based on automated extraction from uploaded documents using enhanced processing methods. It should be reviewed with qualified healthcare professionals. OCR accuracy may vary based on document quality.',
        processing_method: 'Enhanced OCR + AI Analysis',
        processing_details: {
          ocr_method: primaryOCRMethod,
          ai_service: 'RobustGeminiService with fallbacks',
          processing_time_ms: processingTime,
          files_processed: ocrResults.length
        }
      }
    };
  }

  private static generateEnhancedFallbackReport(fileCount: number, processingTime: number): ImprovedClaraReport {
    console.log('🎭 Generating enhanced fallback CLARA report...');

    return {
      id: `CLARA-FALLBACK-${Date.now()}`,
      patient_summary: {
        demographics: {
          age: null,
          gender: null,
          ethnicity: null
        },
        primary_diagnosis: 'Document processing incomplete - manual review required',
        cancer_stage: null,
        key_biomarkers: [],
        performance_status: null,
        ecog_score: null,
        karnofsky_score: null
      },
      clinical_assessment: {
        current_condition: 'Unable to extract clinical information from uploaded documents',
        disease_progression: null,
        prognosis_factors: ['Document review by healthcare provider recommended'],
        treatment_response: null,
        metastases_present: null
      },
      laboratory_analysis: {
        key_findings: ['OCR extraction unsuccessful - manual document review needed'],
        abnormal_values: [],
        biomarker_profile: [],
        vital_signs: {}
      },
      treatment_recommendations: {
        current_status: 'Treatment recommendations require manual document review',
        potential_therapies: ['Consult with healthcare provider for treatment options'],
        contraindications: ['Individual assessment required'],
        monitoring_parameters: ['Standard medical monitoring as per healthcare provider'],
        current_medications: []
      },
      clinical_trial_eligibility: {
        overall_eligibility: 'uncertain',
        patient_profile_summary: 'Profile creation unsuccessful due to document processing limitations',
        matching_trials: [],
        eligibility_barriers: ['Document processing incomplete'],
        recommendations: ['Manual document review and healthcare provider consultation recommended'],
        missing_data_for_matching: ['All medical information - document processing failed']
      },
      risk_assessment: {
        overall_risk: 'moderate',
        specific_risks: ['Assessment pending successful document processing'],
        monitoring_recommendations: ['Healthcare provider consultation recommended']
      },
      next_steps: {
        immediate_actions: [
          'Schedule consultation with healthcare provider',
          'Provide documents directly to medical team for review',
          'Consider re-uploading documents with better image quality'
        ],
        follow_up_timeline: 'Contact healthcare provider within 1-2 weeks',
        specialist_referrals: ['Medical oncology consultation'],
        additional_testing: ['As recommended by healthcare provider']
      },
      extracted_entities: this.getEmptyEntitiesStructure(),
      report_metadata: {
        generated_date: new Date().toISOString(),
        confidence_level: 10,
        extraction_confidence: 0,
        data_sources: [`${fileCount} uploaded document(s) - processing unsuccessful`],
        limitations: [
          'Document text extraction completely failed',
          'No medical information could be automatically extracted',
          'Manual review by healthcare provider required',
          'Report generated from fallback template'
        ],
        disclaimer: 'This is a fallback report generated when document processing fails. It should not be used for medical decision-making. Please consult with your healthcare provider and provide documents directly for manual review.',
        processing_method: 'Fallback Processing',
        processing_details: {
          ocr_method: 'All methods failed',
          ai_service: 'Fallback processing only',
          processing_time_ms: processingTime,
          files_processed: fileCount
        }
      }
    };
  }

  private static generateEmergencyFallbackReport(fileCount: number, errorMessage: string, processingTime: number): ImprovedClaraReport {
    console.log('🚨 Generating emergency fallback CLARA report...');

    const fallbackReport = this.generateEnhancedFallbackReport(fileCount, processingTime);

    // Add error details
    fallbackReport.report_metadata.limitations.unshift(`System error: ${errorMessage}`);
    fallbackReport.next_steps.immediate_actions.unshift('System encountered an error during processing');

    return fallbackReport;
  }

  // Helper methods
  private static getEmptyEntitiesStructure(): any {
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
      vital_signs: {},
      extraction_confidence: 0
    };
  }

  private static getFallbackClinicalAnalysis(entities: any): any {
    return {
      clinical_assessment: {
        current_condition: 'Assessment based on available extracted data',
        disease_progression: 'Unable to determine from current data',
        prognosis_factors: ['Requires comprehensive clinical evaluation'],
        treatment_response: 'Not assessable from current data',
        metastases_present: null,
        urgent_concerns: [],
        positive_indicators: []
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
        missing_data_needed: ['Updated lab work', 'Imaging results', 'Performance status assessment']
      },
      next_steps: {
        immediate_actions: ['Schedule healthcare provider consultation'],
        follow_up_timeline: '2-4 weeks',
        specialist_referrals: ['Medical oncology'],
        additional_testing: ['As recommended by healthcare provider']
      }
    };
  }

  private static determineOverallTrialEligibility(trialMatches: TrialMatchResult[]): 'high' | 'moderate' | 'low' | 'uncertain' {
    if (trialMatches.length === 0) return 'uncertain';

    const eligibleCount = trialMatches.filter(m => m.eligibility_status === 'eligible').length;
    const potentiallyEligibleCount = trialMatches.filter(m => m.eligibility_status === 'potentially_eligible').length;

    if (eligibleCount >= 2) return 'high';
    if (eligibleCount >= 1 || potentiallyEligibleCount >= 3) return 'moderate';
    if (potentiallyEligibleCount >= 1) return 'low';

    return 'uncertain';
  }

  private static identifyEnhancedLimitations(entities: any, ocrConfidence: number, ocrResults: OCRResult[]): string[] {
    const limitations = [];

    if (ocrConfidence < 70) {
      limitations.push(`OCR confidence is ${ocrConfidence}% - some text may be inaccurate`);
    }

    if (!entities.demographics?.age) {
      limitations.push('Patient age not extracted - may affect clinical trial matching accuracy');
    }

    if (!entities.biomarkers || entities.biomarkers.length === 0) {
      limitations.push('No biomarkers detected - targeted therapy options may not be fully assessed');
    }

    if (!entities.lab_results || entities.lab_results.length < 3) {
      limitations.push('Limited laboratory data extracted - comprehensive assessment may require additional results');
    }

    if (entities.extraction_confidence < 60) {
      limitations.push('Medical entity extraction confidence is moderate - manual review recommended');
    }

    const failedOCRCount = ocrResults.filter(r => r.confidence === 0).length;
    if (failedOCRCount > 0) {
      limitations.push(`${failedOCRCount} out of ${ocrResults.length} files had processing issues`);
    }

    if (ocrResults.every(r => r.processing_method === 'fallback')) {
      limitations.push('All documents processed using fallback methods - accuracy may be reduced');
    }

    return limitations;
  }

  private static calculateOverallConfidence(entities: any, ocrConfidence: number, analysis: any): number {
    let confidence = Math.max(30, ocrConfidence * 0.4); // Base from OCR

    // Boost based on successful extractions
    if (entities.demographics?.age) confidence += 5;
    if (entities.clinical_status?.primary_diagnosis) confidence += 10;
    if (entities.biomarkers && entities.biomarkers.length > 0) confidence += 10;
    if (entities.lab_results && entities.lab_results.length > 2) confidence += 10;

    // Boost based on AI analysis quality
    if (analysis.clinical_assessment?.current_condition &&
        !analysis.clinical_assessment.current_condition.includes('fallback')) {
      confidence += 15;
    }

    return Math.min(100, Math.round(confidence));
  }
}

export const improvedClaraReportGenerator = ImprovedClaraReportGenerator;