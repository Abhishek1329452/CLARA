#!/usr/bin/env tsx
/**
 * Direct setup - minimal approach that should work
 */
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;
if (!supabaseUrl || !supabaseServiceKey) {
    console.log('❌ Missing Supabase credentials in .env file');
    process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseServiceKey);
async function directSetup() {
    console.log('🔧 Direct Database Setup');
    console.log('========================');
    console.log(`URL: ${supabaseUrl}`);
    console.log('');
    // Step 1: Test connection
    console.log('1. Testing connection...');
    try {
        const { data, error } = await supabase.from('_schema').select('*').limit(1);
        if (error && error.code !== '42P01') {
            console.log('❌ Connection failed:', error.message);
            return false;
        }
        console.log('✅ Connection successful');
    }
    catch (err) {
        console.log('⚠️  Connection test inconclusive, continuing...');
    }
    // Step 2: Create sample trials data
    console.log('2. Creating trial data...');
    const trials = [
        {
            nct_id: 'NCT12345678',
            title: 'Phase 2 Study of Immunotherapy in Advanced Cancer',
            brief_summary: 'This study evaluates pembrolizumab in patients with advanced cancer.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Cancer', 'Advanced Cancer', 'Solid Tumors']),
            eligibility_criteria: 'Inclusion: Age 18+, advanced cancer, ECOG 0-1. Exclusion: Prior immunotherapy.',
            study_type: 'INTERVENTIONAL',
            phase: 'Phase 2',
            enrollment: 150,
            url: 'https://clinicaltrials.gov/study/NCT12345678'
        },
        {
            nct_id: 'NCT87654321',
            title: 'CAR-T Cell Therapy for Relapsed Lymphoma',
            brief_summary: 'This study evaluates CAR-T cell therapy in lymphoma patients.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Lymphoma', 'B-Cell Lymphoma']),
            eligibility_criteria: 'Inclusion: Age 18-70, relapsed lymphoma. Exclusion: Active infection.',
            study_type: 'INTERVENTIONAL',
            phase: 'Phase 1/Phase 2',
            enrollment: 100,
            url: 'https://clinicaltrials.gov/study/NCT87654321'
        },
        {
            nct_id: 'NCT11223344',
            title: 'Breast Cancer Prevention Study',
            brief_summary: 'Prevention study for high-risk women.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Breast Cancer', 'Prevention']),
            eligibility_criteria: 'Women age 35-70, high risk for breast cancer.',
            study_type: 'INTERVENTIONAL',
            phase: 'Phase 3',
            enrollment: 2000,
            url: 'https://clinicaltrials.gov/study/NCT11223344'
        }
    ];
    let successCount = 0;
    for (const trial of trials) {
        try {
            console.log(`   Inserting ${trial.nct_id}...`);
            const { data, error } = await supabase
                .from('clinical_trials')
                .upsert(trial, { onConflict: 'nct_id' })
                .select();
            if (error) {
                console.log(`   ❌ Error: ${error.message}`);
                if (error.code === '42P01') {
                    console.log('   ℹ️  Table does not exist - this is the problem!');
                }
            }
            else {
                console.log(`   ✅ Success: ${trial.nct_id}`);
                successCount++;
            }
        }
        catch (err) {
            console.log(`   ❌ Exception: ${err}`);
        }
    }
    console.log(`3. Results: ${successCount}/${trials.length} trials inserted`);
    if (successCount === 0) {
        console.log('');
        console.log('❌ DATABASE DOES NOT EXIST');
        console.log('');
        console.log('🔧 MANUAL FIX REQUIRED:');
        console.log('1. Go to: https://supabase.com/dashboard');
        console.log('2. Open your project: adfcwwzbxahqooolpnbq');
        console.log('3. Go to SQL Editor');
        console.log('4. Run this SQL:');
        console.log('');
        console.log(createTableSQL);
        console.log('');
        console.log('5. Then run: npm run quick-db-setup');
        return false;
    }
    // Step 3: Verify
    console.log('4. Verifying...');
    try {
        const { data: allTrials, error, count } = await supabase
            .from('clinical_trials')
            .select('nct_id, title', { count: 'exact' });
        if (error) {
            console.log('❌ Verification failed:', error.message);
            return false;
        }
        console.log(`✅ SUCCESS: ${count} trials in database`);
        allTrials?.forEach((trial, index) => {
            console.log(`   ${index + 1}. ${trial.nct_id}: ${trial.title}`);
        });
        return true;
    }
    catch (err) {
        console.log('❌ Verification exception:', err);
        return false;
    }
}
const createTableSQL = `
CREATE TABLE IF NOT EXISTS clinical_trials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nct_id VARCHAR(50) UNIQUE NOT NULL,
  title TEXT NOT NULL,
  official_title TEXT,
  brief_summary TEXT,
  detailed_description TEXT,
  status VARCHAR(50) NOT NULL DEFAULT 'RECRUITING',
  conditions JSONB DEFAULT '[]',
  keywords JSONB DEFAULT '[]',
  interventions JSONB DEFAULT '[]',
  study_arms JSONB DEFAULT '[]',
  eligibility_criteria TEXT,
  structured_criteria JSONB DEFAULT '{}',
  locations JSONB DEFAULT '[]',
  sponsors JSONB DEFAULT '[]',
  study_type VARCHAR(50) DEFAULT 'INTERVENTIONAL',
  phase VARCHAR(20),
  enrollment INTEGER DEFAULT 0,
  enrollment_type VARCHAR(20) DEFAULT 'Estimated',
  design_info JSONB DEFAULT '{}',
  primary_outcomes JSONB DEFAULT '[]',
  secondary_outcomes JSONB DEFAULT '[]',
  start_date DATE,
  completion_date DATE,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  url TEXT,
  external_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert sample data
INSERT INTO clinical_trials (nct_id, title, brief_summary, status, conditions, eligibility_criteria, study_type, phase, enrollment, url) VALUES
('NCT12345678', 'Phase 2 Study of Immunotherapy in Advanced Cancer', 'This study evaluates pembrolizumab in patients with advanced cancer.', 'RECRUITING', '["Cancer", "Advanced Cancer", "Solid Tumors"]', 'Inclusion: Age 18+, advanced cancer, ECOG 0-1. Exclusion: Prior immunotherapy.', 'INTERVENTIONAL', 'Phase 2', 150, 'https://clinicaltrials.gov/study/NCT12345678'),
('NCT87654321', 'CAR-T Cell Therapy for Relapsed Lymphoma', 'This study evaluates CAR-T cell therapy in lymphoma patients.', 'RECRUITING', '["Lymphoma", "B-Cell Lymphoma"]', 'Inclusion: Age 18-70, relapsed lymphoma. Exclusion: Active infection.', 'INTERVENTIONAL', 'Phase 1/Phase 2', 100, 'https://clinicaltrials.gov/study/NCT87654321'),
('NCT11223344', 'Breast Cancer Prevention Study', 'Prevention study for high-risk women.', 'RECRUITING', '["Breast Cancer", "Prevention"]', 'Women age 35-70, high risk for breast cancer.', 'INTERVENTIONAL', 'Phase 3', 2000, 'https://clinicaltrials.gov/study/NCT11223344')
ON CONFLICT (nct_id) DO NOTHING;
`;
async function main() {
    const success = await directSetup();
    console.log('\n' + '='.repeat(50));
    if (success) {
        console.log('🎉 DATABASE READY!');
        console.log('');
        console.log('✅ Next steps:');
        console.log('   1. Start backend: npm run dev');
        console.log('   2. Start frontend: npm run dev');
        console.log('   3. Go to /trials');
        console.log('   4. Click "See Details" - it will work!');
    }
    else {
        console.log('❌ MANUAL SETUP REQUIRED');
        console.log('Follow the instructions above to create the database table.');
    }
}
if (import.meta.url === `file://${process.argv[1]}`) {
    main();
}
