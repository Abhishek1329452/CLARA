import { promises as fs } from 'fs';
import path from 'path';

export interface PatientProfile {
  demographics: {
    age: number;
    gender: 'male' | 'female' | 'other';
    bmi?: number;
  };
  conditions: Array<{
    name: string;
    status: 'active' | 'resolved' | 'chronic';
    severity?: string;
    stage?: string;
    biomarkers?: Record<string, any>;
  }>;
  medications: Array<{
    name: string;
    dosage?: string;
    status: 'active' | 'stopped';
    class?: string;
  }>;
  labs: Array<{
    name: string;
    value: number;
    unit: string;
    status: 'normal' | 'abnormal' | 'critical';
    date: string;
  }>;
  performance_status?: {
    ecog?: number;
    karnofsky?: number;
  };
  prior_treatments?: Array<{
    type: 'surgery' | 'chemotherapy' | 'radiation' | 'immunotherapy';
    status: 'completed' | 'ongoing' | 'failed';
    response?: string;
  }>;
  biomarkers?: Record<string, any>;
}

export interface TrialMatch {
  nct_id: string;
  title: string;
  phase: string;
  status: string;
  cancer_type: string;
  conditions: string[];
  eligibility_criteria: string;
  enrollment: number;
  sponsor: string;
  overall_score: number;
  scoring_details: {
    demographics_score: number;
    condition_score: number;
    biomarker_score: number;
    eligibility_score: number;
    stage_compatibility: number;
    treatment_history_score: number;
    lab_compatibility: number;
    performance_status_score: number;
  };
  match_reasoning: string[];
  exclusion_risks: string[];
  confidence_level: 'high' | 'medium' | 'low';
  recommendation_priority: 'urgent' | 'high' | 'medium' | 'low';
}

export interface RecommendationReport {
  patient_summary: {
    age: number;
    primary_diagnosis: string;
    stage: string;
    key_biomarkers: Record<string, any>;
    performance_status: string;
  };
  total_trials_evaluated: number;
  recommended_trials: TrialMatch[];
  alternative_trials: TrialMatch[];
  excluded_trials: Array<{
    nct_id: string;
    title: string;
    exclusion_reason: string;
  }>;
  recommendations: {
    immediate_actions: string[];
    follow_up_testing: string[];
    consultation_suggestions: string[];
  };
  generated_at: string;
}

export class AdvancedTrialRecommendationEngine {
  private trialsData: any[] = [];

  constructor() {
    this.loadTrialsData();
  }

  private async loadTrialsData(): Promise<void> {
    try {
      const dataPath = path.join(process.cwd(), 'data', 'comprehensive_trials.json');
      const trialsData = await fs.readFile(dataPath, 'utf-8');
      this.trialsData = JSON.parse(trialsData);
      console.log(`Loaded ${this.trialsData.length} trials for recommendation engine`);
    } catch (error) {
      console.error('Error loading trials data:', error);
      this.trialsData = [];
    }
  }

  async generateRecommendations(patient: PatientProfile): Promise<RecommendationReport> {
    if (this.trialsData.length === 0) {
      await this.loadTrialsData();
    }

    const scoredTrials = this.scoreAllTrials(patient);
    const filteredTrials = this.filterEligibleTrials(scoredTrials, patient);

    // Sort by overall score
    const sortedTrials = filteredTrials.sort((a, b) => b.overall_score - a.overall_score);

    // Categorize recommendations
    const recommendedTrials = sortedTrials.filter(trial =>
      trial.overall_score >= 0.7 && trial.confidence_level !== 'low'
    ).slice(0, 5);

    const alternativeTrials = sortedTrials.filter(trial =>
      trial.overall_score >= 0.5 && trial.overall_score < 0.7
    ).slice(0, 5);

    const excludedTrials = this.trialsData
      .filter(trial => !filteredTrials.find(ft => ft.nct_id === trial.nct_id))
      .slice(0, 10)
      .map(trial => ({
        nct_id: trial.nct_id,
        title: trial.title,
        exclusion_reason: this.getExclusionReason(trial, patient)
      }));

    return {
      patient_summary: this.generatePatientSummary(patient),
      total_trials_evaluated: this.trialsData.length,
      recommended_trials: recommendedTrials,
      alternative_trials: alternativeTrials,
      excluded_trials: excludedTrials,
      recommendations: this.generateActionableRecommendations(patient, recommendedTrials),
      generated_at: new Date().toISOString()
    };
  }

