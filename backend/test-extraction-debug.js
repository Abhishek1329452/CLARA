import fs from 'fs';

console.log('🧪 Testing Text Extraction - DEBUG');
console.log('=' .repeat(50));

// Test 1: Check Gemini API Key
console.log('\n1. CHECKING GEMINI API KEY');
console.log('API Key exists:', process.env.GEMINI_API_KEY ? 'YES' : 'NO');
if (process.env.GEMINI_API_KEY) {
  console.log('API Key preview:', process.env.GEMINI_API_KEY.substring(0, 10) + '...');
}

// Test 2: Create test medical content
console.log('\n2. CREATING TEST MEDICAL CONTENT');
const testContent = `PATIENT: John Smith
AGE: 55
GENDER: Male
DIAGNOSIS: Invasive Ductal Carcinoma, Left Breast
STAGE: Stage IIIA (T2N1M0)

BIOMARKERS:
ER: Positive (85%)
PR: Positive (70%)
HER2: Negative (1+)
Ki-67: 25%

LABORATORY VALUES:
Hemoglobin: 11.8 g/dL (Low)
CEA: 4.2 ng/mL (Elevated)
CA 15-3: 28 U/mL (Normal)

PERFORMANCE STATUS:
ECOG: 1
Karnofsky: 80%`;

fs.writeFileSync('./test-medical-content.txt', testContent);
console.log('✅ Test content created (', testContent.length, 'characters)');

// Test 3: Test basic pattern extraction
console.log('\n3. TESTING BASIC PATTERN EXTRACTION');

const patterns = {
  age: /age[:\s]+(\d+)/i,
  diagnosis: /diagnosis[:\s]+([^\n\r]+)/i,
  er: /er[:\s]+(positive|negative)/i,
  her2: /her2[:\s]+(positive|negative)/i,
  ecog: /ecog[:\s]*:?\s*(\d+)/i,
  hemoglobin: /hemoglobin[:\s]+([0-9.]+)\s*g\/dl/i
};

for (const [key, pattern] of Object.entries(patterns)) {
  const match = testContent.match(pattern);
  console.log(`${key}:`, match ? match[1] : 'NOT FOUND');
}

// Test 4: Check if we can import our extraction service
console.log('\n4. TESTING SERVICE IMPORTS');
try {
  // Try to import our clean extractor
  console.log('Attempting to import CleanPDFExtractor...');

  // Check if the file exists
  const extractorPath = './src/services/cleanPDFExtractor.ts';
  if (fs.existsSync(extractorPath)) {
    console.log('✅ CleanPDFExtractor file exists');
  } else {
    console.log('❌ CleanPDFExtractor file not found');
  }

} catch (error) {
  console.log('❌ Import failed:', error.message);
}

console.log('\n5. SUMMARY');
console.log('Text content length:', testContent.length);
console.log('Patterns tested: 6');
console.log('API key configured:', process.env.GEMINI_API_KEY ? 'YES' : 'NO');

// Cleanup
fs.unlinkSync('./test-medical-content.txt');
console.log('✅ Test cleanup completed');