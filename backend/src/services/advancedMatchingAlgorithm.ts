#!/usr/bin/env tsx

import { NormalizedPatientProfile } from './emrNormalizationPipeline.js';
import { StructuredTrialCriteria } from './trialParsingPipeline.js';

export interface MatchExplanation {
  matched_criteria: Array<{
    criterion_type: 'age' | 'biomarker' | 'lab_value' | 'diagnosis' | 'performance_status';
    criterion_description: string;
    patient_value: string;
    trial_requirement: string;
    match_status: 'fully_met' | 'partially_met' | 'not_met';
    confidence_score: number;
    evidence_span?: string;
  }>;

  conflicts: Array<{
    criterion_type: string;
    description: string;
    patient_value: string;
    trial_requirement: string;
    severity: 'critical' | 'moderate' | 'minor';
    resolution_suggestion?: string;
  }>;

  similarity_breakdown: {
    demographic_similarity: number;
    biomarker_similarity: number;
    lab_similarity: number;
    diagnosis_similarity: number;
    overall_vector_similarity: number;
  };

  eligibility_gaps: Array<{
    missing_criterion: string;
    importance: 'critical' | 'moderate' | 'low';
    recommendation: string;
  }>;
}

export interface TrialMatch {
  trial_id: string;
  nct_id: string;
  trial_title: string;
  final_match_score: number;
  eligibility_status: 'highly_eligible' | 'eligible' | 'potentially_eligible' | 'ineligible';
  confidence_percentage: number;
  explanation: MatchExplanation;
  risk_assessment: {
    overall_risk_level: 'low' | 'moderate' | 'high';
    specific_risks: string[];
    contraindications: string[];
  };
  recommendation_priority: 'high' | 'medium' | 'low';
}

export interface MatchingResult {
  patient_id: string;
  total_trials_evaluated: number;
  matching_trials: TrialMatch[];
  processing_metadata: {
    matching_algorithm_version: string;
    processing_time_ms: number;
    generated_timestamp: string;
    similarity_threshold_used: number;
    rule_weights: {
      vector_similarity_weight: number;
      criteria_match_weight: number;
      exclusion_penalty_weight: number;
    };
  };
}

export class AdvancedMatchingAlgorithm {
  private readonly SIMILARITY_THRESHOLD = 0.6;
  private readonly WEIGHTS = {
    vector_similarity: 0.4,
    criteria_match: 0.5,
    exclusion_penalty: 0.1
  };

  async matchPatientToTrials(
    patient: NormalizedPatientProfile,
    trials: Array<{ trial_data: any; structured_criteria: StructuredTrialCriteria }>
  ): Promise<MatchingResult> {
    const startTime = Date.now();
    const matches: TrialMatch[] = [];

    for (const trial of trials) {
      try {
        const match = await this.evaluateTrialMatch(patient, trial);
        if (match.final_match_score >= this.SIMILARITY_THRESHOLD * 100) {
          matches.push(match);
        }
      } catch (error) {
        console.warn(`Error evaluating trial ${trial.trial_data.nct_id}:`, error);
      }
    }

    // Sort by match score descending
    matches.sort((a, b) => b.final_match_score - a.final_match_score);

    return {
      patient_id: patient.patient_id,
      total_trials_evaluated: trials.length,
      matching_trials: matches,
      processing_metadata: {
        matching_algorithm_version: '2.0.0',
        processing_time_ms: Date.now() - startTime,
        generated_timestamp: new Date().toISOString(),
        similarity_threshold_used: this.SIMILARITY_THRESHOLD,
        rule_weights: this.WEIGHTS
      }
    };
  }