  private scoreAllTrials(patient: PatientProfile): TrialMatch[] {
    return this.trialsData.map(trial => this.scoreTrialMatch(trial, patient));
  }

  private scoreTrialMatch(trial: any, patient: PatientProfile): TrialMatch {
    const scoring = {
      demographics_score: this.scoreDemographics(trial, patient),
      condition_score: this.scoreConditionMatch(trial, patient),
      biomarker_score: this.scoreBiomarkers(trial, patient),
      eligibility_score: this.scoreEligibility(trial, patient),
      stage_compatibility: this.scoreStageCompatibility(trial, patient),
      treatment_history_score: this.scoreTreatmentHistory(trial, patient),
      lab_compatibility: this.scoreLabCompatibility(trial, patient),
      performance_status_score: this.scorePerformanceStatus(trial, patient)
    };

    const weights = {
      demographics_score: 0.15,
      condition_score: 0.25,
      biomarker_score: 0.20,
      eligibility_score: 0.15,
      stage_compatibility: 0.10,
      treatment_history_score: 0.05,
      lab_compatibility: 0.05,
      performance_status_score: 0.05
    };

    const overall_score = Object.keys(scoring).reduce((total, key) => {
      return total + (scoring[key as keyof typeof scoring] * weights[key as keyof typeof weights]);
    }, 0);

    const match_reasoning = this.generateMatchReasoning(trial, patient, scoring);
    const exclusion_risks = this.identifyExclusionRisks(trial, patient);
    const confidence_level = this.calculateConfidenceLevel(scoring, overall_score);
    const recommendation_priority = this.calculatePriority(trial, patient, overall_score);

    return {
      nct_id: trial.nct_id,
      title: trial.title,
      phase: trial.phase,
      status: trial.status,
      cancer_type: trial.cancer_category,
      conditions: trial.conditions,
      eligibility_criteria: trial.eligibility_criteria,
      enrollment: trial.enrollment,
      sponsor: trial.sponsor,
      overall_score: Math.round(overall_score * 100) / 100,
      scoring_details: {
        ...scoring,
        demographics_score: Math.round(scoring.demographics_score * 100) / 100,
        condition_score: Math.round(scoring.condition_score * 100) / 100,
        biomarker_score: Math.round(scoring.biomarker_score * 100) / 100,
        eligibility_score: Math.round(scoring.eligibility_score * 100) / 100,
        stage_compatibility: Math.round(scoring.stage_compatibility * 100) / 100,
        treatment_history_score: Math.round(scoring.treatment_history_score * 100) / 100,
        lab_compatibility: Math.round(scoring.lab_compatibility * 100) / 100,
        performance_status_score: Math.round(scoring.performance_status_score * 100) / 100
      },
      match_reasoning,
      exclusion_risks,
      confidence_level,
      recommendation_priority
    };
  }

  private scoreDemographics(trial: any, patient: PatientProfile): number {
    let score = 1.0;

    // Age-based scoring
    const eligibility = trial.eligibility_criteria.toLowerCase();

    // Check for age restrictions
    const ageMatches = eligibility.match(/(\d+)\s*years?\s*(old|age)/gi);
    if (ageMatches) {
      const ages = ageMatches.map((match: string) => parseInt(match.match(/\d+/)?.[0] || '0'));
      const minAge = Math.min(...ages.filter(age => age > 0));
      const maxAge = Math.max(...ages.filter(age => age < 120));

      if (patient.demographics.age < minAge || patient.demographics.age > maxAge) {
        score *= 0.2; // Major penalty for age mismatch
      }
    }

    // General adult trial assumptions
    if (patient.demographics.age < 18) {
      score *= 0.3; // Most trials are for adults
    }

    return Math.max(0, Math.min(1, score));
  }

