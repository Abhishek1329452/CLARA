import { ExtractedData } from './cleanPDFExtractor.js';
import { ParsedMedicalCondition } from './medicalConditionParser.js';
import { TrialSearchResult } from './clinicalTrialMatcher.js';
import { v4 as uuidv4 } from 'uuid';

export interface StreamlinedClaraReport {
  id: string;
  timestamp: string;

  // Patient Summary Section
  patientSummary: {
    demographics: {
      name?: string;
      age?: number;
      gender?: string;
      dob?: string;
      mrn?: string;
    };
    primaryDiagnosis: string;
    cancerStage?: string;
    histology?: string;
    grade?: string;
    performanceStatus?: string;
    ecogScore?: number;
    karnofskyScore?: number;
  };

  // Biomarker Analysis Section
  biomarkerAnalysis: {
    keyBiomarkers: Array<{
      name: string;
      result: string;
      status: 'positive' | 'negative' | 'unknown';
      percentage?: number;
      clinicalSignificance: string;
    }>;
    molecularProfile: string;
    targetedTherapyOptions: string[];
  };

  // Laboratory Results Section
  laboratoryResults: {
    keyFindings: string[];
    abnormalValues: Array<{
      test: string;
      value: string;
      status: string;
      significance: string;
      referenceRange?: string;
    }>;
    tumorMarkers: Array<{
      marker: string;
      value: string;
      status: string;
    }>;
  };

  // Clinical Trial Recommendations Section
  clinicalTrialRecommendations: {
    totalMatches: number;
    highPriorityTrials: Array<{
      nctId: string;
      title: string;
      phase: string;
      status: string;
      matchScore: number;
      eligibilityStatus: string;
      keyRequirements: string[];
      location: string;
      sponsor: string;
      briefSummary: string;
      whyRecommended: string[];
    }>;
    eligibilityFactors: {
      strengths: string[];
      limitations: string[];
      missingData: string[];
    };
  };

  // Treatment Summary Section
  treatmentSummary: {
    currentMedications: string[];
    treatmentHistory: string[];
    recommendedNextSteps: string[];
    monitoring: string[];
  };

  // Report Metadata
  metadata: {
    extractionConfidence: number;
    processingMethod: string;
    dataCompleteness: number;
    filesProcessed: string[];
    limitations: string[];
    generatedBy: string;
    version: string;
  };
}

export class StreamlinedClaraReportGenerator {

  /**
   * Generate comprehensive Clara report from extracted data
   */
  static async generateReport(
    extractedData: ExtractedData,
    parsedCondition: ParsedMedicalCondition,
    trialResults: TrialSearchResult,
    filenames: string[]
  ): Promise<StreamlinedClaraReport> {
    console.log('📊 Generating streamlined Clara report...');

    const reportId = uuidv4();
    const timestamp = new Date().toISOString();

    // Generate each section
    const patientSummary = this.generatePatientSummary(extractedData, parsedCondition);
    const biomarkerAnalysis = this.generateBiomarkerAnalysis(extractedData);
    const laboratoryResults = this.generateLaboratoryResults(extractedData);
    const clinicalTrialRecommendations = this.generateTrialRecommendations(trialResults, extractedData);
    const treatmentSummary = this.generateTreatmentSummary(extractedData);
    const metadata = this.generateMetadata(extractedData, trialResults, filenames);

    const report: StreamlinedClaraReport = {
      id: reportId,
      timestamp,
      patientSummary,
      biomarkerAnalysis,
      laboratoryResults,
      clinicalTrialRecommendations,
      treatmentSummary,
      metadata
    };

    console.log(`✅ Clara report generated successfully (ID: ${reportId})`);
    return report;
  }