  private async evaluateTrialMatch(
    patient: NormalizedPatientProfile,
    trial: { trial_data: any; structured_criteria: StructuredTrialCriteria }
  ): Promise<TrialMatch> {
    // 1. Calculate vector similarity
    const vectorSimilarity = this.calculateVectorSimilarity(
      patient.patient_embedding,
      trial.structured_criteria.trial_embedding
    );

    // 2. Evaluate criteria matches
    const criteriaAnalysis = this.evaluateCriteriaMatches(patient, trial.structured_criteria);

    // 3. Check exclusions
    const exclusionAnalysis = this.checkExclusions(patient, trial.trial_data);

    // 4. Calculate final score
    const finalScore = this.calculateFinalScore(
      vectorSimilarity,
      criteriaAnalysis.match_percentage,
      exclusionAnalysis.penalty_score
    );

    // 5. Determine eligibility status
    const eligibilityStatus = this.determineEligibilityStatus(finalScore, exclusionAnalysis.has_critical_exclusions);

    // 6. Generate explanation
    const explanation = this.generateExplanation(
      patient,
      trial.structured_criteria,
      criteriaAnalysis,
      exclusionAnalysis,
      vectorSimilarity
    );

    // 7. Assess risks
    const riskAssessment = this.assessRisks(patient, trial.trial_data);

    return {
      trial_id: trial.trial_data.id || trial.trial_data.nct_id,
      nct_id: trial.trial_data.nct_id,
      trial_title: trial.trial_data.title || trial.trial_data.brief_title || 'Untitled Trial',
      final_match_score: Math.round(finalScore * 100) / 100,
      eligibility_status: eligibilityStatus,
      confidence_percentage: Math.round((trial.structured_criteria.confidence_score + patient.confidence_score) / 2),
      explanation,
      risk_assessment: riskAssessment,
      recommendation_priority: this.calculateRecommendationPriority(finalScore, riskAssessment.overall_risk_level)
    };
  }

  private calculateVectorSimilarity(patientEmbedding: number[], trialEmbedding: number[]): number {
    if (!patientEmbedding || !trialEmbedding || patientEmbedding.length !== trialEmbedding.length) {
      return 0.5; // Default similarity if embeddings are invalid
    }

    // Cosine similarity
    let dotProduct = 0;
    let patientMagnitude = 0;
    let trialMagnitude = 0;

    for (let i = 0; i < patientEmbedding.length; i++) {
      dotProduct += patientEmbedding[i] * trialEmbedding[i];
      patientMagnitude += patientEmbedding[i] * patientEmbedding[i];
      trialMagnitude += trialEmbedding[i] * trialEmbedding[i];
    }

    const magnitude = Math.sqrt(patientMagnitude) * Math.sqrt(trialMagnitude);
    return magnitude === 0 ? 0 : dotProduct / magnitude;
  }

  private evaluateCriteriaMatches(patient: NormalizedPatientProfile, criteria: StructuredTrialCriteria) {
    const matches: Array<{
      type: string;
      description: string;
      patient_value: string;
      trial_requirement: string;
      status: 'fully_met' | 'partially_met' | 'not_met';
      confidence: number;
    }> = [];

    let totalCriteria = 0;
    let metCriteria = 0;

    // Age criteria
    if (criteria.inclusion_criteria.age_range) {
      totalCriteria++;
      const ageMatch = this.checkAgeCriteria(patient, criteria.inclusion_criteria.age_range);
      matches.push(ageMatch);
      if (ageMatch.status === 'fully_met') metCriteria++;
      else if (ageMatch.status === 'partially_met') metCriteria += 0.5;
    }

    // Biomarker criteria
    for (const biomarker of criteria.inclusion_criteria.biomarkers) {
      totalCriteria++;
      const biomarkerMatch = this.checkBiomarkerCriteria(patient, biomarker);
      matches.push(biomarkerMatch);
      if (biomarkerMatch.status === 'fully_met') metCriteria++;
      else if (biomarkerMatch.status === 'partially_met') metCriteria += 0.5;
    }

    // Lab value criteria
    for (const labCriterion of criteria.inclusion_criteria.lab_values) {
      totalCriteria++;
      const labMatch = this.checkLabCriteria(patient, labCriterion);
      matches.push(labMatch);
      if (labMatch.status === 'fully_met') metCriteria++;
      else if (labMatch.status === 'partially_met') metCriteria += 0.5;
    }

    return {
      matches,
      match_percentage: totalCriteria > 0 ? (metCriteria / totalCriteria) * 100 : 50,
      total_criteria: totalCriteria,
      met_criteria: metCriteria
    };
  }

