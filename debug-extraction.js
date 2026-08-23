const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const axios = require('axios');

async function debugExtraction() {
    try {
        console.log('🔍 Debugging CLARA extraction process...');

        // Create a detailed medical text file that should definitely be extractable
        const detailedMedicalContent = `
COMPREHENSIVE MEDICAL REPORT

PATIENT INFORMATION:
Name: Sarah Johnson
Age: 52 years old
Gender: Female
DOB: March 15, 1972
MRN: 12345678

PRIMARY DIAGNOSIS:
Invasive Ductal Carcinoma of the Left Breast
Stage: IIIA (T2N1M0)
Histologic Grade: II/III

BIOMARKER ANALYSIS:
Estrogen Receptor (ER): Positive - 95% nuclear staining
Progesterone Receptor (PR): Positive - 80% nuclear staining
HER2/neu: Negative (IHC 1+, FISH not amplified)
Ki-67 Proliferation Index: 25%

LABORATORY RESULTS:
Complete Blood Count:
- Hemoglobin: 11.8 g/dL (Low, Normal: 12.0-16.0)
- White Blood Cell Count: 6,500/μL (Normal)
- Platelet Count: 285,000/μL (Normal)

Chemistry Panel:
- Creatinine: 0.9 mg/dL (Normal)
- ALT: 28 U/L (Normal)
- AST: 32 U/L (Normal)

Tumor Markers:
- CEA: 4.2 ng/mL (Elevated, Normal: <3.0)
- CA 15-3: 45 U/mL (Elevated, Normal: <30)
- CA 27.29: 52 U/mL (Elevated, Normal: <38)

PERFORMANCE STATUS:
ECOG Performance Status: 1
Karnofsky Performance Scale: 80%

CURRENT MEDICATIONS:
1. Doxorubicin 60 mg/m² IV every 21 days
2. Cyclophosphamide 600 mg/m² IV every 21 days
3. Ondansetron 8mg PO TID PRN nausea
4. Filgrastim 300 mcg SQ daily

TREATMENT HISTORY:
- Surgery: Left modified radical mastectomy (2024-01-15)
- Chemotherapy: Currently on AC regimen, cycle 3 of 4
- Radiation: Planned post-chemotherapy

IMAGING RESULTS:
CT Chest/Abdomen/Pelvis (2024-02-10):
- No evidence of distant metastases
- Multiple enlarged left axillary lymph nodes
- No liver lesions
- No pulmonary nodules

MOLECULAR TESTING:
BRCA1: Negative (wild type)
BRCA2: Negative (wild type)
PIK3CA: No mutations detected
TP53: Wild type

CLINICAL ASSESSMENT:
Patient is responding well to neoadjuvant chemotherapy.
Tolerating treatment with manageable side effects.
Plan to continue current regimen followed by radiation therapy.

Next appointment: March 1, 2024 for cycle 4 of chemotherapy.
        `;

        const testFilePath = path.join(__dirname, 'detailed-medical-report.txt');
        fs.writeFileSync(testFilePath, detailedMedicalContent);

        console.log('📄 Created detailed medical report with:');
        console.log('- Clear patient demographics (Age: 52, Gender: Female)');
        console.log('- Primary diagnosis (Invasive Ductal Carcinoma)');
        console.log('- Multiple biomarkers (ER+, PR+, HER2-)');
        console.log('- Laboratory values with ranges');
        console.log('- Performance status (ECOG 1)');
        console.log('- Current medications');

        // Create form data
        const formData = new FormData();
        formData.append('medical_files', fs.createReadStream(testFilePath));
        formData.append('patient_id', 'debug-test-123');

        console.log('\n📤 Uploading to CLARA endpoint...');

        // Make request to generate CLARA report
        const response = await axios.post('http://localhost:3001/api/medical-analysis/generate-clara-report', formData, {
            headers: {
                ...formData.getHeaders(),
            },
            timeout: 120000, // 2 minute timeout
        });

        console.log('\n✅ Response received');
        console.log('Status:', response.status);
        console.log('Success:', response.data.success);

        if (response.data.success) {
            const report = response.data.data.report;
            const processing = response.data.data.processing_info;

            console.log('\n🔍 EXTRACTION ANALYSIS:');
            console.log('─'.repeat(50));
            console.log('📊 Processing Info:');
            console.log('  Files processed:', processing.files_processed);
            console.log('  Processing time:', processing.processing_time_ms + 'ms');
            console.log('  Extraction confidence:', processing.extraction_confidence + '%');
            console.log('  Clinical confidence:', processing.clinical_confidence + '%');
            console.log('  Trials found:', processing.trials_found);

            console.log('\n📋 Report Details:');
            console.log('  Report ID:', report.id);
            console.log('  Report Type:', report.id.includes('FALLBACK') ? '❌ FALLBACK REPORT' : '✅ ACTUAL EXTRACTION');

            console.log('\n👤 Extracted Patient Data:');
            console.log('  Age:', report.patient_summary?.demographics?.age || 'NOT EXTRACTED');
            console.log('  Gender:', report.patient_summary?.demographics?.gender || 'NOT EXTRACTED');
            console.log('  Primary Diagnosis:', report.patient_summary?.primary_diagnosis || 'NOT EXTRACTED');
            console.log('  Cancer Stage:', report.patient_summary?.cancer_stage || 'NOT EXTRACTED');
            console.log('  ECOG Score:', report.patient_summary?.ecog_score || 'NOT EXTRACTED');

            console.log('\n🧬 Biomarkers Extracted:');
            if (report.patient_summary?.key_biomarkers?.length > 0) {
                report.patient_summary.key_biomarkers.forEach(bio => {
                    console.log(`  - ${bio.name}: ${bio.result} (${bio.positive ? 'Positive' : 'Negative'})`);
                });
            } else {
                console.log('  ❌ NO BIOMARKERS EXTRACTED');
            }

            console.log('\n🔬 Lab Results:');
            if (report.laboratory_analysis?.key_findings?.length > 0) {
                report.laboratory_analysis.key_findings.slice(0, 5).forEach(finding => {
                    console.log(`  - ${finding}`);
                });
            } else {
                console.log('  ❌ NO LAB RESULTS EXTRACTED');
            }

            console.log('\n📄 Raw Extracted Entities:');
            if (report.extracted_entities) {
                console.log('  Demographics available:', !!report.extracted_entities.demographics);
                console.log('  Clinical status available:', !!report.extracted_entities.clinical_status);
                console.log('  Biomarkers count:', report.extracted_entities.biomarkers?.length || 0);
                console.log('  Lab results count:', report.extracted_entities.lab_results?.length || 0);
                console.log('  Medications count:', report.extracted_entities.medications?.length || 0);
                console.log('  Extraction confidence:', report.extracted_entities.extraction_confidence || 0);
            } else {
                console.log('  ❌ NO EXTRACTED ENTITIES AVAILABLE');
            }

            // Check if this is a fallback report
            if (report.id.includes('FALLBACK')) {
                console.log('\n❌ PROBLEM IDENTIFIED: System is generating fallback reports instead of extracting data');
                console.log('This means:');
                console.log('  1. OCR/text extraction is failing');
                console.log('  2. Medical entity extraction is failing');
                console.log('  3. The system falls back to template report');
                console.log('\nNext steps: Check OCR service and entity extraction pipeline');
            } else {
                console.log('\n✅ SUCCESS: Actual data extraction is working');
            }

        } else {
            console.log('❌ Report generation failed');
            console.log('Error:', response.data.error);
            console.log('Message:', response.data.message);
        }

        // Clean up test file
        fs.unlinkSync(testFilePath);

    } catch (error) {
        console.error('❌ Debug test failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }
}

debugExtraction();