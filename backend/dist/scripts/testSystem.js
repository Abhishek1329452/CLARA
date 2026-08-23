import { supabase } from '../config/supabase.js';
import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();
const API_BASE_URL = 'http://localhost:3001';
class SystemTester {
    results = [];
    async runTest(testName, testFunction) {
        const startTime = Date.now();
        try {
            console.log(`\n🧪 Running test: ${testName}`);
            const result = await testFunction();
            const duration = Date.now() - startTime;
            this.results.push({
                test_name: testName,
                passed: true,
                message: 'Test passed successfully',
                duration_ms: duration,
                data: result
            });
            console.log(`✅ ${testName} - PASSED (${duration}ms)`);
        }
        catch (error) {
            const duration = Date.now() - startTime;
            this.results.push({
                test_name: testName,
                passed: false,
                message: error.message || 'Test failed',
                duration_ms: duration
            });
            console.log(`❌ ${testName} - FAILED (${duration}ms)`);
            console.log(`   Error: ${error.message}`);
        }
    }
    async testDatabaseConnection() {
        const { data, error } = await supabase
            .from('users')
            .select('count', { count: 'exact', head: true });
        if (error) {
            throw new Error(`Database connection failed: ${error.message}`);
        }
        return { connected: true, user_count: data };
    }
    async testSchemaExists() {
        const tables = ['clinical_trials', 'patients', 'cancer_biomarkers', 'lab_results'];
        const results = {};
        for (const table of tables) {
            try {
                const { error } = await supabase
                    .from(table)
                    .select('count', { count: 'exact', head: true });
                results[table] = error ? false : true;
            }
            catch (e) {
                results[table] = false;
            }
        }
        const allTablesExist = Object.values(results).every(exists => exists);
        if (!allTablesExist) {
            throw new Error(`Missing tables: ${Object.entries(results).filter(([_, exists]) => !exists).map(([table]) => table).join(', ')}`);
        }
        return results;
    }
    async testBackendServer() {
        const response = await axios.get(`${API_BASE_URL}/health`, { timeout: 5000 });
        if (response.status !== 200) {
            throw new Error(`Backend server health check failed: ${response.status}`);
        }
        return response.data;
    }
    async testTrialsAPI() {
        // Test search endpoint
        const searchResponse = await axios.get(`${API_BASE_URL}/api/trials/search?q=cancer&limit=5`, { timeout: 10000 });
        if (!searchResponse.data.success) {
            throw new Error('Trials search API failed');
        }
        const trials = searchResponse.data.data.trials;
        if (trials.length === 0) {
            throw new Error('No trials returned from search');
        }
        // Test specific trial details
        const firstTrial = trials[0];
        const detailResponse = await axios.get(`${API_BASE_URL}/api/trials/${firstTrial.nct_id}`, { timeout: 10000 });
        if (!detailResponse.data.success) {
            throw new Error('Trial details API failed');
        }
        return {
            search_results: trials.length,
            first_trial: firstTrial.nct_id,
            details_loaded: !!detailResponse.data.data
        };
    }
    async testPatientsAPI() {
        const response = await axios.get(`${API_BASE_URL}/api/data-import/patients?limit=5`, { timeout: 10000 });
        if (!response.data.success) {
            throw new Error('Patients API failed');
        }
        const patients = response.data.data.patients;
        return {
            patient_count: patients.length,
            has_patients: patients.length > 0
        };
    }
    async testDataImportAPI() {
        // Test import stats
        const statsResponse = await axios.get(`${API_BASE_URL}/api/data-import/stats`, { timeout: 10000 });
        if (!statsResponse.data.success) {
            throw new Error('Data import stats API failed');
        }
        const stats = statsResponse.data.data.summary;
        // Test trials endpoint
        const trialsResponse = await axios.get(`${API_BASE_URL}/api/data-import/trials?limit=3`, { timeout: 10000 });
        if (!trialsResponse.data.success) {
            throw new Error('Data import trials API failed');
        }
        return {
            stats,
            trials_endpoint_working: trialsResponse.data.success
        };
    }
    async testPatientMatching() {
        // First get a patient
        const patientsResponse = await axios.get(`${API_BASE_URL}/api/data-import/patients?limit=1`, { timeout: 10000 });
        if (!patientsResponse.data.success || patientsResponse.data.data.patients.length === 0) {
            throw new Error('No patients available for matching test');
        }
        const patient = patientsResponse.data.data.patients[0];
        // Test matching
        const matchResponse = await axios.post(`${API_BASE_URL}/api/data-import/match`, {
            patient_id: patient.patient_id
        }, { timeout: 15000 });
        if (!matchResponse.data.success) {
            throw new Error('Patient matching API failed');
        }
        return {
            patient_id: patient.patient_id,
            matches_found: matchResponse.data.data.matches.length,
            match_data: matchResponse.data.data
        };
    }
    async testBiomarkersAPI() {
        // Get a patient first
        const patientsResponse = await axios.get(`${API_BASE_URL}/api/data-import/patients?limit=1`, { timeout: 10000 });
        if (!patientsResponse.data.success || patientsResponse.data.data.patients.length === 0) {
            throw new Error('No patients available for biomarkers test');
        }
        const patient = patientsResponse.data.data.patients[0];
        // Test biomarkers endpoint
        const biomarkersResponse = await axios.get(`${API_BASE_URL}/api/data-import/biomarkers/${patient.patient_id}`, { timeout: 10000 });
        if (!biomarkersResponse.data.success) {
            throw new Error('Biomarkers API failed');
        }
        return {
            patient_id: patient.patient_id,
            biomarkers: biomarkersResponse.data.data.summary
        };
    }
    async testDataCounts() {
        const queries = [
            supabase.from('clinical_trials').select('count', { count: 'exact', head: true }),
            supabase.from('patients').select('count', { count: 'exact', head: true }),
            supabase.from('cancer_biomarkers').select('count', { count: 'exact', head: true }),
            supabase.from('lab_results').select('count', { count: 'exact', head: true })
        ];
        const results = await Promise.allSettled(queries);
        const counts = {
            clinical_trials: results[0].status === 'fulfilled' ? results[0].value.count : 0,
            patients: results[1].status === 'fulfilled' ? results[1].value.count : 0,
            biomarkers: results[2].status === 'fulfilled' ? results[2].value.count : 0,
            lab_results: results[3].status === 'fulfilled' ? results[3].value.count : 0
        };
        if (counts.clinical_trials === 0 && counts.patients === 0) {
            throw new Error('No data found in database - import may not have run');
        }
        return counts;
    }
    async testEndToEndWorkflow() {
        // 1. Search for trials
        const searchResponse = await axios.get(`${API_BASE_URL}/api/trials/search?q=breast cancer&limit=3`, { timeout: 10000 });
        const trials = searchResponse.data.data.trials;
        // 2. Get patients
        const patientsResponse = await axios.get(`${API_BASE_URL}/api/data-import/patients?limit=1`, { timeout: 10000 });
        const patients = patientsResponse.data.data.patients;
        if (patients.length === 0) {
            throw new Error('No patients available for end-to-end test');
        }
        // 3. Match patient to trials
        const matchResponse = await axios.post(`${API_BASE_URL}/api/data-import/match`, {
            patient_id: patients[0].patient_id
        }, { timeout: 15000 });
        // 4. Get biomarker data
        const biomarkersResponse = await axios.get(`${API_BASE_URL}/api/data-import/biomarkers/${patients[0].patient_id}`, { timeout: 10000 });
        return {
            trials_found: trials.length,
            patient_tested: patients[0].patient_id,
            matches_found: matchResponse.data.data.matches.length,
            biomarkers_available: biomarkersResponse.data.data.biomarkers.length > 0,
            workflow_complete: true
        };
    }
    async runAllTests() {
        console.log('🚀 Starting CLARA System Tests...');
        console.log('='.repeat(60));
        // Database tests
        await this.runTest('Database Connection', () => this.testDatabaseConnection());
        await this.runTest('Database Schema', () => this.testSchemaExists());
        await this.runTest('Data Counts', () => this.testDataCounts());
        // API tests
        await this.runTest('Backend Server Health', () => this.testBackendServer());
        await this.runTest('Trials API', () => this.testTrialsAPI());
        await this.runTest('Patients API', () => this.testPatientsAPI());
        await this.runTest('Data Import API', () => this.testDataImportAPI());
        await this.runTest('Patient Matching', () => this.testPatientMatching());
        await this.runTest('Biomarkers API', () => this.testBiomarkersAPI());
        // Integration test
        await this.runTest('End-to-End Workflow', () => this.testEndToEndWorkflow());
        // Generate report
        this.generateReport();
    }
    generateReport() {
        console.log('\n' + '='.repeat(60));
        console.log('📊 CLARA System Test Report');
        console.log('='.repeat(60));
        const passed = this.results.filter(r => r.passed).length;
        const failed = this.results.filter(r => !r.passed).length;
        const totalTime = this.results.reduce((sum, r) => sum + r.duration_ms, 0);
        console.log(`\n📈 Summary:`);
        console.log(`   Total Tests: ${this.results.length}`);
        console.log(`   ✅ Passed: ${passed}`);
        console.log(`   ❌ Failed: ${failed}`);
        console.log(`   ⏱️ Total Time: ${totalTime}ms`);
        console.log(`   🎯 Success Rate: ${((passed / this.results.length) * 100).toFixed(1)}%`);
        if (failed > 0) {
            console.log('\n❌ Failed Tests:');
            this.results.filter(r => !r.passed).forEach(result => {
                console.log(`   • ${result.test_name}: ${result.message}`);
            });
        }
        if (passed === this.results.length) {
            console.log('\n🎉 All tests passed! CLARA system is working correctly.');
        }
        else {
            console.log('\n⚠️ Some tests failed. Please check the errors above.');
        }
        // Show some sample data if available
        const dataCountResult = this.results.find(r => r.test_name === 'Data Counts');
        if (dataCountResult && dataCountResult.passed) {
            console.log('\n📊 Data Summary:');
            const counts = dataCountResult.data;
            console.log(`   Clinical Trials: ${counts.clinical_trials}`);
            console.log(`   Patients: ${counts.patients}`);
            console.log(`   Biomarker Profiles: ${counts.biomarkers}`);
            console.log(`   Lab Results: ${counts.lab_results}`);
        }
        console.log('\n💡 Next Steps:');
        if (failed === 0) {
            console.log('   1. ✅ System is ready for demo use');
            console.log('   2. 🌐 Start the frontend: cd frontend && npm run dev');
            console.log('   3. 🚀 Access the application at http://localhost:5173');
            console.log('   4. 🧬 Run trial matching on imported patients');
        }
        else {
            console.log('   1. 🔧 Fix failed tests before proceeding');
            console.log('   2. 📊 Check data import: npm run import-quick');
            console.log('   3. 🔁 Re-run tests: npm run test-system');
        }
        console.log('\n' + '='.repeat(60));
    }
}
// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const tester = new SystemTester();
    tester.runAllTests()
        .then(() => {
        const failed = tester.results.filter(r => !r.passed).length;
        process.exit(failed > 0 ? 1 : 0);
    })
        .catch((error) => {
        console.error('💥 Test runner failed:', error);
        process.exit(1);
    });
}
export default SystemTester;