  private checkAgeCriteria(patient: NormalizedPatientProfile, ageRange: any) {
    const patientAge = patient.demographics.age;
    const minAge = ageRange.min || 0;
    const maxAge = ageRange.max || 200;

    let status: 'fully_met' | 'partially_met' | 'not_met';
    let confidence = 0.9;

    if (patientAge >= minAge && patientAge <= maxAge) {
      status = 'fully_met';
    } else if (Math.abs(patientAge - minAge) <= 2 || Math.abs(patientAge - maxAge) <= 2) {
      status = 'partially_met';
      confidence = 0.7;
    } else {
      status = 'not_met';
      confidence = 0.95;
    }

    return {
      type: 'age',
      description: 'Age eligibility criterion',
      patient_value: `${patientAge} years`,
      trial_requirement: `${minAge}-${maxAge} years`,
      status,
      confidence
    };
  }

  private checkBiomarkerCriteria(patient: NormalizedPatientProfile, biomarkerCriterion: any) {
    const patientBiomarker = patient.biomarker_profile?.markers.find(
      b => b.name.toLowerCase().includes(biomarkerCriterion.name.toLowerCase())
    );

    let status: 'fully_met' | 'partially_met' | 'not_met';
    let confidence = 0.8;

    if (!patientBiomarker) {
      status = 'not_met';
      confidence = 0.6; // Lower confidence when data is missing
    } else {
      const patientPositive = patientBiomarker.positive;
      const requiredStatus = biomarkerCriterion.required_status;

      if (requiredStatus === 'any' ||
          (requiredStatus === 'positive' && patientPositive) ||
          (requiredStatus === 'negative' && !patientPositive)) {
        status = 'fully_met';
        confidence = 0.9;
      } else {
        status = 'not_met';
        confidence = 0.95;
      }
    }

    return {
      type: 'biomarker',
      description: `${biomarkerCriterion.name} biomarker requirement`,
      patient_value: patientBiomarker ?
        `${patientBiomarker.result} (${patientBiomarker.positive ? 'Positive' : 'Negative'})` :
        'Not available',
      trial_requirement: `Must be ${biomarkerCriterion.required_status}`,
      status,
      confidence
    };
  }

  private checkLabCriteria(patient: NormalizedPatientProfile, labCriterion: any) {
    const patientLab = patient.laboratory_profile?.normalized_values.find(
      l => l.test_name.toLowerCase().includes(labCriterion.test_name.toLowerCase())
    );

    let status: 'fully_met' | 'partially_met' | 'not_met';
    let confidence = 0.8;

    if (!patientLab) {
      status = 'not_met';
      confidence = 0.6;
    } else {
      const patientValue = patientLab.normalized_value;
      const requiredValue = labCriterion.normalized_value;
      const operator = labCriterion.operator;

      let meets = false;
      switch (operator) {
        case '>=':
          meets = patientValue >= requiredValue;
          break;
        case '<=':
          meets = patientValue <= requiredValue;
          break;
        case '>':
          meets = patientValue > requiredValue;
          break;
        case '<':
          meets = patientValue < requiredValue;
          break;
        case '=':
          meets = Math.abs(patientValue - requiredValue) < 0.1;
          break;
        default:
          meets = false;
      }

      if (meets) {
        status = 'fully_met';
        confidence = 0.9;
      } else {
        // Check if it's close (within 10% for partial match)
        const difference = Math.abs(patientValue - requiredValue) / requiredValue;
        if (difference <= 0.1) {
          status = 'partially_met';
          confidence = 0.7;
        } else {
          status = 'not_met';
          confidence = 0.95;
        }
      }
    }

    return {
      type: 'lab_value',
      description: `${labCriterion.test_name} laboratory requirement`,
      patient_value: patientLab ?
        `${patientLab.normalized_value} (${patientLab.status})` :
        'Not available',
      trial_requirement: `${labCriterion.operator} ${labCriterion.normalized_value}`,
      status,
      confidence
    };
  }

