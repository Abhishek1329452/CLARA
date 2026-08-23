#!/usr/bin/env tsx
export class ReportFormatter {
    formatPipelineResults(results) {
        const reportId = `CLARA-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
        const generatedDate = new Date().toLocaleString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        return {
            report_title: this.generateReportTitle(results.patient_profile),
            executive_summary: this.generateExecutiveSummary(results),
            patient_overview: this.generatePatientOverview(results.patient_profile),
            trial_recommendations: this.generateTrialRecommendations(results.matching_results),
            detailed_analysis: this.generateDetailedAnalysis(results.matching_results),
            risk_assessment: this.generateRiskAssessment(results.matching_results),
            next_steps: this.generateNextSteps(results),
            technical_details: this.generateTechnicalDetails(results),
            generated_date: generatedDate,
            report_id: reportId
        };
    }
    generateReportTitle(patient) {
        const diagnosis = patient.primary_diagnosis || 'Medical Condition';
        const age = patient.demographics.age;
        const gender = patient.demographics.gender;
        return `CLARA Clinical Trial Matching Report
${diagnosis} • ${age}-year-old ${gender} patient
Comprehensive Analysis & Recommendations`;
    }
    generateExecutiveSummary(results) {
        const patient = results.patient_profile;
        const matches = results.matching_results;
        const highPriorityMatches = matches.matching_trials.filter(m => m.recommendation_priority === 'high').length;
        const eligibleMatches = matches.matching_trials.filter(m => m.eligibility_status === 'eligible' || m.eligibility_status === 'highly_eligible').length;
        const topMatch = matches.matching_trials[0];
        return `EXECUTIVE SUMMARY
================

Patient Profile: ${patient.demographics.age}-year-old ${patient.demographics.gender} with ${patient.primary_diagnosis || 'the presented condition'}

Key Findings:
• ${matches.matching_trials.length} clinical trials identified from ${matches.total_trials_evaluated} evaluated
• ${eligibleMatches} trials show strong eligibility potential
• ${highPriorityMatches} high-priority recommendations identified

Top Recommendation:
${topMatch ? `"${topMatch.trial_title}" (${topMatch.nct_id})
Match Score: ${topMatch.final_match_score}% | Eligibility: ${topMatch.eligibility_status.replace('_', ' ').toUpperCase()}
Priority Level: ${topMatch.recommendation_priority.toUpperCase()}` : 'No suitable trials identified at this time'}

Data Quality: ${results.patient_profile.confidence_score}% confidence in extracted medical data
Processing Time: ${results.processing_metadata.total_processing_time_ms}ms

This report provides comprehensive clinical trial recommendations based on advanced AI analysis of medical records and real-time comparison with ${matches.total_trials_evaluated} clinical trials from ClinicalTrials.gov.`;
    }
    generatePatientOverview(patient) {
        let overview = `PATIENT OVERVIEW
================

Demographics:
• Age: ${patient.demographics.age} years
• Gender: ${patient.demographics.gender}
• Patient ID: ${patient.patient_id}

Primary Diagnosis: ${patient.primary_diagnosis || 'Not specified'}
${patient.disease_stage ? `Disease Stage: ${patient.disease_stage}` : ''}

`;
        // Performance Status
        if (patient.performance_status) {
            overview += `Performance Status:
• ECOG Score: ${patient.performance_status.ecog_score || 'Not specified'}
• Karnofsky Score: ${patient.performance_status.karnofsky_score || 'Not specified'}
• Functional Assessment: ${patient.performance_status.functional_assessment || 'Not specified'}

`;
        }
        // Biomarkers
        if (patient.biomarker_profile && patient.biomarker_profile.markers.length > 0) {
            overview += `Biomarker Profile:
`;
            patient.biomarker_profile.markers.forEach(marker => {
                overview += `• ${marker.name}: ${marker.result} (${marker.positive ? 'Positive' : 'Negative'})${marker.percentage ? ` - ${marker.percentage}%` : ''}\n`;
            });
            overview += `\n`;
        }
        // Laboratory Results
        if (patient.laboratory_profile && patient.laboratory_profile.normalized_values.length > 0) {
            overview += `Laboratory Results:
`;
            patient.laboratory_profile.normalized_values.forEach(lab => {
                overview += `• ${lab.test_name}: ${lab.normalized_value}${lab.unit || ''} (${lab.status})\n`;
            });
            if (patient.laboratory_profile.computed_ratios && patient.laboratory_profile.computed_ratios.length > 0) {
                overview += `\nComputed Ratios:
`;
                patient.laboratory_profile.computed_ratios.forEach(ratio => {
                    overview += `• ${ratio.ratio_name}: ${ratio.value} - ${ratio.interpretation}\n`;
                });
            }
            overview += `\n`;
        }
        // Current Medications
        if (patient.current_medications && patient.current_medications.length > 0) {
            overview += `Current Medications:
`;
            patient.current_medications.forEach(med => {
                overview += `• ${med.name}${med.dosage ? ` - ${med.dosage}` : ''}${med.frequency ? ` (${med.frequency})` : ''}\n`;
            });
            overview += `\n`;
        }
        // Medical History
        if (patient.medical_history && patient.medical_history.length > 0) {
            overview += `Medical History:
`;
            patient.medical_history.forEach(condition => {
                overview += `• ${condition}\n`;
            });
            overview += `\n`;
        }
        overview += `Data Quality Assessment:
• Profile Confidence: ${patient.confidence_score}%
• Biomarker Data: ${patient.biomarker_profile ? 'Complete' : 'Limited'}
• Laboratory Data: ${patient.laboratory_profile ? 'Complete' : 'Limited'}
• Clinical Data: ${patient.primary_diagnosis ? 'Complete' : 'Limited'}`;
        return overview;
    }
    generateTrialRecommendations(results) {
        let recommendations = `CLINICAL TRIAL RECOMMENDATIONS
==============================

Summary: ${results.matching_trials.length} suitable trials identified from ${results.total_trials_evaluated} evaluated

`;
        if (results.matching_trials.length === 0) {
            return recommendations + `No clinical trials met the eligibility criteria for this patient at this time.

Recommendations:
• Consult with oncology specialist for alternative treatment options
• Consider expanding search criteria or checking for new trial openings
• Re-evaluate in 3-6 months as new trials become available`;
        }
        // Group by priority
        const highPriority = results.matching_trials.filter(m => m.recommendation_priority === 'high');
        const mediumPriority = results.matching_trials.filter(m => m.recommendation_priority === 'medium');
        const lowPriority = results.matching_trials.filter(m => m.recommendation_priority === 'low');
        if (highPriority.length > 0) {
            recommendations += `HIGH PRIORITY RECOMMENDATIONS (${highPriority.length})
${'-'.repeat(40)}

`;
            highPriority.slice(0, 3).forEach((trial, index) => {
                recommendations += this.formatTrialRecommendation(trial, index + 1);
            });
        }
        if (mediumPriority.length > 0) {
            recommendations += `\nMEDIUM PRIORITY RECOMMENDATIONS (${mediumPriority.length})
${'-'.repeat(42)}

`;
            mediumPriority.slice(0, 2).forEach((trial, index) => {
                recommendations += this.formatTrialRecommendation(trial, index + 1);
            });
        }
        if (lowPriority.length > 0) {
            recommendations += `\nADDITIONAL CONSIDERATIONS (${lowPriority.length})
${'-'.repeat(32)}

`;
            lowPriority.slice(0, 2).forEach((trial, index) => {
                recommendations += this.formatTrialRecommendation(trial, index + 1, true);
            });
        }
        return recommendations;
    }
    formatTrialRecommendation(trial, index, brief = false) {
        let recommendation = `${index}. ${trial.trial_title}
   Study ID: ${trial.nct_id}
   Match Score: ${trial.final_match_score}% | Eligibility: ${trial.eligibility_status.replace('_', ' ').toUpperCase()}
   Confidence: ${trial.confidence_percentage}%

`;
        if (!brief) {
            // Eligibility highlights
            const metCriteria = trial.explanation.matched_criteria.filter(c => c.match_status === 'fully_met');
            if (metCriteria.length > 0) {
                recommendation += `   ✅ Eligibility Strengths:\n`;
                metCriteria.slice(0, 3).forEach(criterion => {
                    recommendation += `      • ${criterion.criterion_description}: ${criterion.patient_value}\n`;
                });
            }
            // Potential concerns
            if (trial.explanation.conflicts.length > 0) {
                recommendation += `   ⚠️  Considerations:\n`;
                trial.explanation.conflicts.slice(0, 2).forEach(conflict => {
                    recommendation += `      • ${conflict.description}\n`;
                });
            }
            // Risk level
            recommendation += `   Risk Level: ${trial.risk_assessment.overall_risk_level.toUpperCase()}\n`;
            if (trial.risk_assessment.specific_risks.length > 0) {
                recommendation += `   Risk Factors: ${trial.risk_assessment.specific_risks.slice(0, 2).join(', ')}\n`;
            }
        }
        recommendation += `\n`;
        return recommendation;
    }
    generateDetailedAnalysis(results) {
        let analysis = `DETAILED MATCHING ANALYSIS
==========================

Algorithmic Analysis Summary:
• Total Trials Evaluated: ${results.total_trials_evaluated}
• Matching Threshold: ${results.processing_metadata.similarity_threshold_used * 100}%
• Algorithm Version: ${results.processing_metadata.matching_algorithm_version}
• Processing Time: ${results.processing_metadata.processing_time_ms}ms

Eligibility Distribution:
`;
        const statusCounts = {
            highly_eligible: results.matching_trials.filter(m => m.eligibility_status === 'highly_eligible').length,
            eligible: results.matching_trials.filter(m => m.eligibility_status === 'eligible').length,
            potentially_eligible: results.matching_trials.filter(m => m.eligibility_status === 'potentially_eligible').length,
            ineligible: results.matching_trials.filter(m => m.eligibility_status === 'ineligible').length
        };
        analysis += `• Highly Eligible: ${statusCounts.highly_eligible} trials\n`;
        analysis += `• Eligible: ${statusCounts.eligible} trials\n`;
        analysis += `• Potentially Eligible: ${statusCounts.potentially_eligible} trials\n`;
        analysis += `• Ineligible: ${statusCounts.ineligible} trials\n\n`;
        if (results.matching_trials.length > 0) {
            analysis += `Top Match Detailed Analysis:
`;
            const topMatch = results.matching_trials[0];
            analysis += this.generateDetailedTrialAnalysis(topMatch);
        }
        return analysis;
    }
    generateDetailedTrialAnalysis(trial) {
        let analysis = `Trial: ${trial.trial_title} (${trial.nct_id})
Match Score Breakdown:
• Overall Vector Similarity: ${(trial.explanation.similarity_breakdown.overall_vector_similarity * 100).toFixed(1)}%
• Demographic Match: ${(trial.explanation.similarity_breakdown.demographic_similarity * 100).toFixed(1)}%
• Biomarker Match: ${(trial.explanation.similarity_breakdown.biomarker_similarity * 100).toFixed(1)}%
• Laboratory Match: ${(trial.explanation.similarity_breakdown.lab_similarity * 100).toFixed(1)}%

Criteria Analysis:
`;
        trial.explanation.matched_criteria.forEach(criterion => {
            const status = criterion.match_status === 'fully_met' ? '✅' :
                criterion.match_status === 'partially_met' ? '🟡' : '❌';
            analysis += `${status} ${criterion.criterion_description}
   Patient: ${criterion.patient_value} | Required: ${criterion.trial_requirement}
   Confidence: ${(criterion.confidence_score * 100).toFixed(0)}%\n\n`;
        });
        if (trial.explanation.eligibility_gaps.length > 0) {
            analysis += `Data Gaps Identified:\n`;
            trial.explanation.eligibility_gaps.forEach(gap => {
                analysis += `• ${gap.missing_criterion} (${gap.importance} importance)\n  Recommendation: ${gap.recommendation}\n\n`;
            });
        }
        return analysis;
    }
    generateRiskAssessment(results) {
        let assessment = `RISK ASSESSMENT & SAFETY CONSIDERATIONS
=======================================

Overall Risk Profile Analysis:
`;
        if (results.matching_trials.length === 0) {
            return assessment + `No trials available for risk assessment.`;
        }
        const riskLevels = {
            low: results.matching_trials.filter(m => m.risk_assessment.overall_risk_level === 'low').length,
            moderate: results.matching_trials.filter(m => m.risk_assessment.overall_risk_level === 'moderate').length,
            high: results.matching_trials.filter(m => m.risk_assessment.overall_risk_level === 'high').length
        };
        assessment += `• Low Risk Trials: ${riskLevels.low}\n`;
        assessment += `• Moderate Risk Trials: ${riskLevels.moderate}\n`;
        assessment += `• High Risk Trials: ${riskLevels.high}\n\n`;
        // Common risk factors
        const allRisks = results.matching_trials.flatMap(m => m.risk_assessment.specific_risks);
        const riskCounts = allRisks.reduce((acc, risk) => {
            acc[risk] = (acc[risk] || 0) + 1;
            return acc;
        }, {});
        if (Object.keys(riskCounts).length > 0) {
            assessment += `Common Risk Factors Identified:\n`;
            Object.entries(riskCounts)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 5)
                .forEach(([risk, count]) => {
                assessment += `• ${risk} (${count} trials)\n`;
            });
            assessment += `\n`;
        }
        // Contraindications
        const allContraindications = results.matching_trials.flatMap(m => m.risk_assessment.contraindications);
        if (allContraindications.length > 0) {
            assessment += `Potential Contraindications:\n`;
            [...new Set(allContraindications)].slice(0, 3).forEach(contraindication => {
                assessment += `⚠️  ${contraindication}\n`;
            });
            assessment += `\n`;
        }
        assessment += `Risk Mitigation Recommendations:
• All trial participation should be discussed with qualified oncology specialist
• Comprehensive pre-trial screening and monitoring protocols essential
• Patient should be informed of all potential risks and benefits
• Consider second opinion for high-risk trial participation`;
        return assessment;
    }
    generateNextSteps(results) {
        let nextSteps = `RECOMMENDED NEXT STEPS
======================

Immediate Actions:
`;
        if (!results.success) {
            return nextSteps + `1. Review and reprocess medical documentation
2. Ensure all required medical data is available
3. Consult with medical team for manual review
4. Consider re-running analysis with updated information`;
        }
        const hasHighPriority = results.matching_results.matching_trials.some(m => m.recommendation_priority === 'high');
        const hasEligibleTrials = results.matching_results.matching_trials.some(m => m.eligibility_status === 'eligible' || m.eligibility_status === 'highly_eligible');
        if (hasHighPriority) {
            nextSteps += `1. 🔥 URGENT: Contact oncology specialist to discuss high-priority trial options
2. Schedule consultation within 1-2 weeks
3. Prepare comprehensive medical documentation for trial coordinators
`;
        }
        else if (hasEligibleTrials) {
            nextSteps += `1. Schedule consultation with oncology specialist
2. Review trial options and eligibility requirements
3. Prepare necessary medical documentation
`;
        }
        else {
            nextSteps += `1. Consult with oncology specialist for standard treatment options
2. Consider expanding trial search criteria
3. Monitor for new trial openings
`;
        }
        // Data gaps
        const topMatch = results.matching_results.matching_trials[0];
        if (topMatch && topMatch.explanation.eligibility_gaps.length > 0) {
            nextSteps += `\nAdditional Testing Recommended:
`;
            topMatch.explanation.eligibility_gaps
                .filter(gap => gap.importance === 'critical')
                .slice(0, 3)
                .forEach((gap, index) => {
                nextSteps += `${index + 4}. ${gap.recommendation}\n`;
            });
        }
        nextSteps += `\nPatient Resources:
• ClinicalTrials.gov for additional trial information
• National Cancer Institute (NCI) for general cancer information
• Patient advocacy organizations for support and guidance
• Second opinion consultations for complex cases

Timeline:
• Initial specialist consultation: 1-2 weeks
• Trial screening process: 2-4 weeks (if applicable)
• Treatment initiation: 4-8 weeks (varies by trial)`;
        return nextSteps;
    }
    generateTechnicalDetails(results) {
        return `TECHNICAL PROCESSING DETAILS
============================

Pipeline Processing Summary:
• Pipeline Version: ${results.processing_metadata.pipeline_version}
• Total Processing Time: ${results.processing_metadata.total_processing_time_ms}ms
• Stages Completed: ${results.processing_metadata.stages_completed.join(', ')}
• Processing Status: ${results.success ? 'Successful' : 'Failed'}

Algorithm Configuration:
• Similarity Threshold: ${results.matching_results.processing_metadata.similarity_threshold_used * 100}%
• Vector Similarity Weight: ${results.matching_results.processing_metadata.rule_weights.vector_similarity_weight}
• Criteria Match Weight: ${results.matching_results.processing_metadata.rule_weights.criteria_match_weight}
• Exclusion Penalty Weight: ${results.matching_results.processing_metadata.rule_weights.exclusion_penalty_weight}

Data Quality Metrics:
• Patient Profile Confidence: ${results.patient_profile.confidence_score}%
• Trials Processed: ${results.processed_trials}
• Matching Trials Found: ${results.matching_results.matching_trials.length}

${results.processing_metadata.errors_encountered.length > 0 ?
            `Processing Warnings:
${results.processing_metadata.errors_encountered.map(e => `• ${e}`).join('\n')}` : 'No processing errors encountered.'}

Generated: ${results.processing_metadata.generated_timestamp}
Report ID: ${results.patient_profile.patient_id}

---
This report was generated by CLARA (Clinical Trial Matching & Analysis) system using advanced AI algorithms for medical text processing, entity extraction, and clinical trial matching. The system analyzes medical records using OCR, Gemini AI, and proprietary matching algorithms to provide comprehensive trial recommendations.`;
    }
}
export default ReportFormatter;
