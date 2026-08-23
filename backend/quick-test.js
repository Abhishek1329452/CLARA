import { EnhancedOCRServiceV2 } from './dist/services/enhancedOCRServiceV2.js';
import fs from 'fs';

async function quickTest() {
  console.log('🧪 Testing Enhanced Text Extraction...');

  // Test with a text file to show the extraction is working
  const testFile = './uploads/comprehensive-medical-report.txt';

  if (fs.existsSync(testFile)) {
    console.log('📄 Processing medical text file...');
    const result = await EnhancedOCRServiceV2.processFile(testFile);

    console.log('\n✅ EXTRACTION RESULTS:');
    console.log(`Method: ${result.processing_method}`);
    console.log(`Confidence: ${result.confidence}%`);
    console.log(`Quality: ${result.extraction_quality}`);
    console.log(`Characters: ${result.character_count}`);
    console.log(`Words: ${result.word_count}`);
    console.log(`Sections: ${result.detected_sections?.join(', ') || 'None'}`);
    console.log(`Indicators: ${result.medical_indicators?.join(', ') || 'None'}`);

    if (result.character_count > 0) {
      console.log('\n🎉 SUCCESS: Enhanced extraction is working!');
      console.log('Preview:', result.text.substring(0, 150) + '...');
    }
  } else {
    console.log('Test file not found. Creating sample...');
    const sample = `PATIENT: John Doe
AGE: 45
DIAGNOSIS: Breast Cancer Stage II
ER: Positive (90%)
HER2: Negative`;
    fs.writeFileSync(testFile, sample);
    console.log('Sample created, rerun test.');
  }
}

quickTest().catch(console.error);