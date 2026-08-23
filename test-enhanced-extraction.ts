import dotenv from 'dotenv';
import { EnhancedOCRServiceV2 } from './backend/src/services/enhancedOCRServiceV2.js';
import fs from 'fs';
import path from 'path';

// Load environment variables
dotenv.config({ path: './backend/.env' });

async function testEnhancedExtraction() {
  try {
    console.log('🧪 Testing Enhanced PDF Extraction...');

    // Check API keys
    console.log('🔑 API Configuration:');
    console.log(`Gemini API Key: ${process.env.GEMINI_API_KEY ? '✅ SET' : '❌ NOT SET'}`);

    // Initialize services
    await EnhancedOCRServiceV2.initializeServices();

    // Test with uploaded files
    const uploadDir = './backend/uploads';
    const files = fs.readdirSync(uploadDir).filter(f => f.endsWith('.pdf')).slice(0, 1);

    if (files.length === 0) {
      console.log('⚠️ No PDF files found in uploads folder. Please upload a medical report first.');
      return;
    }

    const testFile = path.join(uploadDir, files[0]);
    console.log(`\n📄 Testing with: ${files[0]}`);
    console.log(`File size: ${(fs.statSync(testFile).size / 1024).toFixed(2)} KB`);

    // Test with different methods
    const methods = ['gemini', 'tesseract', 'hybrid'] as const;

    for (const method of methods) {
      try {
        console.log(`\n🔍 Testing ${method.toUpperCase()} extraction...`);

        const startTime = Date.now();
        const result = await EnhancedOCRServiceV2.processFile(testFile, method);
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);

        console.log(`✅ ${method.toUpperCase()} Results:`);
        console.log(`   Processing time: ${duration}s`);
        console.log(`   Method used: ${result.processing_method}`);
        console.log(`   Confidence: ${result.confidence}%`);
        console.log(`   Quality: ${result.extraction_quality}`);
        console.log(`   Characters: ${result.character_count}`);
        console.log(`   Words: ${result.word_count}`);
        console.log(`   Medical sections: ${result.detected_sections.join(', ')}`);
        console.log(`   Medical indicators: ${result.medical_indicators.join(', ')}`);

        if (result.text.length > 0) {
          console.log(`   Text preview: ${result.text.substring(0, 200)}...`);
        } else {
          console.log(`   ⚠️ No text extracted`);
        }

        if (result.error) {
          console.log(`   ⚠️ Error: ${result.error}`);
        }

      } catch (error) {
        console.error(`❌ ${method.toUpperCase()} failed:`, error.message);
      }
    }

    // Cleanup
    await EnhancedOCRServiceV2.cleanup();

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testEnhancedExtraction();