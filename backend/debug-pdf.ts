import fs from 'fs';
import pdfParse from 'pdf-parse';

async function debugPDF() {
  try {
    const uploadDir = './uploads';
    const files = fs.readdirSync(uploadDir).filter(f => f.endsWith('.pdf')).slice(0, 1);

    if (files.length === 0) {
      console.log('No PDF files found');
      return;
    }

    const testFile = `${uploadDir}/${files[0]}`;
    console.log(`\n📄 Analyzing: ${files[0]}`);
    console.log(`File size: ${(fs.statSync(testFile).size / 1024).toFixed(2)} KB`);

    const dataBuffer = fs.readFileSync(testFile);

    // Try basic pdf-parse
    console.log('\n🔍 Basic PDF-Parse Analysis:');
    const data = await pdfParse(dataBuffer);

    console.log(`Number of pages: ${data.numpages}`);
    console.log(`Text length: ${data.text.length}`);
    console.log(`Info:`, data.info);
    console.log(`Metadata:`, data.metadata);

    if (data.text.length > 0) {
      console.log(`\nText preview:\n${data.text.substring(0, 500)}`);
    } else {
      console.log('\n❌ No text found - this is likely a scanned/image-based PDF');
      console.log('💡 This PDF requires OCR processing');
    }

    // Check if it's an encrypted PDF
    if (data.info && data.info.IsEncrypted) {
      console.log('\n🔒 PDF is encrypted');
    }

  } catch (error) {
    console.error('Error analyzing PDF:', error.message);
  }
}

debugPDF();