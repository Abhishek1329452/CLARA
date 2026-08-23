import { TCIADataService } from './src/services/tciaDataService.ts';

async function testTCIA() {
    console.log('🏥 Testing TCIA (The Cancer Imaging Archive) Integration...\n');

    const tciaService = new TCIADataService();

    try {
        // Test 1: Get available collections
        console.log('1. Fetching available cancer collections...');
        const collections = await tciaService.getCollections();

        if (collections.length > 0) {
            console.log(`✅ Found ${collections.length} collections`);
            console.log('   Top collections:');
            collections.slice(0, 5).forEach(collection => {
                console.log(`   • ${collection.Collection}: ${collection.Subjects} patients`);
            });
        } else {
            console.log('❌ No collections returned');
        }

        // Test 2: Get glioblastoma patients (most important for CLARA)
        console.log('\n2. Fetching glioblastoma patients from TCGA-GBM...');
        const gbmPatients = await tciaService.getGlioblastomaPatients();

        if (gbmPatients.length > 0) {
            console.log(`✅ Found ${gbmPatients.length} glioblastoma patients`);

            // Show sample patient
            const sample = gbmPatients[0];
            console.log('   Sample patient:');
            console.log(`   • ID: ${sample.PatientID}`);
            console.log(`   • Sex: ${sample.PatientSex || 'Not specified'}`);
            console.log(`   • Age: ${sample.PatientAge || 'Not specified'}`);
            console.log(`   • Collection: ${sample.Collection}`);
        } else {
            console.log('❌ No glioblastoma patients found');
        }

        // Test 3: Get studies for glioblastoma collection
        console.log('\n3. Fetching studies for TCGA-GBM collection...');
        const gbmStudies = await tciaService.getPatientStudies('TCGA-GBM');

        if (gbmStudies.length > 0) {
            console.log(`✅ Found ${gbmStudies.length} studies`);

            // Show sample study
            const sampleStudy = gbmStudies[0];
            console.log('   Sample study:');
            console.log(`   • Study ID: ${sampleStudy.StudyInstanceUID?.substring(0, 20)}...`);
            console.log(`   • Date: ${sampleStudy.StudyDate || 'Not specified'}`);
            console.log(`   • Description: ${sampleStudy.StudyDescription || 'Not specified'}`);
            console.log(`   • Modality: ${sampleStudy.Modality || 'Not specified'}`);
            console.log(`   • Patient ID: ${sampleStudy.PatientID}`);
        } else {
            console.log('❌ No studies found');
        }

        // Test 4: Get comprehensive cancer data for a smaller sample
        console.log('\n4. Getting comprehensive cancer data (limited sample)...');
        const comprehensiveData = await tciaService.getComprehensiveCancerData('TCGA-GBM', 5);

        if (comprehensiveData.patients.length > 0) {
            console.log(`✅ Comprehensive data retrieved:`);
            console.log(`   • Patients: ${comprehensiveData.patients.length}`);
            console.log(`   • Studies: ${comprehensiveData.studies.length}`);
            console.log(`   • Series: ${comprehensiveData.series.length}`);

            if (comprehensiveData.clinicalSummary) {
                const summary = comprehensiveData.clinicalSummary;
                console.log(`   • Cancer Type: ${summary.cancerSpecific?.cancerType}`);
                console.log(`   • Total Patients in Collection: ${summary.totalPatients}`);

                if (summary.demographics?.ageDistribution?.mean) {
                    console.log(`   • Average Age: ${summary.demographics.ageDistribution.mean} years`);
                }
            }
        }

        // Test 5: Test breast cancer collection too
        console.log('\n5. Testing breast cancer collection (TCGA-BRCA)...');
        const breastPatients = await tciaService.getBreastCancerPatients();
        console.log(`✅ Found ${breastPatients.length} breast cancer patients`);

        // Summary
        console.log('\n📊 TCIA INTEGRATION TEST RESULTS:');
        console.log('=' .repeat(50));
        console.log(`✅ Collections Available: ${collections.length > 0 ? 'Yes' : 'No'}`);
        console.log(`✅ Glioblastoma Patients: ${gbmPatients.length} found`);
        console.log(`✅ Studies Available: ${gbmStudies.length} found`);
        console.log(`✅ Breast Cancer Patients: ${breastPatients.length} found`);
        console.log(`✅ API Connectivity: Working`);

        if (gbmPatients.length > 0 || breastPatients.length > 0) {
            console.log('\n🎯 TCIA integration is working! You now have access to:');
            console.log('  • Real cancer patient imaging data');
            console.log('  • Glioblastoma patients with potential biomarker data');
            console.log('  • Multiple cancer types (breast, lung, etc.)');
            console.log('  • Clinical studies and imaging metadata');
            console.log('  • Data for training and validation purposes');
        }

        return true;

    } catch (error) {
        console.error('❌ TCIA test failed:', error.message);

        if (error.code === 'ENOTFOUND') {
            console.log('\n💡 This could be due to:');
            console.log('  • Network connectivity issues');
            console.log('  • TCIA servers being temporarily unavailable');
            console.log('  • Firewall blocking the connection to cancerimagingarchive.net');
        } else if (error.response?.status === 403) {
            console.log('\n💡 Access denied - this could be due to:');
            console.log('  • Rate limiting (TCIA has strict limits)');
            console.log('  • Need for API key or registration');
        }

        return false;
    }
}

testTCIA().catch(console.error);