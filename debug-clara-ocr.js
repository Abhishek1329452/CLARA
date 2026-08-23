const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const axios = require('axios');

async function debugClaraOCR() {
    try {
        console.log('🔍 Debugging CLARA OCR with actual PDF...');

        // Use one of the existing PDFs
        const uploadDir = './backend/uploads/';
        const pdfFiles = fs.readdirSync(uploadDir).filter(f => f.endsWith('.pdf'));

        if (pdfFiles.length === 0) {
            console.log('❌ No PDF files found');
            return;
        }

        const testPDF = path.join(uploadDir, pdfFiles[0]);
        console.log(`📄 Testing with PDF: ${testPDF}`);
        console.log(`📊 File size: ${(fs.statSync(testPDF).size / 1024).toFixed(2)} KB`);

        // Create form data with the actual PDF
        const formData = new FormData();
        formData.append('medical_files', fs.createReadStream(testPDF));
        formData.append('patient_id', 'debug-pdf-test');

        console.log('\n📤 Uploading PDF to CLARA...');

        // Make request with verbose logging
        const response = await axios.post('http://localhost:3001/api/medical-analysis/generate-clara-report', formData, {
            headers: {
                ...formData.getHeaders(),
            },
            timeout: 60000,
        });

        console.log('\n✅ Response received');
        console.log('Success:', response.data.success);

        if (response.data.success) {
            const report = response.data.data.report;
            const processing = response.data.data.processing_info;

            console.log('\n📊 PDF PROCESSING RESULTS:');
            console.log('─'.repeat(50));
            console.log('Files processed:', processing.files_processed);
            console.log('Processing time:', processing.processing_time_ms + 'ms');
            console.log('Extraction confidence:', processing.extraction_confidence + '%');
            console.log('Clinical confidence:', processing.clinical_confidence + '%');

            console.log('\n📋 Report Type:');
            if (report.id.includes('FALLBACK')) {
                console.log('❌ FALLBACK REPORT GENERATED');
                console.log('This means PDF text extraction failed completely');

                console.log('\n🔍 Extraction Analysis:');
                console.log('Primary diagnosis:', report.patient_summary?.primary_diagnosis || 'NOT EXTRACTED');
                console.log('Report limitations:', report.report_metadata?.limitations?.slice(0, 3) || 'None');

                console.log('\n💡 DIAGNOSIS:');
                console.log('The PDF files are likely:');
                console.log('  1. Image-based scanned documents');
                console.log('  2. Complex layouts that confuse text extraction');
                console.log('  3. Poor quality scans');
                console.log('  4. Non-medical content');

            } else {
                console.log('✅ SUCCESSFUL EXTRACTION');
                console.log('Primary diagnosis:', report.patient_summary?.primary_diagnosis);
                console.log('Age extracted:', report.patient_summary?.demographics?.age);
                console.log('Biomarkers found:', report.patient_summary?.key_biomarkers?.length || 0);
            }

            // Check extracted entities for more detail
            if (report.extracted_entities) {
                console.log('\n📄 Raw Extraction Details:');
                console.log('Demographics:', JSON.stringify(report.extracted_entities.demographics, null, 2));
                console.log('Clinical status:', JSON.stringify(report.extracted_entities.clinical_status, null, 2));
                console.log('Biomarkers count:', report.extracted_entities.biomarkers?.length || 0);
                console.log('Lab results count:', report.extracted_entities.lab_results?.length || 0);
            }

        } else {
            console.log('❌ Request failed:', response.data.message);
        }

    } catch (error) {
        console.error('❌ Debug failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }
}

debugClaraOCR();