  /**
   * Generate patient summary section
   */
  private static generatePatientSummary(
    extractedData: ExtractedData,
    parsedCondition: ParsedMedicalCondition
  ) {
    return {
      demographics: {
        name: extractedData.patientInfo.name,
        age: extractedData.patientInfo.age,
        gender: extractedData.patientInfo.gender,
        dob: extractedData.patientInfo.dob,
        mrn: extractedData.patientInfo.mrn
      },
      primaryDiagnosis: extractedData.medicalConditions.primaryDiagnosis,
      cancerStage: extractedData.medicalConditions.stage,
      histology: extractedData.medicalConditions.histology,
      grade: extractedData.medicalConditions.grade,
      performanceStatus: extractedData.performanceStatus.description,
      ecogScore: extractedData.performanceStatus.ecog,
      karnofskyScore: extractedData.performanceStatus.karnofsky
    };
  }

  /**
   * Generate biomarker analysis section
   */
  private static generateBiomarkerAnalysis(extractedData: ExtractedData) {
    const keyBiomarkers = extractedData.biomarkers.map(biomarker => ({
      name: biomarker.name,
      result: biomarker.result,
      status: biomarker.status,
      percentage: biomarker.percentage,
      clinicalSignificance: this.getBiomarkerSignificance(biomarker)
    }));

    const molecularProfile = this.generateMolecularProfile(extractedData.biomarkers);
    const targetedTherapyOptions = this.getTargetedTherapyOptions(extractedData.biomarkers);

    return {
      keyBiomarkers,
      molecularProfile,
      targetedTherapyOptions
    };
  }

  /**
   * Get biomarker clinical significance
   */
  private static getBiomarkerSignificance(biomarker: ExtractedData['biomarkers'][0]): string {
    const name = biomarker.name.toLowerCase();
    const status = biomarker.status;

    const significanceMap: Record<string, Record<string, string>> = {
      'her2': {
        'positive': 'Eligible for HER2-targeted therapies (trastuzumab, pertuzumab, T-DM1). Associated with aggressive disease but good response to targeted treatment.',
        'negative': 'Not eligible for HER2-targeted therapies. Consider hormone receptor status for treatment planning.'
      },
      'er': {
        'positive': 'Eligible for endocrine therapy (tamoxifen, aromatase inhibitors). Generally indicates hormone-sensitive disease with better prognosis.',
        'negative': 'Not responsive to endocrine therapy. May benefit from chemotherapy or targeted therapies based on other markers.'
      },
      'pr': {
        'positive': 'Supports hormone receptor positive disease. Often treated with endocrine therapy in combination with ER status.',
        'negative': 'May indicate less hormone sensitivity. Treatment decisions should consider ER status and other factors.'
      },
      'ki-67': {
        'positive': biomarker.percentage && biomarker.percentage > 20
          ? 'High proliferation index (>20%) indicates rapidly dividing cells. May benefit from chemotherapy.'
          : 'Moderate proliferation index. Intermediate risk for recurrence.'
      }
    };

    return significanceMap[name]?.[status] ||
           `${biomarker.name} ${status} - Clinical significance depends on context and other biomarkers.`;
  }

  /**
   * Generate molecular profile summary
   */
  private static generateMolecularProfile(biomarkers: ExtractedData['biomarkers']): string {
    const positive = biomarkers.filter(b => b.status === 'positive').map(b => b.name);
    const negative = biomarkers.filter(b => b.status === 'negative').map(b => b.name);

    if (positive.length === 0 && negative.length === 0) {
      return 'Molecular profile not fully characterized. Additional biomarker testing may be beneficial.';
    }

    // Check for specific patterns
    const hasHER2Pos = positive.some(b => b.toLowerCase().includes('her2'));
    const hasERPos = positive.some(b => b.toLowerCase().includes('er'));
    const hasPRPos = positive.some(b => b.toLowerCase().includes('pr'));

    const hasHER2Neg = negative.some(b => b.toLowerCase().includes('her2'));
    const hasERNeg = negative.some(b => b.toLowerCase().includes('er'));
    const hasPRNeg = negative.some(b => b.toLowerCase().includes('pr'));

    // Triple negative breast cancer
    if (hasHER2Neg && hasERNeg && hasPRNeg) {
      return 'Triple-negative breast cancer (TNBC) - ER negative, PR negative, HER2 negative. May benefit from immunotherapy, PARP inhibitors, or platinum-based chemotherapy.';
    }

    // HER2-positive
    if (hasHER2Pos) {
      const hormoneStatus = hasERPos || hasPRPos ? 'hormone receptor positive' : 'hormone receptor negative';
      return `HER2-positive, ${hormoneStatus} breast cancer. Eligible for HER2-targeted therapies in combination with appropriate endocrine therapy.`;
    }

    // Hormone receptor positive, HER2 negative
    if ((hasERPos || hasPRPos) && hasHER2Neg) {
      return 'Hormone receptor positive, HER2-negative breast cancer. Primary treatment approach includes endocrine therapy. Consider CDK4/6 inhibitors and genomic testing.';
    }

    // Generic profile
    const positiveList = positive.length > 0 ? `Positive: ${positive.join(', ')}` : '';
    const negativeList = negative.length > 0 ? `Negative: ${negative.join(', ')}` : '';

    return [positiveList, negativeList].filter(Boolean).join('; ') +
           '. Treatment recommendations should be guided by multidisciplinary team assessment.';
  }

