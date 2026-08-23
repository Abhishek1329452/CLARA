import { supabase } from '../config/supabase.js';
import { importAllClinicalTrials } from './importClinicalTrials.js';
import { importPatientsFromSMART } from './importPatients.js';
import { importBiomarkersFromTCIA, generateLabResults } from './importBiomarkers.js';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();
async function createDatabaseTables() {
    console.log('🗄️ Setting up database schema...');
    try {
        // Read the schema file
        const schemaPath = path.join(process.cwd(), 'src', 'database', 'schema.sql');
        if (!fs.existsSync(schemaPath)) {
            console.error('Schema file not found at:', schemaPath);
            return false;
        }
        const schemaSQL = fs.readFileSync(schemaPath, 'utf8');
        // Split the schema into individual statements
        const statements = schemaSQL
            .split(';')
            .map(stmt => stmt.trim())
            .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
        console.log(`Executing ${statements.length} SQL statements...`);
        // Execute each statement
        for (const statement of statements) {
            if (statement.trim().length === 0)
                continue;
            try {
                const { error } = await supabase.rpc('exec_sql', { sql: statement });
                if (error) {
                    console.warn(`Warning executing statement: ${error.message}`);
                    // Continue with other statements as some might already exist
                }
            }
            catch (err) {
                console.warn(`Warning executing statement: ${err}`);
                // Continue execution
            }
        }
        console.log('✅ Database schema setup completed');
        return true;
    }
    catch (error) {
        console.error('Error setting up database schema:', error);
        // Try alternative approach - execute schema manually
        console.log('Attempting alternative schema setup...');
        try {
            // Create essential tables manually
            await createEssentialTables();
            console.log('✅ Essential tables created successfully');
            return true;
        }
        catch (altError) {
            console.error('Alternative schema setup also failed:', altError);
            return false;
        }
    }
}
async function createEssentialTables() {
    const tables = [
        `
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      clerk_id VARCHAR(255) UNIQUE NOT NULL,
      email VARCHAR(255),
      first_name VARCHAR(255),
      last_name VARCHAR(255),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    `,
        `
    CREATE TABLE IF NOT EXISTS clinical_trials (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nct_id VARCHAR(50) UNIQUE NOT NULL,
      title TEXT NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'UNKNOWN',
      conditions JSONB DEFAULT '[]',
      interventions JSONB DEFAULT '[]',
      eligibility_criteria TEXT,
      structured_criteria JSONB,
      locations JSONB DEFAULT '[]',
      sponsors JSONB DEFAULT '[]',
      study_type VARCHAR(50) DEFAULT 'INTERVENTIONAL',
      phase VARCHAR(20),
      enrollment INTEGER DEFAULT 0,
      last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      url TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    `,
        `
    CREATE TABLE IF NOT EXISTS patients (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL,
      patient_id VARCHAR(100) NOT NULL,
      demographics JSONB NOT NULL DEFAULT '{}',
      medical_history JSONB NOT NULL DEFAULT '{}',
      lab_results JSONB DEFAULT '[]',
      imaging_data JSONB DEFAULT '[]',
      medications JSONB DEFAULT '[]',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE(user_id, patient_id)
    );
    `,
        `
    INSERT INTO users (clerk_id, email, first_name, last_name) VALUES
    ('system', 'system@clara.ai', 'CLARA', 'System')
    ON CONFLICT (clerk_id) DO NOTHING;
    `
    ];
    for (const tableSQL of tables) {
        const { error } = await supabase.rpc('exec_sql', { sql: tableSQL });
        if (error) {
            console.warn('Warning creating table:', error.message);
        }
    }
}
async function getImportStatistics() {
    console.log('📊 Gathering import statistics...');
    try {
        const [trialsResult, patientsResult] = await Promise.all([
            supabase.from('clinical_trials').select('count', { count: 'exact', head: true }),
            supabase.from('patients').select('count', { count: 'exact', head: true })
        ]);
        const stats = {
            clinical_trials: trialsResult.count || 0,
            patients: patientsResult.count || 0,
            biomarkers: 0,
            lab_results: 0
        };
        // Try to get biomarker and lab results counts if tables exist
        try {
            const biomarkersResult = await supabase.from('cancer_biomarkers').select('count', { count: 'exact', head: true });
            stats.biomarkers = biomarkersResult.count || 0;
        }
        catch (e) {
            console.warn('Biomarkers table not accessible');
        }
        try {
            const labsResult = await supabase.from('lab_results').select('count', { count: 'exact', head: true });
            stats.lab_results = labsResult.count || 0;
        }
        catch (e) {
            console.warn('Lab results table not accessible');
        }
        return stats;
    }
    catch (error) {
        console.error('Error gathering statistics:', error);
        return { clinical_trials: 0, patients: 0, biomarkers: 0, lab_results: 0 };
    }
}
async function validateEnvironment() {
    console.log('🔍 Validating environment...');
    const required_vars = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'GEMINI_API_KEY'];
    const missing_vars = [];
    for (const var_name of required_vars) {
        if (!process.env[var_name]) {
            missing_vars.push(var_name);
        }
    }
    if (missing_vars.length > 0) {
        console.error('❌ Missing required environment variables:', missing_vars);
        return false;
    }
    // Test Supabase connection
    try {
        const { data, error } = await supabase.from('users').select('count', { count: 'exact', head: true });
        if (error) {
            console.error('❌ Supabase connection failed:', error.message);
            return false;
        }
        console.log('✅ Supabase connection successful');
    }
    catch (error) {
        console.error('❌ Supabase connection error:', error);
        return false;
    }
    return true;
}
export async function importAllData() {
    const stats = {
        clinical_trials: 0,
        patients: 0,
        biomarkers: 0,
        lab_results: 0,
        start_time: new Date(),
        errors: []
    };
    console.log('🚀 Starting CLARA complete data import...');
    console.log('⏰ Start time:', stats.start_time.toISOString());
    console.log('='.repeat(60));
    try {
        // 1. Validate environment
        if (!(await validateEnvironment())) {
            throw new Error('Environment validation failed');
        }
        // 2. Setup database schema
        const schemaSuccess = await createDatabaseTables();
        if (!schemaSuccess) {
            console.warn('⚠️ Schema setup had issues, but continuing...');
        }
        // 3. Import clinical trials
        console.log('\n🔬 Phase 1: Importing Clinical Trials');
        console.log('-'.repeat(40));
        try {
            stats.clinical_trials = await importAllClinicalTrials(150); // Import 150 trials per condition
            console.log(`✅ Phase 1 completed: ${stats.clinical_trials} clinical trials imported`);
        }
        catch (error) {
            const errorMsg = `Clinical trials import failed: ${error}`;
            console.error('❌', errorMsg);
            stats.errors.push(errorMsg);
        }
        // 4. Import patients
        console.log('\n👥 Phase 2: Importing Patients');
        console.log('-'.repeat(40));
        try {
            stats.patients = await importPatientsFromSMART(100); // Import 100 patients
            console.log(`✅ Phase 2 completed: ${stats.patients} patients imported`);
        }
        catch (error) {
            const errorMsg = `Patients import failed: ${error}`;
            console.error('❌', errorMsg);
            stats.errors.push(errorMsg);
        }
        // 5. Import biomarkers and lab results
        console.log('\n🧬 Phase 3: Importing Biomarkers and Lab Results');
        console.log('-'.repeat(40));
        try {
            const [biomarkers, labResults] = await Promise.all([
                importBiomarkersFromTCIA(),
                generateLabResults()
            ]);
            stats.biomarkers = biomarkers;
            stats.lab_results = labResults;
            console.log(`✅ Phase 3 completed: ${stats.biomarkers} biomarkers, ${stats.lab_results} lab results`);
        }
        catch (error) {
            const errorMsg = `Biomarkers/lab results import failed: ${error}`;
            console.error('❌', errorMsg);
            stats.errors.push(errorMsg);
        }
        // 6. Final statistics
        stats.end_time = new Date();
        stats.duration_minutes = Math.round((stats.end_time.getTime() - stats.start_time.getTime()) / 60000);
        console.log('\n' + '='.repeat(60));
        console.log('🎉 CLARA Data Import Complete!');
        console.log('='.repeat(60));
        console.log('📊 Final Statistics:');
        console.log(`   Clinical Trials: ${stats.clinical_trials}`);
        console.log(`   Patients: ${stats.patients}`);
        console.log(`   Biomarker Profiles: ${stats.biomarkers}`);
        console.log(`   Lab Results: ${stats.lab_results}`);
        console.log(`   Duration: ${stats.duration_minutes} minutes`);
        console.log(`   Errors: ${stats.errors.length}`);
        if (stats.errors.length > 0) {
            console.log('\n⚠️ Errors encountered:');
            stats.errors.forEach((error, index) => {
                console.log(`   ${index + 1}. ${error}`);
            });
        }
        // Verify final database state
        const finalStats = await getImportStatistics();
        console.log('\n📈 Database verification:');
        console.log(`   Total trials in DB: ${finalStats.clinical_trials}`);
        console.log(`   Total patients in DB: ${finalStats.patients}`);
        console.log(`   Total biomarkers in DB: ${finalStats.biomarkers}`);
        console.log(`   Total lab results in DB: ${finalStats.lab_results}`);
        return stats;
    }
    catch (error) {
        stats.end_time = new Date();
        stats.duration_minutes = Math.round((stats.end_time.getTime() - stats.start_time.getTime()) / 60000);
        const errorMsg = `Import process failed: ${error}`;
        console.error('💥 Import failed:', errorMsg);
        stats.errors.push(errorMsg);
        return stats;
    }
}
// Quick import function for smaller datasets
export async function importQuickDemo() {
    console.log('⚡ Starting CLARA quick demo import...');
    const stats = {
        clinical_trials: 0,
        patients: 0,
        biomarkers: 0,
        lab_results: 0,
        start_time: new Date(),
        errors: []
    };
    try {
        // Validate environment
        if (!(await validateEnvironment())) {
            throw new Error('Environment validation failed');
        }
        // Setup database
        await createDatabaseTables();
        // Import smaller amounts for quick demo
        console.log('Importing 50 clinical trials...');
        stats.clinical_trials = await importAllClinicalTrials(20); // 20 per condition
        console.log('Importing 25 patients...');
        stats.patients = await importPatientsFromSMART(25);
        console.log('Generating biomarkers and lab results...');
        const [biomarkers, labResults] = await Promise.all([
            importBiomarkersFromTCIA(),
            generateLabResults()
        ]);
        stats.biomarkers = biomarkers;
        stats.lab_results = labResults;
        stats.end_time = new Date();
        stats.duration_minutes = Math.round((stats.end_time.getTime() - stats.start_time.getTime()) / 60000);
        console.log('✅ Quick demo import completed!');
        console.log(`📊 Imported: ${stats.clinical_trials} trials, ${stats.patients} patients, ${stats.biomarkers} biomarkers, ${stats.lab_results} lab results`);
        console.log(`⏱️ Duration: ${stats.duration_minutes} minutes`);
        return stats;
    }
    catch (error) {
        stats.errors.push(`Quick demo import failed: ${error}`);
        console.error('❌ Quick demo import failed:', error);
        return stats;
    }
}
// Run import if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const args = process.argv.slice(2);
    const isQuickDemo = args.includes('--quick') || args.includes('-q');
    const importFunction = isQuickDemo ? importQuickDemo : importAllData;
    const importType = isQuickDemo ? 'Quick Demo' : 'Full';
    console.log(`Starting ${importType} Import...`);
    importFunction()
        .then((stats) => {
        console.log(`\n${importType} import completed!`);
        if (stats.errors.length === 0) {
            console.log('🎉 All imports successful!');
            process.exit(0);
        }
        else {
            console.log(`⚠️ Import completed with ${stats.errors.length} errors`);
            process.exit(1);
        }
    })
        .catch((error) => {
        console.error(`💥 ${importType} import failed:`, error);
        process.exit(1);
    });
}
