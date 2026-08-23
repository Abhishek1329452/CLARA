// Quick test script to verify PDF extraction
import pdfParse from 'pdf-parse';
import fs from 'fs';

async function testPDFExtraction() {
  try {
    console.log('Testing PDF extraction...');

    // Test with a known good PDF
    const testPDF = 'F:\\CLARA\\clara-app\\test-report.pdf';

    if (fs.existsSync(testPDF)) {
      console.log(`Testing with: ${testPDF}`);
      const dataBuffer = fs.readFileSync(testPDF);
      const data = await pdfParse(dataBuffer);

      console.log(`Text length: ${data.text.length}`);
      console.log(`Text preview: ${data.text.substring(0, 500)}...`);
      console.log('✅ PDF text extraction working!');
    } else {
      console.log('Test PDF not found, checking uploaded files...');

      // Check recent uploads
      const uploadDir = 'F:\\CLARA\\clara-app\\backend\\uploads';
      const files = fs.readdirSync(uploadDir).filter(f => f.endsWith('.pdf')).slice(0, 1);

      if (files.length > 0) {
        const filePath = `${uploadDir}\\${files[0]}`;
        console.log(`Testing with uploaded file: ${files[0]}`);

        const dataBuffer = fs.readFileSync(filePath);
        const data = await pdfParse(dataBuffer);

        console.log(`Text length: ${data.text.length}`);
        console.log(`Text preview: ${data.text.substring(0, 200)}`);

        if (data.text.length > 0) {
          console.log('✅ PDF text extraction working!');
        } else {
          console.log('⚠️ PDF appears to be empty or image-based');
        }
      }
    }
  } catch (error) {
    console.error('❌ PDF extraction test failed:', error.message);
  }
}

testPDFExtraction();