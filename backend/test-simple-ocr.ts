import dotenv from 'dotenv';
import { SimpleOCRService } from './src/services/simpleOCRService.js';
import fs from 'fs';
import path from 'path';

dotenv.config();

async function testSimpleOCR() {
  try {
    console.log('🧪 Testing Simple OCR Service...');

    // Test with uploaded PDF
    const uploadDir = './uploads';
    const files = fs.readdirSync(uploadDir).filter(f => f.endsWith('.pdf')).slice(0, 1);

    if (files.length === 0) {
      console.log('⚠️ No PDF files found');
      return;
    }

    const testFile = path.join(uploadDir, files[0]);
    console.log(`\n📄 Testing with: ${files[0]}`);

    const result = await SimpleOCRService.extractFromPDF(testFile);

    console.log('\n📊 Results:');
    console.log(`Success: ${result.success}`);
    console.log(`Method: ${result.processing_method}`);
    console.log(`Confidence: ${result.confidence}%`);
    console.log(`Characters: ${result.character_count}`);
    console.log(`Words: ${result.word_count}`);
    console.log(`Medical sections: ${result.medical_sections.join(', ')}`);

    if (result.error) {
      console.log(`Error: ${result.error}`);
    }

    if (result.text.length > 0) {
      console.log(`\nText preview:\n${result.text.substring(0, 300)}...`);
    }

    await SimpleOCRService.cleanup();

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testSimpleOCR();