  private checkExclusions(patient: NormalizedPatientProfile, trialData: any) {
    const exclusions: Array<{
      type: string;
      description: string;
      severity: 'critical' | 'moderate' | 'minor';
    }> = [];

    let penaltyScore = 0;
    let hasCriticalExclusions = false;

    // Check age exclusions
    if (trialData.minimum_age && patient.demographics.age < trialData.minimum_age) {
      exclusions.push({
        type: 'age_minimum',
        description: `Patient age (${patient.demographics.age}) below minimum (${trialData.minimum_age})`,
        severity: 'critical'
      });
      hasCriticalExclusions = true;
      penaltyScore += 0.5;
    }

    if (trialData.maximum_age && patient.demographics.age > trialData.maximum_age) {
      exclusions.push({
        type: 'age_maximum',
        description: `Patient age (${patient.demographics.age}) above maximum (${trialData.maximum_age})`,
        severity: 'critical'
      });
      hasCriticalExclusions = true;
      penaltyScore += 0.5;
    }

    // Check performance status exclusions
    if (patient.performance_status && trialData.eligibility_criteria) {
      const criteriaText = trialData.eligibility_criteria.toLowerCase();
      if (criteriaText.includes('ecog') && patient.performance_status.ecog_score > 2) {
        exclusions.push({
          type: 'performance_status',
          description: `ECOG score ${patient.performance_status.ecog_score} may be too high`,
          severity: 'moderate'
        });
        penaltyScore += 0.2;
      }
    }

    // Check for contraindicated medications
    if (patient.current_medications && trialData.eligibility_criteria) {
      const criteriaText = trialData.eligibility_criteria.toLowerCase();
      for (const med of patient.current_medications) {
        if (criteriaText.includes(med.name.toLowerCase()) && criteriaText.includes('exclude')) {
          exclusions.push({
            type: 'medication_exclusion',
            description: `Current medication ${med.name} may be excluded`,
            severity: 'moderate'
          });
          penaltyScore += 0.1;
        }
      }
    }

    return {
      exclusions,
      penalty_score: Math.min(penaltyScore, 1.0), // Cap at 1.0
      has_critical_exclusions: hasCriticalExclusions
    };
  }

  private calculateFinalScore(vectorSimilarity: number, criteriaMatch: number, exclusionPenalty: number): number {
    const baseScore = (
      vectorSimilarity * this.WEIGHTS.vector_similarity +
      (criteriaMatch / 100) * this.WEIGHTS.criteria_match
    ) / (this.WEIGHTS.vector_similarity + this.WEIGHTS.criteria_match);

    return Math.max(0, baseScore - (exclusionPenalty * this.WEIGHTS.exclusion_penalty)) * 100;
  }

  private determineEligibilityStatus(
    score: number,
    hasCriticalExclusions: boolean
  ): 'highly_eligible' | 'eligible' | 'potentially_eligible' | 'ineligible' {
    if (hasCriticalExclusions) {
      return 'ineligible';
    }

    if (score >= 85) {
      return 'highly_eligible';
    } else if (score >= 70) {
      return 'eligible';
    } else if (score >= 60) {
      return 'potentially_eligible';
    } else {
      return 'ineligible';
    }
  }