  private scoreConditionMatch(trial: any, patient: PatientProfile): number {
    const patientConditions = patient.conditions.map(c => c.name.toLowerCase());
    const trialConditions = trial.conditions.map((c: string) => c.toLowerCase());
    const trialTitle = trial.title.toLowerCase();
    const trialCategory = trial.cancer_category.toLowerCase();

    let score = 0;

    // Direct condition matching
    for (const patientCondition of patientConditions) {
      for (const trialCondition of trialConditions) {
        if (this.conditionsMatch(patientCondition, trialCondition)) {
          score += 0.4;
        }
      }

      // Check against trial category
      if (this.conditionsMatch(patientCondition, trialCategory)) {
        score += 0.3;
      }

      // Check title for condition mentions
      if (trialTitle.includes(patientCondition)) {
        score += 0.3;
      }
    }

    return Math.max(0, Math.min(1, score));
  }

  private conditionsMatch(condition1: string, condition2: string): boolean {
    const normalized1 = condition1.replace(/[^\w\s]/g, '').trim();
    const normalized2 = condition2.replace(/[^\w\s]/g, '').trim();

    // Direct match
    if (normalized1 === normalized2) return true;

    // Partial match for related terms
    const cancerSynonyms = {
      'glioblastoma': ['gbm', 'glioblastoma multiforme', 'brain tumor', 'brain cancer'],
      'breast cancer': ['breast carcinoma', 'mammary carcinoma'],
      'lung cancer': ['lung carcinoma', 'pulmonary carcinoma', 'nsclc', 'sclc'],
      'melanoma': ['skin cancer', 'cutaneous melanoma'],
      'prostate cancer': ['prostate carcinoma', 'prostatic carcinoma']
    };

    for (const [key, synonyms] of Object.entries(cancerSynonyms)) {
      if ((normalized1.includes(key) || synonyms.some(s => normalized1.includes(s))) &&
          (normalized2.includes(key) || synonyms.some(s => normalized2.includes(s)))) {
        return true;
      }
    }

    return false;
  }

  private scoreBiomarkers(trial: any, patient: PatientProfile): number {
    if (!patient.biomarkers) return 0.5; // Neutral if no biomarkers

    const eligibility = trial.eligibility_criteria.toLowerCase();
    let score = 0.5; // Start neutral
    let biomarkerMentions = 0;

    // Common biomarkers to check
    const biomarkerPatterns = {
      'mgmt': /mgmt/i,
      'idh1': /idh[\-\s]*1?/i,
      'egfr': /egfr/i,
      'her2': /her[\-\s]*2/i,
      'er': /estrogen.*receptor|er[\+\-]/i,
      'pr': /progesterone.*receptor|pr[\+\-]/i,
      'pd-l1': /pd[\-\s]*l?1/i
    };

    for (const [biomarker, pattern] of Object.entries(biomarkerPatterns)) {
      if (pattern.test(eligibility)) {
        biomarkerMentions++;

        if (patient.biomarkers[biomarker]) {
          score += 0.2; // Bonus for having relevant biomarker
        } else {
          score -= 0.1; // Small penalty for missing required biomarker
        }
      }
    }

    // If no biomarkers mentioned in trial, return neutral
    if (biomarkerMentions === 0) return 0.5;

    return Math.max(0, Math.min(1, score));
  }

  private scoreEligibility(trial: any, patient: PatientProfile): number {
    const eligibility = trial.eligibility_criteria.toLowerCase();
    let score = 0.7; // Start optimistic

    // Common exclusion criteria
    const exclusionPatterns = [
      { pattern: /pregnancy|pregnant/i, applicable: patient.demographics.gender === 'female' },
      { pattern: /age.*under.*(\d+)/i, applicable: true },
      { pattern: /ecog.*[3-4]/i, applicable: patient.performance_status?.ecog !== undefined },
      { pattern: /karnofsky.*[0-5]/i, applicable: patient.performance_status?.karnofsky !== undefined }
    ];

    for (const exclusion of exclusionPatterns) {
      if (exclusion.applicable && exclusion.pattern.test(eligibility)) {
        score -= 0.2;
      }
    }

    // Performance status check
    if (patient.performance_status?.ecog !== undefined) {
      if (eligibility.includes('ecog') && patient.performance_status.ecog > 2) {
        score -= 0.3;
      }
    }

    return Math.max(0, Math.min(1, score));
  }

  private scoreStageCompatibility(trial: any, patient: PatientProfile): number {
    const primaryCondition = patient.conditions.find(c => c.status === 'active');
    if (!primaryCondition?.stage) return 0.5;

    const eligibility = trial.eligibility_criteria.toLowerCase();
    const stage = primaryCondition.stage.toLowerCase();

    // Look for stage mentions in eligibility
    if (eligibility.includes(stage)) {
      return 0.9;
    }

    // Check for stage patterns
    if (stage.includes('iv') || stage.includes('4')) {
      if (eligibility.includes('metastatic') || eligibility.includes('advanced')) {
        return 0.8;
      }
    }

    return 0.5; // Neutral if no clear stage matching
  }

