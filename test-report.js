const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const axios = require('axios');

async function testClaraReportGeneration() {
    try {
        console.log('🧪 Testing CLARA report generation...');

        // Create a sample text file to upload
        const testContent = `
MEDICAL REPORT

Patient: Jane Doe
Age: 52
Gender: Female

DIAGNOSIS: Breast Cancer (Invasive Ductal Carcinoma)
Stage: IIA (T1N1M0)

BIOMARKERS:
- ER: Positive (95%)
- PR: Positive (80%)
- HER2: Negative (IHC 1+)

LABORATORY RESULTS:
- CA 15-3: 45 U/mL (elevated)
- CBC: Within normal limits
- LFTs: Normal

PERFORMANCE STATUS:
- ECOG: 1
- Karnofsky: 80

TREATMENT PLAN:
Consider adjuvant chemotherapy followed by endocrine therapy.
        `;

        const testFilePath = path.join(__dirname, 'test-medical-report.txt');
        fs.writeFileSync(testFilePath, testContent);

        // Create form data
        const formData = new FormData();
        formData.append('medical_files', fs.createReadStream(testFilePath));
        formData.append('patient_id', 'test-patient-123');

        console.log('📤 Uploading test file to CLARA report endpoint...');

        // Make request to generate CLARA report
        const response = await axios.post('http://localhost:3001/api/medical-analysis/generate-clara-report', formData, {
            headers: {
                ...formData.getHeaders(),
            },
            timeout: 60000, // 60 second timeout
        });

        console.log('✅ Response received');
        console.log('Status:', response.status);
        console.log('Success:', response.data.success);

        if (response.data.success) {
            console.log('📊 Report generated successfully!');
            console.log('Processing info:', response.data.data.processing_info);
            console.log('Report ID:', response.data.data.report.id);
            console.log('Primary diagnosis:', response.data.data.report.patient_summary?.primary_diagnosis || 'Not extracted');
            console.log('Number of trials found:', response.data.data.report.clinical_trial_eligibility?.matching_trials?.length || 0);
            console.log('Confidence level:', response.data.data.report.report_metadata?.confidence_level || 0);

            // Check if report has actual extracted data
            if (response.data.data.report.extracted_entities) {
                console.log('📋 Extracted entities found:');
                console.log('- Demographics:', response.data.data.report.extracted_entities.demographics);
                console.log('- Biomarkers count:', response.data.data.report.extracted_entities.biomarkers?.length || 0);
                console.log('- Lab results count:', response.data.data.report.extracted_entities.lab_results?.length || 0);
            } else {
                console.log('⚠️ No extracted entities found in report');
            }
        } else {
            console.log('❌ Report generation failed');
            console.log('Error:', response.data.error);
            console.log('Message:', response.data.message);
        }

        // Clean up test file
        fs.unlinkSync(testFilePath);

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }
}

testClaraReportGeneration();