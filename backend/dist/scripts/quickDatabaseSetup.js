#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function quickSetup() {
    console.log('🚀 Quick Database Setup');
    console.log('======================');
    try {
        // Test connection first
        console.log('1. Testing connection...');
        const { data, error: connError } = await supabaseAdmin
            .from('_supabase_migrations')
            .select('*')
            .limit(1);
        if (connError) {
            console.log('⚠️  Connection issue, but continuing...');
        }
        else {
            console.log('✅ Connected to Supabase');
        }
        // Insert sample trial data (this will create table if it doesn't exist)
        console.log('2. Creating table and inserting data...');
        const sampleTrial = {
            nct_id: 'NCT12345678',
            title: 'Phase 2 Study of Immunotherapy in Advanced Cancer',
            official_title: 'A Phase 2 Study of Pembrolizumab in Advanced Cancer',
            brief_summary: 'This study evaluates pembrolizumab in patients with advanced cancer.',
            detailed_description: 'This is a phase 2 study to evaluate the safety and efficacy of pembrolizumab in patients with advanced solid tumors who have progressed on standard therapy.',
            status: 'RECRUITING',
            conditions: ['Cancer', 'Advanced Cancer', 'Solid Tumors'],
            keywords: ['immunotherapy', 'cancer', 'pembrolizumab'],
            interventions: [
                {
                    type: 'Drug',
                    name: 'Pembrolizumab',
                    description: 'Pembrolizumab 200mg IV every 3 weeks'
                }
            ],
            study_arms: [
                {
                    label: 'Treatment Arm',
                    type: 'Experimental',
                    description: 'Pembrolizumab treatment',
                    interventionNames: ['Pembrolizumab']
                }
            ],
            eligibility_criteria: 'Inclusion: Age 18+, advanced cancer, ECOG 0-1. Exclusion: Prior immunotherapy.',
            structured_criteria: {
                minimumAge: '18 Years',
                maximumAge: 'N/A',
                sex: 'All',
                healthyVolunteers: 'No'
            },
            locations: [
                {
                    facility: 'Memorial Sloan Kettering Cancer Center',
                    city: 'New York',
                    state: 'NY',
                    country: 'United States',
                    status: 'RECRUITING',
                    contacts: [
                        {
                            name: 'Dr. Sarah Johnson',
                            role: 'Principal Investigator',
                            phone: '(212) 639-2000',
                            email: 'research@mskcc.org'
                        }
                    ]
                }
            ],
            sponsors: [
                {
                    name: 'Memorial Sloan Kettering Cancer Center',
                    type: 'lead',
                    class: 'Other'
                }
            ],
            study_type: 'INTERVENTIONAL',
            phase: 'Phase 2',
            enrollment: 150,
            enrollment_type: 'Estimated',
            design_info: {
                allocation: 'N/A',
                interventionModel: 'Single Group Assignment',
                primaryPurpose: 'Treatment',
                masking: 'None (Open Label)'
            },
            primary_outcomes: [
                {
                    measure: 'Overall Response Rate',
                    description: 'Percentage of participants with complete or partial response',
                    timeFrame: '24 months'
                }
            ],
            secondary_outcomes: [
                {
                    measure: 'Progression-Free Survival',
                    description: 'Time from treatment to disease progression',
                    timeFrame: '36 months'
                }
            ],
            start_date: '2024-01-15',
            completion_date: '2026-12-31',
            url: 'https://clinicaltrials.gov/study/NCT12345678',
            external_url: 'https://clinicaltrials.gov/study/NCT12345678'
        };
        const { data: insertData, error: insertError } = await supabaseAdmin
            .from('clinical_trials')
            .upsert(sampleTrial, { onConflict: 'nct_id' })
            .select();
        if (insertError) {
            console.log('❌ Insert failed:', insertError.message);
            return false;
        }
        console.log('✅ First trial inserted');
        // Add more trials
        const moreTrials = [
            {
                nct_id: 'NCT87654321',
                title: 'CAR-T Cell Therapy for Lymphoma',
                official_title: 'Phase 1/2 Study of CAR-T Cell Therapy in B-Cell Lymphoma',
                brief_summary: 'This study evaluates CAR-T cell therapy in lymphoma patients.',
                detailed_description: 'Phase 1/2 study of CD19-directed CAR-T cells in relapsed/refractory B-cell lymphoma.',
                status: 'RECRUITING',
                conditions: ['Lymphoma', 'B-Cell Lymphoma'],
                keywords: ['CAR-T', 'lymphoma', 'immunotherapy'],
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
                conditions: ['Breast Cancer', 'Prevention'],
                keywords: ['prevention', 'breast cancer'],
                eligibility_criteria: 'Women age 35-70, high risk for breast cancer.',
                study_type: 'INTERVENTIONAL',
                phase: 'Phase 3',
                enrollment: 2000,
                url: 'https://clinicaltrials.gov/study/NCT11223344'
            }
        ];
        for (const trial of moreTrials) {
            const { error } = await supabaseAdmin
                .from('clinical_trials')
                .upsert(trial, { onConflict: 'nct_id' });
            if (error) {
                console.log(`⚠️  Error inserting ${trial.nct_id}: ${error.message}`);
            }
            else {
                console.log(`✅ Inserted: ${trial.nct_id}`);
            }
        }
        // Verify
        console.log('3. Verifying setup...');
        const { data: allTrials, error: verifyError, count } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, title', { count: 'exact' });
        if (verifyError) {
            console.log('❌ Verification failed:', verifyError.message);
            return false;
        }
        console.log(`✅ Database ready with ${count} trials!`);
        console.log('📋 Available trials:');
        allTrials?.forEach((trial, index) => {
            console.log(`   ${index + 1}. ${trial.nct_id}: ${trial.title}`);
        });
        return true;
    }
    catch (error) {
        console.error('❌ Setup failed:', error);
        return false;
    }
}
async function main() {
    const success = await quickSetup();
    console.log('\n' + '='.repeat(40));
    if (success) {
        console.log('🎉 SUCCESS! Database is ready');
        console.log('');
        console.log('Next steps:');
        console.log('1. npm run dev (start backend)');
        console.log('2. npm run dev (start frontend in another terminal)');
        console.log('3. Visit /trials and click "See Details"');
    }
    else {
        console.log('❌ Setup failed');
    }
}
if (import.meta.url === `file://${process.argv[1]}`) {
    main();
}