  private scoreTreatmentHistory(trial: any, patient: PatientProfile): number {
    if (!patient.prior_treatments?.length) return 0.6;

    const eligibility = trial.eligibility_criteria.toLowerCase();
    let score = 0.6;

    // Check for treatment-related exclusions
    const failedTreatments = patient.prior_treatments.filter(t => t.status === 'failed');

    if (failedTreatments.length > 0) {
      if (eligibility.includes('prior.*treatment') || eligibility.includes('previously.*treated')) {
        score += 0.2; // Good for trials that accept prior treatment
      }
    }

    return Math.max(0, Math.min(1, score));
  }

  private scoreLabCompatibility(trial: any, patient: PatientProfile): number {
    if (!patient.labs.length) return 0.5;

    const eligibility = trial.eligibility_criteria.toLowerCase();
    let score = 0.5;

    // Check for lab value requirements
    const criticalLabs = patient.labs.filter(lab => lab.status === 'critical');
    const abnormalLabs = patient.labs.filter(lab => lab.status === 'abnormal');

    if (criticalLabs.length > 0) {
      score -= 0.3; // Penalty for critical lab values
    }

    if (abnormalLabs.length > 2) {
      score -= 0.1; // Small penalty for multiple abnormal labs
    }

    return Math.max(0, Math.min(1, score));
  }

  private scorePerformanceStatus(trial: any, patient: PatientProfile): number {
    if (!patient.performance_status) return 0.5;

    const eligibility = trial.eligibility_criteria.toLowerCase();
    let score = 0.7;

    if (patient.performance_status.ecog !== undefined) {
      if (patient.performance_status.ecog <= 1) {
        score = 0.9; // Good performance status
      } else if (patient.performance_status.ecog <= 2) {
        score = 0.6; // Moderate performance status
      } else {
        score = 0.2; // Poor performance status limits options
      }
    }

    return score;
  }

  private generateMatchReasoning(trial: any, patient: PatientProfile, scoring: any): string[] {
    const reasons: string[] = [];

    if (scoring.condition_score > 0.7) {
      reasons.push(`Strong condition match: Patient's condition aligns well with trial focus`);
    }

    if (scoring.biomarker_score > 0.7) {
      reasons.push(`Biomarker compatibility: Patient has relevant biomarkers for this trial`);
    }

    if (scoring.demographics_score > 0.8) {
      reasons.push(`Demographic fit: Patient meets age and gender requirements`);
    }

    if (trial.phase === 'PHASE1' && patient.prior_treatments?.some(t => t.status === 'failed')) {
      reasons.push(`Phase I trial appropriate for patient with failed prior treatments`);
    }

    if (trial.phase === 'PHASE3' && !patient.prior_treatments?.length) {
      reasons.push(`Phase III trial suitable for treatment-naive patient`);
    }

    return reasons;
  }

  private identifyExclusionRisks(trial: any, patient: PatientProfile): string[] {
    const risks: string[] = [];
    const eligibility = trial.eligibility_criteria.toLowerCase();

    if (patient.performance_status?.ecog && patient.performance_status.ecog > 2) {
      risks.push(`Poor performance status (ECOG ${patient.performance_status.ecog}) may exclude patient`);
    }

    if (patient.labs.some(lab => lab.status === 'critical')) {
      risks.push(`Critical lab values may require stabilization before enrollment`);
    }

    if (eligibility.includes('prior.*treatment') && !patient.prior_treatments?.length) {
      risks.push(`Trial may require prior treatment experience`);
    }

    return risks;
  }