  /**
   * Get targeted therapy options based on biomarkers
   */
  private static getTargetedTherapyOptions(biomarkers: ExtractedData['biomarkers']): string[] {
    const options: string[] = [];

    for (const biomarker of biomarkers) {
      const name = biomarker.name.toLowerCase();

      if (biomarker.status === 'positive') {
        switch (name) {
          case 'her2':
            options.push('Trastuzumab (Herceptin)');
            options.push('Pertuzumab (Perjeta)');
            options.push('T-DM1 (Kadcyla)');
            options.push('Trastuzumab deruxtecan (Enhertu)');
            break;
          case 'er':
            options.push('Tamoxifen');
            options.push('Aromatase inhibitors (anastrozole, letrozole)');
            options.push('CDK4/6 inhibitors (palbociclib, ribociclib)');
            break;
          case 'pr':
            options.push('Endocrine therapy combinations');
            break;
        }
      }
    }

    // Add general options if no specific targets found
    if (options.length === 0) {
      options.push('Consider comprehensive genomic profiling');
      options.push('Evaluate for immunotherapy eligibility');
      options.push('Standard chemotherapy regimens');
    }

    return [...new Set(options)]; // Remove duplicates
  }

  /**
   * Generate laboratory results section
   */
  private static generateLaboratoryResults(extractedData: ExtractedData) {
    const keyFindings = extractedData.labResults.map(lab =>
      `${lab.test}: ${lab.value} ${lab.unit || ''} (${lab.status})`
    );

    const abnormalValues = extractedData.labResults
      .filter(lab => lab.status !== 'normal')
      .map(lab => ({
        test: lab.test,
        value: `${lab.value} ${lab.unit || ''}`,
        status: lab.status,
        significance: this.getLabSignificance(lab),
        referenceRange: lab.referenceRange
      }));

    const tumorMarkers = extractedData.labResults
      .filter(lab => this.isTumorMarker(lab.test))
      .map(lab => ({
        marker: lab.test,
        value: `${lab.value} ${lab.unit || ''}`,
        status: lab.status
      }));

    return {
      keyFindings,
      abnormalValues,
      tumorMarkers
    };
  }

  /**
   * Get laboratory significance
   */
  private static getLabSignificance(lab: ExtractedData['labResults'][0]): string {
    const testName = lab.test.toLowerCase();

    if (testName.includes('cea')) {
      return lab.status === 'high' ? 'Elevated CEA may indicate disease progression or recurrence' : 'Normal CEA is reassuring';
    }

    if (testName.includes('ca 15-3') || testName.includes('ca15-3')) {
      return lab.status === 'high' ? 'Elevated CA 15-3 may indicate active disease' : 'Normal CA 15-3';
    }

    if (testName.includes('hemoglobin')) {
      return lab.status === 'low' ? 'Anemia may require supportive care or investigation' : 'Normal hemoglobin level';
    }

    return `${lab.status} value - clinical correlation recommended`;
  }

  /**
   * Check if test is a tumor marker
   */
  private static isTumorMarker(testName: string): boolean {
    const tumorMarkers = ['cea', 'ca 15-3', 'ca15-3', 'ca 27.29', 'ca125', 'ca19-9', 'psa', 'afp'];
    return tumorMarkers.some(marker => testName.toLowerCase().includes(marker));
  }

