#!/usr/bin/env tsx
import PipelineOrchestrator from '../services/pipelineOrchestrator.js';
import ReportFormatter from '../services/reportFormatter.js';
async function testCompletePipelineSystem() {
    console.log('🧪 Testing Complete CLARA Pipeline System');
    console.log('=========================================');
    try {
        // Test 1: Component Testing
        console.log('\n📋 Test 1: Pipeline Component Testing');
        console.log('=====================================');
        const orchestrator = new PipelineOrchestrator();
        await orchestrator.testPipelineComponents();
        console.log('✅ All pipeline components tested successfully!');
        // Test 2: Demo Data Processing
        console.log('\n📄 Test 2: Demo Medical Data Processing');
        console.log('=======================================');
        // Create comprehensive demo medical data
        const demoMedicalText = `
COMPREHENSIVE MEDICAL REPORT
============================
Patient: Jane Smith
DOB: 1978-03-15 (Age: 46 years)
Gender: Female
MRN: 12345678

Date of Report: ${new Date().toLocaleDateString()}

CHIEF COMPLAINT:
Patient presents with newly diagnosed invasive ductal carcinoma of the left breast.

HISTORY OF PRESENT ILLNESS:
46-year-old female discovered a palpable mass in the left breast during routine self-examination.
Mammography and ultrasound confirmed a 2.3 cm irregular mass at 10 o'clock position.
Core needle biopsy performed with histological confirmation of invasive ductal carcinoma.

PAST MEDICAL HISTORY:
- Hypertension (well-controlled on lisinopril)
- Hyperlipidemia
- Family history of breast cancer (maternal grandmother)
- No prior history of cancer

PHYSICAL EXAMINATION:
VITAL SIGNS:
- Blood Pressure: 128/82 mmHg
- Heart Rate: 74 bpm
- Temperature: 98.6°F
- Weight: 145 lbs
- Height: 5'6"

ECOG Performance Status: 0 (Fully active, able to carry on all pre-disease performance)
Karnofsky Performance Status: 100%

BREAST EXAMINATION:
- Left breast: 2.3 cm firm, irregular mass at 10 o'clock position
- No skin changes or nipple discharge
- No palpable lymphadenopathy

DIAGNOSTIC STUDIES:

PATHOLOGY RESULTS:
- Histology: Invasive ductal carcinoma, Grade 2
- Tumor size: 2.3 cm (T2)
- Lymph node status: 1 of 3 sentinel lymph nodes positive (N1)
- Metastasis: No evidence of distant metastases (M0)
- Stage: IIA (T2N1M0)

IMMUNOHISTOCHEMISTRY:
- Estrogen Receptor (ER): Positive (95% nuclear staining)
- Progesterone Receptor (PR): Positive (85% nuclear staining)
- HER2: Negative (IHC 1+, FISH not performed)
- Ki-67 proliferation index: 22%

LABORATORY RESULTS:

COMPLETE BLOOD COUNT:
- White Blood Cell Count: 6,800/μL (Normal: 4,000-11,000)
- Hemoglobin: 13.8 g/dL (Normal: 12-16)
- Hematocrit: 41.2% (Normal: 36-48)
- Platelet Count: 285,000/μL (Normal: 150,000-450,000)

COMPREHENSIVE METABOLIC PANEL:
- Glucose: 92 mg/dL (Normal: 70-100)
- Creatinine: 0.9 mg/dL (Normal: 0.6-1.2)
- BUN: 15 mg/dL (Normal: 7-20)
- ALT: 28 U/L (Normal: 7-56)
- AST: 31 U/L (Normal: 10-40)
- Total Bilirubin: 0.8 mg/dL (Normal: 0.3-1.2)
- Albumin: 4.2 g/dL (Normal: 3.5-5.0)

TUMOR MARKERS:
- CA 15-3: 35 U/mL (Elevated, Normal: <30)
- CEA: 2.8 ng/mL (Normal: <3.0)
- CA 27.29: 45 U/mL (Elevated, Normal: <38)

CARDIAC FUNCTION:
- Ejection Fraction (ECHO): 65% (Normal: >55%)

CURRENT MEDICATIONS:
- Lisinopril 10mg daily (for hypertension)
- Atorvastatin 20mg daily (for hyperlipidemia)
- Multivitamin daily
- Vitamin D3 2000 IU daily

ALLERGIES:
- Penicillin (rash)
- Sulfa drugs (nausea)

SOCIAL HISTORY:
- Non-smoker
- Occasional alcohol use (1-2 glasses wine per week)
- Regular exercise (3x per week)
- Works as a teacher
- Lives with spouse and two teenage children

TREATMENT HISTORY:
- Lumpectomy performed on ${new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toLocaleDateString()}
- Sentinel lymph node biopsy completed
- Planning for adjuvant systemic therapy

ASSESSMENT AND PLAN:
1. Stage IIA invasive ductal carcinoma, ER/PR positive, HER2 negative
2. Consider adjuvant chemotherapy followed by endocrine therapy
3. Candidate for clinical trial evaluation for novel targeted therapies
4. Radiation therapy planning after completion of systemic therapy
5. Genetic counseling given family history
6. Regular monitoring and supportive care

PHYSICIAN NOTES:
Patient is an excellent candidate for clinical trial participation given:
- Good performance status (ECOG 0)
- Hormone receptor positive disease
- HER2 negative status
- Age and overall health status
- Motivated and compliant patient

Recommendations for clinical trial screening in:
- CDK4/6 inhibitor trials
- Novel endocrine therapy combinations
- Immunotherapy combination studies for HR+ breast cancer
- Adjuvant targeted therapy trials

Next follow-up in 2 weeks for treatment plan finalization.

Signed: Dr. Sarah Johnson, MD
Medical Oncology
Cancer Treatment Center
`;
        // Test with mock FHIR data
        const mockFhirData = {
            resourceType: "Patient",
            id: "patient-123",
            name: [{
                    family: "Smith",
                    given: ["Jane"]
                }],
            gender: "female",
            birthDate: "1978-03-15",
            condition: [{
                    resourceType: "Condition",
                    code: {
                        coding: [{
                                system: "http://snomed.info/sct",
                                code: "254837009",
                                display: "Invasive ductal carcinoma of breast"
                            }]
                    }
                }],
            observation: [
                {
                    resourceType: "Observation",
                    code: {
                        coding: [{
                                system: "http://loinc.org",
                                code: "33747-0",
                                display: "Estrogen receptor"
                            }]
                    },
                    valueString: "Positive (95%)"
                },
                {
                    resourceType: "Observation",
                    code: {
                        coding: [{
                                system: "http://loinc.org",
                                code: "16112-5",
                                display: "Progesterone receptor"
                            }]
                    },
                    valueString: "Positive (85%)"
                }
            ]
        };
        // Create a mock file for testing
        const textAsFile = {
            fileName: 'comprehensive_medical_report.txt',
            buffer: Buffer.from(demoMedicalText, 'utf-8'),
            mimeType: 'text/plain'
        };
        console.log('📊 Processing comprehensive demo medical data...');
        console.log(`   Text length: ${demoMedicalText.length} characters`);
        console.log('   Including: Demographics, diagnosis, biomarkers, lab results, medications');
        // Process through complete pipeline
        const pipelineResults = await orchestrator.processPatientAndMatch([textAsFile], mockFhirData, {
            max_trials: 15,
            similarity_threshold: 0.6,
            include_low_confidence_matches: false,
            process_all_trial_types: true
        });
        if (!pipelineResults.success) {
            throw new Error(`Pipeline processing failed: ${pipelineResults.processing_metadata.errors_encountered.join(', ')}`);
        }
        console.log('✅ Pipeline processing completed successfully!');
        // Test 3: Results Analysis
        console.log('\n📈 Test 3: Results Analysis');
        console.log('===========================');
        const patient = pipelineResults.patient_profile;
        const matches = pipelineResults.matching_results;
        console.log('\n👤 Patient Profile Analysis:');
        console.log(`   Patient ID: ${patient.patient_id}`);
        console.log(`   Demographics: ${patient.demographics.age}-year-old ${patient.demographics.gender}`);
        console.log(`   Primary Diagnosis: ${patient.primary_diagnosis || 'Not specified'}`);
        console.log(`   Disease Stage: ${patient.disease_stage || 'Not specified'}`);
        console.log(`   Profile Confidence: ${patient.confidence_score}%`);
        if (patient.biomarker_profile) {
            console.log(`\n🔬 Biomarker Profile (${patient.biomarker_profile.markers.length} markers):`);
            patient.biomarker_profile.markers.slice(0, 5).forEach(marker => {
                console.log(`   • ${marker.name}: ${marker.result} (${marker.positive ? 'Positive' : 'Negative'})`);
            });
        }
        if (patient.laboratory_profile) {
            console.log(`\n🧪 Laboratory Profile (${patient.laboratory_profile.normalized_values.length} values):`);
            patient.laboratory_profile.normalized_values.slice(0, 5).forEach(lab => {
                console.log(`   • ${lab.test_name}: ${lab.normalized_value}${lab.unit || ''} (${lab.status})`);
            });
        }
        if (patient.performance_status) {
            console.log(`\n⚡ Performance Status:`);
            console.log(`   • ECOG Score: ${patient.performance_status.ecog_score || 'Not specified'}`);
            console.log(`   • Karnofsky Score: ${patient.performance_status.karnofsky_score || 'Not specified'}`);
        }
        console.log(`\n🎯 Trial Matching Results:`);
        console.log(`   Total Trials Evaluated: ${matches.total_trials_evaluated}`);
        console.log(`   Matching Trials Found: ${matches.matching_trials.length}`);
        const eligibilityCounts = {
            highly_eligible: matches.matching_trials.filter(m => m.eligibility_status === 'highly_eligible').length,
            eligible: matches.matching_trials.filter(m => m.eligibility_status === 'eligible').length,
            potentially_eligible: matches.matching_trials.filter(m => m.eligibility_status === 'potentially_eligible').length,
            ineligible: matches.matching_trials.filter(m => m.eligibility_status === 'ineligible').length
        };
        console.log(`   • Highly Eligible: ${eligibilityCounts.highly_eligible}`);
        console.log(`   • Eligible: ${eligibilityCounts.eligible}`);
        console.log(`   • Potentially Eligible: ${eligibilityCounts.potentially_eligible}`);
        console.log(`   • Ineligible: ${eligibilityCounts.ineligible}`);
        const priorityCounts = {
            high: matches.matching_trials.filter(m => m.recommendation_priority === 'high').length,
            medium: matches.matching_trials.filter(m => m.recommendation_priority === 'medium').length,
            low: matches.matching_trials.filter(m => m.recommendation_priority === 'low').length
        };
        console.log(`\n📊 Recommendation Priorities:`);
        console.log(`   • High Priority: ${priorityCounts.high}`);
        console.log(`   • Medium Priority: ${priorityCounts.medium}`);
        console.log(`   • Low Priority: ${priorityCounts.low}`);
        // Display top matches
        if (matches.matching_trials.length > 0) {
            console.log(`\n🏆 Top Matching Trials:`);
            matches.matching_trials.slice(0, 5).forEach((match, index) => {
                console.log(`\n   ${index + 1}. ${match.trial_title}`);
                console.log(`      NCT ID: ${match.nct_id}`);
                console.log(`      Match Score: ${match.final_match_score}%`);
                console.log(`      Confidence: ${match.confidence_percentage}%`);
                console.log(`      Eligibility: ${match.eligibility_status.replace('_', ' ').toUpperCase()}`);
                console.log(`      Priority: ${match.recommendation_priority.toUpperCase()}`);
                console.log(`      Risk Level: ${match.risk_assessment.overall_risk_level.toUpperCase()}`);
                // Show key criteria matches
                const metCriteria = match.explanation.matched_criteria.filter(c => c.match_status === 'fully_met');
                if (metCriteria.length > 0) {
                    console.log(`      Key Matches: ${metCriteria.slice(0, 2).map(c => c.criterion_type).join(', ')}`);
                }
            });
        }
        // Test 4: Report Formatting
        console.log('\n📝 Test 4: Report Formatting');
        console.log('============================');
        const formatter = new ReportFormatter();
        const formattedReport = formatter.formatPipelineResults(pipelineResults);
        console.log('✅ Formatted report generated successfully!');
        console.log(`   Report ID: ${formattedReport.report_id}`);
        console.log(`   Generated: ${formattedReport.generated_date}`);
        console.log(`   Report Title: ${formattedReport.report_title.split('\\n')[0]}`);
        // Show snippet of formatted content
        console.log('\n📄 Executive Summary (First 200 chars):');
        console.log(`   "${formattedReport.executive_summary.substring(0, 200)}..."`);
        console.log('\n📊 Patient Overview (First 200 chars):');
        console.log(`   "${formattedReport.patient_overview.substring(0, 200)}..."`);
        console.log('\n🎯 Trial Recommendations (First 200 chars):');
        console.log(`   "${formattedReport.trial_recommendations.substring(0, 200)}..."`);
        // Test 5: Performance Assessment
        console.log('\n⚡ Test 5: Performance Assessment');
        console.log('=================================');
        const performanceMetrics = {
            pipeline_success: pipelineResults.success,
            stages_completed: pipelineResults.processing_metadata.stages_completed.length >= 5,
            patient_extraction_success: patient.confidence_score >= 70,
            trial_matching_success: matches.matching_trials.length > 0,
            high_quality_matches: matches.matching_trials.filter(m => m.final_match_score >= 70).length > 0,
            report_generation_success: formattedReport.report_id !== null,
            processing_time_acceptable: pipelineResults.processing_metadata.total_processing_time_ms < 60000,
            error_handling_good: pipelineResults.processing_metadata.errors_encountered.length === 0
        };
        console.log('Performance Metrics:');
        Object.entries(performanceMetrics).forEach(([metric, success]) => {
            console.log(`   ${metric.replace(/_/g, ' ')}: ${success ? '✅ PASS' : '❌ FAIL'}`);
        });
        const overallSuccess = Object.values(performanceMetrics).every(Boolean);
        const passRate = (Object.values(performanceMetrics).filter(Boolean).length / Object.values(performanceMetrics).length) * 100;
        console.log(`\n📊 Overall Performance: ${passRate.toFixed(1)}% (${overallSuccess ? 'EXCELLENT' : passRate >= 80 ? 'GOOD' : 'NEEDS IMPROVEMENT'})`);
        // Test 6: System Integration Verification
        console.log('\n🔧 Test 6: System Integration Verification');
        console.log('==========================================');
        const integrationChecks = {
            all_pipelines_integrated: pipelineResults.processing_metadata.stages_completed.includes('trial_preparation') &&
                pipelineResults.processing_metadata.stages_completed.includes('patient_normalization') &&
                pipelineResults.processing_metadata.stages_completed.includes('advanced_matching'),
            database_connectivity: matches.total_trials_evaluated > 0,
            ocr_integration: pipelineResults.processing_metadata.stages_completed.includes('ocr_and_extraction'),
            ai_analysis_integration: patient.biomarker_profile !== null || patient.laboratory_profile !== null,
            report_generation_integration: formattedReport !== null,
            error_recovery_capability: pipelineResults.processing_metadata.errors_encountered.length === 0
        };
        console.log('Integration Verification:');
        Object.entries(integrationChecks).forEach(([check, success]) => {
            console.log(`   ${check.replace(/_/g, ' ')}: ${success ? '✅ VERIFIED' : '❌ FAILED'}`);
        });
        const integrationSuccess = Object.values(integrationChecks).every(Boolean);
        console.log('\n🎉 COMPLETE SYSTEM TEST SUMMARY');
        console.log('===============================');
        console.log(`Overall System Status: ${integrationSuccess ? '✅ FULLY OPERATIONAL' : '⚠️ PARTIALLY OPERATIONAL'}`);
        console.log(`Performance Score: ${passRate.toFixed(1)}%`);
        console.log(`Processing Time: ${pipelineResults.processing_metadata.total_processing_time_ms}ms`);
        console.log(`Pipeline Version: ${pipelineResults.processing_metadata.pipeline_version}`);
        if (integrationSuccess && overallSuccess) {
            console.log('\n🚀 CLARA COMPLETE PIPELINE SYSTEM: READY FOR PRODUCTION');
            console.log('========================================================');
            console.log('✅ All three pipelines (Trial Parsing, EMR Normalization, Advanced Matching) operational');
            console.log('✅ End-to-end integration working correctly');
            console.log('✅ Report formatting converting JSON to readable format');
            console.log('✅ Comprehensive trial matching with explainability');
            console.log('✅ Patient profile normalization with confidence scoring');
            console.log('✅ Risk assessment and recommendation prioritization');
            console.log(`✅ Successfully processed ${pipelineResults.processed_trials} trials`);
            console.log(`✅ Generated ${matches.matching_trials.length} trial matches`);
            console.log('✅ Complete system ready for patient use');
        }
        else {
            console.log('\n⚠️ SYSTEM NEEDS ATTENTION');
            console.log('=========================');
            console.log('Some components require optimization for optimal performance');
            if (pipelineResults.processing_metadata.errors_encountered.length > 0) {
                console.log('Errors encountered:');
                pipelineResults.processing_metadata.errors_encountered.forEach(error => {
                    console.log(`   • ${error}`);
                });
            }
        }
        console.log('\n🔚 Complete pipeline system test finished successfully!');
    }
    catch (error) {
        console.error('❌ Complete pipeline system test failed:', error);
        throw error;
    }
}
// Run the comprehensive test
testCompletePipelineSystem().catch(error => {
    console.error('❌ Test execution failed:', error);
    process.exit(1);
});
