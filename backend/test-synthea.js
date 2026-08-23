import { SyntheaDataService } from './src/services/syntheaDataService.ts';

async function testSynthea() {
    console.log('🧪 Testing Synthea Patient Data Integration...\n');

    const syntheaService = new SyntheaDataService();

    try {
        console.log('📊 Testing FHIR server connection...');

        // Test 1: Fetch a small number of patients
        console.log('\n1. Fetching sample patients from Synthea FHIR server...');
        const patientResult = await syntheaService.fetchPatientsFromFHIR(5);

        if (patientResult.patients.length > 0) {
            console.log(`✅ Successfully fetched ${patientResult.patients.length} patients`);
            console.log(`📈 Total available: ${patientResult.totalCount || 'Unknown'}`);

            // Show first patient sample
            const firstPatient = patientResult.patients[0];
            console.log('\n📋 Sample Patient:');
            console.log(`  ID: ${firstPatient.id}`);
            console.log(`  Name: ${firstPatient.name?.[0]?.given?.join(' ')} ${firstPatient.name?.[0]?.family}`);
            console.log(`  Gender: ${firstPatient.gender}`);
            console.log(`  Birth Date: ${firstPatient.birthDate}`);

            // Test 2: Fetch conditions for this patient
            console.log('\n2. Fetching conditions for first patient...');
            const conditions = await syntheaService.fetchCancerConditions(firstPatient.id);
            console.log(`✅ Found ${conditions.length} conditions`);

            if (conditions.length > 0) {
                console.log('   Sample condition:', conditions[0].code.text || conditions[0].code.coding[0]?.display);
            }

            // Test 3: Fetch lab observations
            console.log('\n3. Fetching lab observations...');
            const labs = await syntheaService.fetchLabObservations(firstPatient.id);
            console.log(`✅ Found ${labs.length} lab observations`);

            if (labs.length > 0) {
                const lab = labs[0];
                console.log('   Sample lab:', lab.code.text || lab.code.coding[0]?.display);
                if (lab.valueQuantity) {
                    console.log(`   Value: ${lab.valueQuantity.value} ${lab.valueQuantity.unit}`);
                }
            }

            // Test 4: Fetch medications
            console.log('\n4. Fetching medications...');
            const medications = await syntheaService.fetchCancerMedications(firstPatient.id);
            console.log(`✅ Found ${medications.length} medications`);

            if (medications.length > 0) {
                const med = medications[0];
                console.log('   Sample medication:', med.medicationCodeableConcept.text || med.medicationCodeableConcept.coding[0]?.display);
            }

        } else {
            console.log('❌ No patients returned from FHIR server');
        }

        // Test 5: Search for cancer patients specifically
        console.log('\n5. Searching for cancer patients...');
        const cancerResult = await syntheaService.searchCancerPatients('cancer', 5);
        console.log(`✅ Found ${cancerResult.patients.length} cancer patients`);
        console.log(`📊 Related conditions: ${cancerResult.conditions.length}`);

        // Summary
        console.log('\n📊 SYNTHEA INTEGRATION TEST RESULTS:');
        console.log('=' .repeat(50));
        console.log(`✅ FHIR Server: ${patientResult.patients.length > 0 ? 'Connected' : 'Failed'}`);
        console.log(`✅ Patient Data: ${patientResult.patients.length > 0 ? 'Available' : 'None'}`);
        console.log(`✅ Medical Records: ${conditions?.length > 0 || labs?.length > 0 || medications?.length > 0 ? 'Available' : 'Limited'}`);
        console.log(`✅ Cancer Search: ${cancerResult.patients.length > 0 ? 'Working' : 'Limited'}`);

        console.log('\n🎯 Synthea integration is working! You can now:');
        console.log('  • Fetch synthetic patient data for testing');
        console.log('  • Access medical conditions, labs, and medications');
        console.log('  • Search for patients with specific cancer types');
        console.log('  • Use this data for trial matching algorithms');

    } catch (error) {
        console.error('❌ Synthea test failed:', error.message);

        if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            console.log('\n💡 This could be due to:');
            console.log('  • Network connectivity issues');
            console.log('  • Synthea FHIR server being temporarily unavailable');
            console.log('  • Firewall blocking the connection');
        }

        return false;
    }

    return true;
}

testSynthea().catch(console.error);