  /**
   * Generate clinical trial recommendations section
   */
  private static generateTrialRecommendations(
    trialResults: TrialSearchResult,
    extractedData: ExtractedData
  ) {
    const highPriorityTrials = trialResults.trials
      .filter(trial => trial.matchScore >= 60 || trial.eligibilityStatus === 'eligible')
      .slice(0, 5)
      .map(trial => ({
        nctId: trial.nctId,
        title: trial.title,
        phase: trial.phase,
        status: trial.status,
        matchScore: trial.matchScore,
        eligibilityStatus: trial.eligibilityStatus,
        keyRequirements: trial.keyRequirements,
        location: trial.location,
        sponsor: trial.sponsor,
        briefSummary: trial.briefSummary,
        whyRecommended: trial.matchReasons
      }));

    const eligibilityFactors = this.assessEligibilityFactors(extractedData, trialResults);

    return {
      totalMatches: trialResults.totalMatches,
      highPriorityTrials,
      eligibilityFactors
    };
  }

  /**
   * Assess eligibility factors
   */
  private static assessEligibilityFactors(
    extractedData: ExtractedData,
    trialResults: TrialSearchResult
  ) {
    const strengths: string[] = [];
    const limitations: string[] = [];
    const missingData: string[] = [];

    // Assess strengths
    if (extractedData.medicalConditions.primaryDiagnosis &&
        extractedData.medicalConditions.primaryDiagnosis !== 'Unknown condition') {
      strengths.push('Clear primary diagnosis documented');
    }

    if (extractedData.biomarkers.length > 0) {
      strengths.push(`Biomarker data available (${extractedData.biomarkers.length} markers)`);
    }

    if (extractedData.performanceStatus.ecog !== null) {
      strengths.push('Performance status documented');
    }

    if (extractedData.patientInfo.age) {
      strengths.push('Age eligibility can be assessed');
    }

    // Assess limitations
    if (!extractedData.medicalConditions.stage) {
      limitations.push('Disease stage not clearly documented');
    }

    if (extractedData.biomarkers.length === 0) {
      limitations.push('Limited biomarker information available');
    }

    if (!extractedData.performanceStatus.ecog && !extractedData.performanceStatus.karnofsky) {
      limitations.push('Performance status not documented');
    }

    // Assess missing data
    if (!extractedData.patientInfo.age) {
      missingData.push('Patient age');
    }

    if (!extractedData.medicalConditions.stage) {
      missingData.push('Disease stage');
    }

    if (extractedData.labResults.length < 3) {
      missingData.push('Recent laboratory values');
    }

    if (!extractedData.performanceStatus.ecog) {
      missingData.push('ECOG performance status');
    }

    return { strengths, limitations, missingData };
  }

  /**
   * Generate treatment summary section
   */
  private static generateTreatmentSummary(extractedData: ExtractedData) {
    const currentMedications = extractedData.medications.map(med =>
      `${med.name}${med.dosage ? ` ${med.dosage}` : ''}${med.frequency ? ` ${med.frequency}` : ''}`
    );

    const treatmentHistory = this.generateTreatmentHistory(extractedData);
    const recommendedNextSteps = this.generateRecommendedNextSteps(extractedData);
    const monitoring = this.generateMonitoringRecommendations(extractedData);

    return {
      currentMedications,
      treatmentHistory,
      recommendedNextSteps,
      monitoring
    };
  }

  /**
   * Generate treatment history
   */
  private static generateTreatmentHistory(extractedData: ExtractedData): string[] {
    const history: string[] = [];

    if (extractedData.medications.length > 0) {
      history.push(`Currently on ${extractedData.medications.length} medications`);
    }

    // Add generic treatment history items
    history.push('Review previous treatment responses');
    history.push('Assess treatment tolerability');

    return history;
  }

