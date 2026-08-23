const FormData = require('form-data');
const fs = require('fs');
const axios = require('axios');

async function testUpload() {
  try {
    // Create a simple medical text file
    const testText = `
MEDICAL REPORT
Patient: Jane Smith
Age: 45 years
Gender: Female
Date: 2024-01-15

DIAGNOSIS:
Primary: Breast Cancer (Stage IIA)
Histology: Invasive ductal carcinoma

BIOMARKERS:
- ER: Positive (95%)
- PR: Positive (85%)
- HER2: Negative

LABORATORY RESULTS:
- Hemoglobin: 13.8 g/dL
- White Blood Cell Count: 6,800/μL
- CA 15-3: 35 U/mL (Elevated)

PERFORMANCE STATUS:
ECOG: 0
Karnofsky: 100%

CURRENT MEDICATIONS:
- Tamoxifen 20mg daily
- Multivitamin daily
`;

    // Save to a temporary file
    fs.writeFileSync('temp_medical_report.txt', testText);

    // Create form data
    const form = new FormData();
    form.append('medical_files', fs.createReadStream('temp_medical_report.txt'));
    form.append('max_trials', '10');
    form.append('report_format', 'detailed');
    form.append('processing_method', 'hybrid');

    console.log('🚀 Testing CLARA pipeline upload...');

    // Send request
    const response = await axios.post('http://localhost:3004/api/enhanced-reports/upload-and-analyze', form, {
      headers: {
        ...form.getHeaders(),
      },
      timeout: 60000 // 60 second timeout
    });

    console.log('✅ Response received!');
    console.log('Status:', response.status);

    if (response.data.success) {
      console.log('🎉 Upload successful!');
      console.log('Processing Summary:', response.data.data.processing_summary);

      if (response.data.data.formatted_report) {
        console.log('\n📋 Formatted Report Generated:');
        console.log('Report ID:', response.data.data.formatted_report.report_id);
        console.log('Executive Summary (first 200 chars):');
        console.log(response.data.data.formatted_report.executive_summary.substring(0, 200) + '...');
      }

      if (response.data.data.comprehensive_report) {
        console.log('\n🎯 Trial Matching Results:');
        console.log('Total trials analyzed:', response.data.data.comprehensive_report.trial_matching_results?.total_trials_analyzed || 0);
        console.log('Matching trials found:', response.data.data.comprehensive_report.trial_matching_results?.matching_trials?.length || 0);
        console.log('Patient diagnosis:', response.data.data.comprehensive_report.patient_summary?.primary_diagnosis || 'Not extracted');
      }
    } else {
      console.log('❌ Upload failed:', response.data.message);
      console.log('Details:', response.data.details);
    }

    // Clean up
    fs.unlinkSync('temp_medical_report.txt');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.response) {
      console.log('Response status:', error.response.status);
      console.log('Response data:', error.response.data);
    }

    // Clean up
    if (fs.existsSync('temp_medical_report.txt')) {
      fs.unlinkSync('temp_medical_report.txt');
    }
  }
}

testUpload();