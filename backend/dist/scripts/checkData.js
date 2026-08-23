import { supabase } from '../config/supabase.js';
async function checkDataStatus() {
    console.log('🔍 Checking CLARA Data Import Status...\n');
    try {
        // Test database connection
        console.log('1. Testing database connection...');
        const { data: connectionTest, error: connectionError } = await supabase
            .from('users')
            .select('count', { count: 'exact', head: true });
        if (connectionError) {
            console.log('❌ Database connection failed:', connectionError.message);
            return;
        }
        console.log('✅ Database connection successful\n');
        // Check table existence and counts
        const tables = [
            { name: 'clinical_trials', description: 'Clinical Trials' },
            { name: 'patients', description: 'Patients' },
            { name: 'cancer_biomarkers', description: 'Biomarker Profiles' },
            { name: 'lab_results', description: 'Lab Results' }
        ];
        console.log('2. Checking data counts...');
        const results = {};
        for (const table of tables) {
            try {
                const { count, error } = await supabase
                    .from(table.name)
                    .select('count', { count: 'exact', head: true });
                if (error) {
                    console.log(`❌ ${table.description}: Error - ${error.message}`);
                    results[table.name] = { count: 0, error: error.message };
                }
                else {
                    console.log(`✅ ${table.description}: ${count || 0} records`);
                    results[table.name] = { count: count || 0, error: null };
                }
            }
            catch (e) {
                console.log(`❌ ${table.description}: ${e.message}`);
                results[table.name] = { count: 0, error: e.message };
            }
        }
        console.log('\n3. Data summary:');
        const totalTrials = results.clinical_trials?.count || 0;
        const totalPatients = results.patients?.count || 0;
        const totalBiomarkers = results.cancer_biomarkers?.count || 0;
        const totalLabs = results.lab_results?.count || 0;
        console.log(`📊 Total Records: ${totalTrials + totalPatients + totalBiomarkers + totalLabs}`);
        console.log(`   Clinical Trials: ${totalTrials}`);
        console.log(`   Patients: ${totalPatients}`);
        console.log(`   Biomarker Profiles: ${totalBiomarkers}`);
        console.log(`   Lab Results: ${totalLabs}`);
        // Check if data exists
        if (totalTrials === 0 && totalPatients === 0) {
            console.log('\n⚠️  No data found! You need to run the import:');
            console.log('   npm run import-quick   (for quick demo)');
            console.log('   npm run import-all     (for full import)');
        }
        else {
            console.log('\n✅ Data import appears successful!');
            // Show sample data
            if (totalTrials > 0) {
                console.log('\n4. Sample clinical trial:');
                const { data: sampleTrial } = await supabase
                    .from('clinical_trials')
                    .select('nct_id, title, status, conditions')
                    .limit(1)
                    .single();
                if (sampleTrial) {
                    console.log(`   NCT ID: ${sampleTrial.nct_id}`);
                    console.log(`   Title: ${sampleTrial.title.substring(0, 60)}...`);
                    console.log(`   Status: ${sampleTrial.status}`);
                    console.log(`   Conditions: ${sampleTrial.conditions?.slice(0, 2).join(', ')}`);
                }
            }
            if (totalPatients > 0) {
                console.log('\n5. Sample patient:');
                const { data: samplePatient } = await supabase
                    .from('patients')
                    .select('patient_id, demographics, medical_history')
                    .limit(1)
                    .single();
                if (samplePatient) {
                    console.log(`   Patient ID: ${samplePatient.patient_id}`);
                    console.log(`   Demographics: ${JSON.stringify(samplePatient.demographics || {})}`);
                    console.log(`   Cancer Type: ${samplePatient.medical_history?.cancer_type || 'N/A'}`);
                }
            }
        }
        console.log('\n6. Next steps:');
        if (totalTrials > 0 && totalPatients > 0) {
            console.log('   ✅ Start backend: npm run dev');
            console.log('   ✅ Start frontend: cd ../frontend && npm run dev');
            console.log('   ✅ Test matching: npm run test-system');
            console.log('   ✅ Access app: http://localhost:5173');
        }
        else {
            console.log('   1. Run data import: npm run import-quick');
            console.log('   2. Test system: npm run test-system');
            console.log('   3. Start servers: npm run dev');
        }
    }
    catch (error) {
        console.error('💥 Error checking data status:', error);
    }
}
// Run check
checkDataStatus();