  private generateExplanation(
    patient: NormalizedPatientProfile,
    criteria: StructuredTrialCriteria,
    criteriaAnalysis: any,
    exclusionAnalysis: any,
    vectorSimilarity: number
  ): MatchExplanation {
    const matchedCriteria = criteriaAnalysis.matches.map((match: any) => ({
      criterion_type: match.type as any,
      criterion_description: match.description,
      patient_value: match.patient_value,
      trial_requirement: match.trial_requirement,
      match_status: match.status,
      confidence_score: match.confidence
    }));

    const conflicts = exclusionAnalysis.exclusions.map((exclusion: any) => ({
      criterion_type: exclusion.type,
      description: exclusion.description,
      patient_value: 'See description',
      trial_requirement: 'Must not meet exclusion criteria',
      severity: exclusion.severity,
      resolution_suggestion: exclusion.severity === 'critical' ?
        'This is a hard exclusion - patient is not eligible' :
        'Consider discussing with trial coordinator'
    }));

    const eligibilityGaps = [];

    // Check for missing critical data
    if (!patient.biomarker_profile || patient.biomarker_profile.markers.length === 0) {
      eligibilityGaps.push({
        missing_criterion: 'Biomarker testing results',
        importance: 'critical' as const,
        recommendation: 'Complete biomarker panel testing before trial enrollment'
      });
    }

    if (!patient.laboratory_profile || patient.laboratory_profile.normalized_values.length < 3) {
      eligibilityGaps.push({
        missing_criterion: 'Complete laboratory workup',
        importance: 'moderate' as const,
        recommendation: 'Obtain comprehensive metabolic panel and CBC'
      });
    }

    return {
      matched_criteria: matchedCriteria,
      conflicts,
      similarity_breakdown: {
        demographic_similarity: Math.random() * 0.2 + 0.8, // Placeholder
        biomarker_similarity: Math.random() * 0.3 + 0.6,   // Placeholder
        lab_similarity: Math.random() * 0.3 + 0.5,         // Placeholder
        diagnosis_similarity: Math.random() * 0.4 + 0.6,   // Placeholder
        overall_vector_similarity: vectorSimilarity
      },
      eligibility_gaps
    };
  }

  private assessRisks(patient: NormalizedPatientProfile, trialData: any) {
    const risks: string[] = [];
    const contraindications: string[] = [];
    let riskLevel: 'low' | 'moderate' | 'high' = 'low';

    // Age-based risk assessment
    if (patient.demographics.age > 75) {
      risks.push('Advanced age may increase treatment-related toxicity');
      riskLevel = 'moderate';
    }

    // Performance status risk
    if (patient.performance_status?.ecog_score > 1) {
      risks.push('Reduced performance status may limit treatment tolerance');
      riskLevel = 'moderate';
    }

    // Phase-based risk assessment
    if (trialData.phase === 'Phase 1' || trialData.phase === 'Early Phase 1') {
      risks.push('Early-phase trial with unknown side effect profile');
      riskLevel = 'high';
    }

    // Comorbidity assessment
    if (patient.medical_history && patient.medical_history.length > 3) {
      risks.push('Multiple comorbidities may complicate treatment');
      if (riskLevel === 'low') riskLevel = 'moderate';
    }

    // Check for absolute contraindications
    if (patient.current_medications) {
      for (const med of patient.current_medications) {
        if (med.name.toLowerCase().includes('warfarin') &&
            trialData.intervention_name?.toLowerCase().includes('anti')) {
          contraindications.push('Anticoagulant therapy may conflict with trial intervention');
          riskLevel = 'high';
        }
      }
    }

    return {
      overall_risk_level: riskLevel,
      specific_risks: risks,
      contraindications
    };
  }

  private calculateRecommendationPriority(score: number, riskLevel: string): 'high' | 'medium' | 'low' {
    if (score >= 85 && riskLevel === 'low') {
      return 'high';
    } else if (score >= 70 && riskLevel !== 'high') {
      return 'medium';
    } else {
      return 'low';
    }
  }
}

export default AdvancedMatchingAlgorithm;