  /**
   * Generate recommended next steps
   */
  private static generateRecommendedNextSteps(extractedData: ExtractedData): string[] {
    const steps: string[] = [];

    // Based on biomarkers
    if (extractedData.biomarkers.length === 0) {
      steps.push('Complete comprehensive biomarker testing');
    }

    // Based on staging
    if (!extractedData.medicalConditions.stage) {
      steps.push('Complete staging workup with imaging');
    }

    // Performance status
    if (!extractedData.performanceStatus.ecog) {
      steps.push('Document ECOG performance status');
    }

    // General recommendations
    steps.push('Discuss clinical trial options with oncology team');
    steps.push('Consider multidisciplinary tumor board review');
    steps.push('Evaluate supportive care needs');

    return steps;
  }

  /**
   * Generate monitoring recommendations
   */
  private static generateMonitoringRecommendations(extractedData: ExtractedData): string[] {
    const monitoring: string[] = [];

    // Based on current treatments
    if (extractedData.medications.length > 0) {
      monitoring.push('Monitor for treatment-related side effects');
      monitoring.push('Regular laboratory monitoring');
    }

    // Tumor markers
    const tumorMarkers = extractedData.labResults.filter(lab => this.isTumorMarker(lab.test));
    if (tumorMarkers.length > 0) {
      monitoring.push('Serial tumor marker monitoring');
    }

    // General monitoring
    monitoring.push('Regular imaging per institutional guidelines');
    monitoring.push('Symptom assessment at each visit');
    monitoring.push('Quality of life evaluation');

    return monitoring;
  }

  /**
   * Generate metadata section
   */
  private static generateMetadata(
    extractedData: ExtractedData,
    trialResults: TrialSearchResult,
    filenames: string[]
  ) {
    const dataCompleteness = this.calculateDataCompleteness(extractedData);
    const limitations = this.generateLimitations(extractedData, trialResults);

    return {
      extractionConfidence: extractedData.extractionMetadata.confidence,
      processingMethod: extractedData.extractionMetadata.processingMethod,
      dataCompleteness,
      filesProcessed: filenames,
      limitations,
      generatedBy: 'CLARA AI System',
      version: '2.0'
    };
  }

  /**
   * Calculate data completeness percentage
   */
  private static calculateDataCompleteness(extractedData: ExtractedData): number {
    let score = 0;
    let maxScore = 100;

    // Demographics (20 points)
    if (extractedData.patientInfo.age) score += 5;
    if (extractedData.patientInfo.gender) score += 5;
    if (extractedData.patientInfo.name) score += 10;

    // Medical conditions (30 points)
    if (extractedData.medicalConditions.primaryDiagnosis &&
        extractedData.medicalConditions.primaryDiagnosis !== 'Unknown condition') score += 20;
    if (extractedData.medicalConditions.stage) score += 10;

    // Biomarkers (25 points)
    score += Math.min(extractedData.biomarkers.length * 5, 25);

    // Lab results (15 points)
    score += Math.min(extractedData.labResults.length * 3, 15);

    // Performance status (10 points)
    if (extractedData.performanceStatus.ecog !== null ||
        extractedData.performanceStatus.karnofsky !== null) score += 10;

    return Math.round((score / maxScore) * 100);
  }

  /**
   * Generate limitations
   */
  private static generateLimitations(
    extractedData: ExtractedData,
    trialResults: TrialSearchResult
  ): string[] {
    const limitations: string[] = [];

    if (extractedData.extractionMetadata.confidence < 80) {
      limitations.push('Moderate confidence in data extraction - manual review recommended');
    }

    if (extractedData.biomarkers.length === 0) {
      limitations.push('No biomarker data available - limits precision matching');
    }

    if (!extractedData.medicalConditions.stage) {
      limitations.push('Disease stage not documented - affects trial eligibility assessment');
    }

    if (trialResults.totalMatches === 0) {
      limitations.push('No matching clinical trials found - consider expanding search criteria');
    }

    if (extractedData.labResults.length < 3) {
      limitations.push('Limited laboratory data available');
    }

    limitations.push('This report is for informational purposes only and should not replace clinical judgment');
    limitations.push('All clinical trial eligibility requires verification by study team');

    return limitations;
  }
}

export default StreamlinedClaraReportGenerator;