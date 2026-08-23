import dotenv from 'dotenv';
import fs from 'fs';

// Load environment variables
dotenv.config();

console.log('🔧 Testing REAL Medical Data Extraction');
console.log('=' .repeat(50));

async function testRealExtraction() {
  try {
    // Check environment
    console.log('\n1. ENVIRONMENT CHECK');
    console.log('Gemini API Key:', process.env.GEMINI_API_KEY ? 'LOADED' : 'MISSING');

    // Create comprehensive test content
    console.log('\n2. CREATING COMPREHENSIVE TEST CONTENT');
    const medicalContent = `
COMPREHENSIVE MEDICAL REPORT
============================

PATIENT INFORMATION:
Patient ID: TEST-001
Name: Sarah Johnson
Age: 45
Gender: Female
DOB: 03/15/1979

PRIMARY DIAGNOSIS:
Invasive Ductal Carcinoma, Left Breast
Stage IIIA (T2N1M0)
Grade 2/3

PATHOLOGY REPORT:
Tumor Size: 3.2 cm
Histologic Type: Invasive ductal carcinoma
Margins: Negative

IMMUNOHISTOCHEMISTRY:
Estrogen Receptor (ER): Positive (85%)
Progesterone Receptor (PR): Positive (70%)
HER2/neu: Negative (1+)
Ki-67 Proliferation Index: 25%

MOLECULAR TESTING:
BRCA1/BRCA2: Negative
PIK3CA Mutation: Wild type

LABORATORY VALUES:
Hemoglobin: 11.8 g/dL (Low) [Normal: 12.0-15.5]
White Blood Cell Count: 6,500/μL
CEA: 4.2 ng/mL (Elevated) [Normal: <3.0]
CA 15-3: 28 U/mL (Normal) [Normal: <30]

PERFORMANCE STATUS:
ECOG Performance Status: 1
Karnofsky Performance Score: 80%

CURRENT TREATMENT:
Chemotherapy: AC-T protocol
Cycle 4 of 8 completed
`;

    fs.writeFileSync('./test-comprehensive.txt', medicalContent);
    console.log('✅ Created comprehensive test file');

    // Test our CleanPDFExtractor
    console.log('\n3. TESTING CLEAN PDF EXTRACTOR');

    try {
      const { CleanPDFExtractor } = await import('./src/services/cleanPDFExtractor.js');

      console.log('✅ Successfully imported CleanPDFExtractor');

      // Test extraction
      console.log('🔍 Running extraction...');
      const result = await CleanPDFExtractor.extractFromPDFs(['./test-comprehensive.txt']);

      console.log('\n4. EXTRACTION RESULTS');
      console.log('=' .repeat(30));
      console.log('Characters extracted:', result.extractionMetadata.charactersExtracted);
      console.log('Processing method:', result.extractionMetadata.processingMethod);
      console.log('Confidence:', result.extractionMetadata.confidence + '%');

      console.log('\n📊 PATIENT INFO:');
      console.log('Name:', result.patientInfo.name || 'Not found');
      console.log('Age:', result.patientInfo.age || 'Not found');
      console.log('Gender:', result.patientInfo.gender || 'Not found');

      console.log('\n🏥 MEDICAL CONDITIONS:');
      console.log('Primary Diagnosis:', result.medicalConditions.primaryDiagnosis || 'Not found');
      console.log('Stage:', result.medicalConditions.stage || 'Not found');
      console.log('Histology:', result.medicalConditions.histology || 'Not found');

      console.log('\n🧬 BIOMARKERS:');
      console.log('Count:', result.biomarkers.length);
      result.biomarkers.forEach(bio => {
        console.log(`- ${bio.name}: ${bio.result} (${bio.status})`);
      });

      console.log('\n🔬 LAB RESULTS:');
      console.log('Count:', result.labResults.length);
      result.labResults.forEach(lab => {
        console.log(`- ${lab.test}: ${lab.value} ${lab.unit || ''} (${lab.status})`);
      });

      console.log('\n💪 PERFORMANCE STATUS:');
      console.log('ECOG:', result.performanceStatus.ecog || 'Not found');
      console.log('Karnofsky:', result.performanceStatus.karnofsky || 'Not found');

      // Check if extraction actually worked
      if (result.extractionMetadata.charactersExtracted > 0) {
        console.log('\n✅ EXTRACTION IS WORKING!');

        if (result.medicalConditions.primaryDiagnosis &&
            result.medicalConditions.primaryDiagnosis !== 'Unknown condition') {
          console.log('✅ Medical condition parsing: WORKING');
        } else {
          console.log('❌ Medical condition parsing: FAILED');
        }

        if (result.biomarkers.length > 0) {
          console.log('✅ Biomarker extraction: WORKING');
        } else {
          console.log('❌ Biomarker extraction: FAILED');
        }

        if (result.labResults.length > 0) {
          console.log('✅ Lab results extraction: WORKING');
        } else {
          console.log('❌ Lab results extraction: FAILED');
        }

      } else {
        console.log('❌ EXTRACTION FAILED - No characters extracted');
      }

    } catch (importError) {
      console.error('❌ Failed to import CleanPDFExtractor:', importError.message);
    }

    // Cleanup
    fs.unlinkSync('./test-comprehensive.txt');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

testRealExtraction();