  private calculateConfidenceLevel(scoring: any, overall_score: number): 'high' | 'medium' | 'low' {
    const keyScores = [scoring.condition_score, scoring.demographics_score, scoring.eligibility_score];
    const minKeyScore = Math.min(...keyScores);

    if (overall_score >= 0.8 && minKeyScore >= 0.7) {
      return 'high';
    } else if (overall_score >= 0.6 && minKeyScore >= 0.5) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  private calculatePriority(trial: any, patient: PatientProfile, overall_score: number): 'urgent' | 'high' | 'medium' | 'low' {
    const hasAggressiveCondition = patient.conditions.some(c =>
      c.name.toLowerCase().includes('glioblastoma') ||
      c.stage?.includes('IV') ||
      c.severity === 'severe'
    );

    const hasFailedTreatments = patient.prior_treatments?.some(t => t.status === 'failed');

    if (hasAggressiveCondition && overall_score >= 0.8) {
      return 'urgent';
    } else if ((hasAggressiveCondition || hasFailedTreatments) && overall_score >= 0.7) {
      return 'high';
    } else if (overall_score >= 0.6) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  private filterEligibleTrials(trials: TrialMatch[], patient: PatientProfile): TrialMatch[] {
    return trials.filter(trial => {
      // Basic eligibility filters
      if (trial.overall_score < 0.3) return false;
      if (trial.confidence_level === 'low' && trial.overall_score < 0.5) return false;

      // Hard exclusions
      if (patient.demographics.age < 18 && !trial.eligibility_criteria.toLowerCase().includes('pediatric')) {
        return false;
      }

      return true;
    });
  }

  private getExclusionReason(trial: any, patient: PatientProfile): string {
    const reasons: string[] = [];

    // Check age
    if (patient.demographics.age < 18) {
      reasons.push('Patient under 18, adult trial');
    }

    // Check conditions
    const hasMatchingCondition = patient.conditions.some(condition =>
      trial.conditions.some((tc: string) =>
        this.conditionsMatch(condition.name, tc)
      ) || this.conditionsMatch(condition.name, trial.cancer_category)
    );

    if (!hasMatchingCondition) {
      reasons.push('No matching medical condition');
    }

    // Check performance status
    if (patient.performance_status?.ecog && patient.performance_status.ecog > 3) {
      reasons.push('Performance status too poor');
    }

    return reasons.length > 0 ? reasons.join('; ') : 'Multiple eligibility criteria not met';
  }

  private generatePatientSummary(patient: PatientProfile): any {
    const primaryCondition = patient.conditions.find(c => c.status === 'active') || patient.conditions[0];

    return {
      age: patient.demographics.age,
      primary_diagnosis: primaryCondition?.name || 'Not specified',
      stage: primaryCondition?.stage || 'Not specified',
      key_biomarkers: patient.biomarkers || {},
      performance_status: patient.performance_status?.ecog !== undefined
        ? `ECOG ${patient.performance_status.ecog}`
        : patient.performance_status?.karnofsky !== undefined
        ? `Karnofsky ${patient.performance_status.karnofsky}`
        : 'Not assessed'
    };
  }

  private generateActionableRecommendations(patient: PatientProfile, recommendedTrials: TrialMatch[]): any {
    const recommendations = {
      immediate_actions: [] as string[],
      follow_up_testing: [] as string[],
      consultation_suggestions: [] as string[]
    };

    if (recommendedTrials.length > 0) {
      recommendations.immediate_actions.push(
        `Contact trial coordinators for top ${Math.min(3, recommendedTrials.length)} recommended trials`
      );

      if (recommendedTrials.some(t => t.recommendation_priority === 'urgent')) {
        recommendations.immediate_actions.push('Urgent consultation recommended due to aggressive disease');
      }
    }

    // Follow-up testing suggestions
    if (!patient.performance_status) {
      recommendations.follow_up_testing.push('Obtain ECOG or Karnofsky performance status assessment');
    }

    if (!patient.biomarkers || Object.keys(patient.biomarkers).length === 0) {
      recommendations.follow_up_testing.push('Consider biomarker testing (MGMT, IDH1, HER2, etc.) based on diagnosis');
    }

    if (patient.labs.some(lab => lab.status === 'abnormal')) {
      recommendations.follow_up_testing.push('Repeat abnormal lab values before trial enrollment');
    }

    // Consultation suggestions
    if (recommendedTrials.length === 0) {
      recommendations.consultation_suggestions.push('Consider second opinion consultation');
      recommendations.consultation_suggestions.push('Explore compassionate use programs');
    }

    if (recommendedTrials.some(t => t.phase === 'PHASE1')) {
      recommendations.consultation_suggestions.push('Discuss risks and benefits of early-phase trials');
    }

    return recommendations;
  }
}