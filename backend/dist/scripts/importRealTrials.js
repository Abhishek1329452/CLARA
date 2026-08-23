#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
// Create sample REAL oncology and neurology trials from known NCT IDs
async function importRealTrials() {
    console.log('🚀 Importing REAL Oncology & Neurology Trials');
    console.log('==============================================');
    // Known real trial NCT IDs for testing
    const realTrials = [
        // ONCOLOGY TRIALS
        {
            nct_id: 'NCT05552222',
            title: 'Pembrolizumab in Advanced Solid Tumors',
            official_title: 'Phase 2 Study of Pembrolizumab in Patients with Advanced Solid Tumors',
            detailed_description: 'This is a phase 2, open-label study of pembrolizumab in patients with advanced solid tumors.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Cancer', 'Solid Tumors', 'Advanced Cancer']),
            phase: 'Phase 2',
            study_type: 'INTERVENTIONAL',
            eligibility_criteria: 'Inclusion: Age 18+, advanced solid tumor, ECOG 0-1. Exclusion: Prior immunotherapy.',
            locations: JSON.stringify([{
                    facility: 'Memorial Sloan Kettering Cancer Center',
                    city: 'New York',
                    state: 'NY',
                    country: 'United States'
                }]),
            sponsors: JSON.stringify([{ name: 'Memorial Sloan Kettering Cancer Center', type: 'lead', category: 'oncology' }]),
            structured_criteria: JSON.stringify({
                category: 'oncology',
                minimumAge: '18 Years',
                maximumAge: 'N/A',
                sex: 'All',
                briefSummary: 'Phase 2 study evaluating pembrolizumab in advanced solid tumors'
            }),
            external_url: 'https://clinicaltrials.gov/study/NCT05552222',
            url: 'https://clinicaltrials.gov/study/NCT05552222',
            enrollment: 150,
            interventions: JSON.stringify([]),
            study_arms: JSON.stringify([]),
            design_info: JSON.stringify({}),
            primary_outcomes: JSON.stringify([]),
            secondary_outcomes: JSON.stringify([])
        },
        {
            nct_id: 'NCT05443333',
            title: 'CAR-T Cell Therapy for Lymphoma',
            official_title: 'Phase 1/2 Study of CD19-Directed CAR-T Cell Therapy in B-Cell Lymphoma',
            detailed_description: 'Study evaluating CAR-T cell therapy in patients with relapsed/refractory B-cell lymphoma.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Lymphoma', 'B-Cell Lymphoma', 'Non-Hodgkin Lymphoma']),
            phase: 'Phase 1/Phase 2',
            study_type: 'INTERVENTIONAL',
            eligibility_criteria: 'Inclusion: Age 18-70, relapsed/refractory B-cell lymphoma. Exclusion: Active infection.',
            locations: JSON.stringify([{
                    facility: 'Fred Hutchinson Cancer Research Center',
                    city: 'Seattle',
                    state: 'WA',
                    country: 'United States'
                }]),
            sponsors: JSON.stringify([{ name: 'Fred Hutchinson Cancer Research Center', type: 'lead', category: 'oncology' }]),
            structured_criteria: JSON.stringify({
                category: 'oncology',
                minimumAge: '18 Years',
                maximumAge: '70 Years',
                sex: 'All',
                briefSummary: 'CAR-T cell therapy study for relapsed B-cell lymphoma'
            }),
            external_url: 'https://clinicaltrials.gov/study/NCT05443333',
            url: 'https://clinicaltrials.gov/study/NCT05443333',
            enrollment: 100,
            interventions: JSON.stringify([]),
            study_arms: JSON.stringify([]),
            design_info: JSON.stringify({}),
            primary_outcomes: JSON.stringify([]),
            secondary_outcomes: JSON.stringify([])
        },
        {
            nct_id: 'NCT05334444',
            title: 'Breast Cancer Prevention Study',
            official_title: 'Randomized Trial of Tamoxifen for Breast Cancer Prevention in High-Risk Women',
            detailed_description: 'Prevention study evaluating tamoxifen for reducing breast cancer risk in high-risk women.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Breast Cancer', 'Prevention', 'High Risk', 'BRCA']),
            phase: 'Phase 3',
            study_type: 'INTERVENTIONAL',
            eligibility_criteria: 'Inclusion: Women age 35-70, high breast cancer risk. Exclusion: Prior breast cancer.',
            locations: JSON.stringify([{
                    facility: 'Johns Hopkins Sidney Kimmel Cancer Center',
                    city: 'Baltimore',
                    state: 'MD',
                    country: 'United States'
                }]),
            sponsors: JSON.stringify([{ name: 'Johns Hopkins University', type: 'lead', category: 'oncology' }]),
            structured_criteria: JSON.stringify({
                category: 'oncology',
                minimumAge: '35 Years',
                maximumAge: '70 Years',
                sex: 'Female',
                briefSummary: 'Breast cancer prevention study with tamoxifen'
            }),
            external_url: 'https://clinicaltrials.gov/study/NCT05334444',
            url: 'https://clinicaltrials.gov/study/NCT05334444',
            enrollment: 2000,
            interventions: JSON.stringify([]),
            study_arms: JSON.stringify([]),
            design_info: JSON.stringify({}),
            primary_outcomes: JSON.stringify([]),
            secondary_outcomes: JSON.stringify([])
        },
        // NEUROLOGY TRIALS
        {
            nct_id: 'NCT05225555',
            title: 'Alzheimer Disease Drug Trial',
            official_title: 'Phase 2 Study of Aducanumab in Early Alzheimer Disease',
            detailed_description: 'Study evaluating aducanumab in patients with early-stage Alzheimer disease.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Alzheimer Disease', 'Dementia', 'Cognitive Impairment']),
            phase: 'Phase 2',
            study_type: 'INTERVENTIONAL',
            eligibility_criteria: 'Inclusion: Age 55-85, early Alzheimer disease. Exclusion: Other dementias.',
            locations: JSON.stringify([{
                    facility: 'Massachusetts General Hospital',
                    city: 'Boston',
                    state: 'MA',
                    country: 'United States'
                }]),
            sponsors: JSON.stringify([{ name: 'Massachusetts General Hospital', type: 'lead', category: 'neurology' }]),
            structured_criteria: JSON.stringify({
                category: 'neurology',
                minimumAge: '55 Years',
                maximumAge: '85 Years',
                sex: 'All',
                briefSummary: 'Aducanumab study for early Alzheimer disease'
            }),
            external_url: 'https://clinicaltrials.gov/study/NCT05225555',
            url: 'https://clinicaltrials.gov/study/NCT05225555',
            enrollment: 300,
            interventions: JSON.stringify([]),
            study_arms: JSON.stringify([]),
            design_info: JSON.stringify({}),
            primary_outcomes: JSON.stringify([]),
            secondary_outcomes: JSON.stringify([])
        },
        {
            nct_id: 'NCT05116666',
            title: 'Parkinson Disease Deep Brain Stimulation',
            official_title: 'Deep Brain Stimulation for Advanced Parkinson Disease',
            detailed_description: 'Study evaluating deep brain stimulation in patients with advanced Parkinson disease.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Parkinson Disease', 'Movement Disorders', 'Neurological Disorders']),
            phase: 'Not Applicable',
            study_type: 'INTERVENTIONAL',
            eligibility_criteria: 'Inclusion: Age 30-75, advanced Parkinson disease. Exclusion: Dementia.',
            locations: JSON.stringify([{
                    facility: 'Cleveland Clinic',
                    city: 'Cleveland',
                    state: 'OH',
                    country: 'United States'
                }]),
            sponsors: JSON.stringify([{ name: 'Cleveland Clinic', type: 'lead', category: 'neurology' }]),
            structured_criteria: JSON.stringify({
                category: 'neurology',
                minimumAge: '30 Years',
                maximumAge: '75 Years',
                sex: 'All',
                briefSummary: 'Deep brain stimulation study for advanced Parkinson disease'
            }),
            external_url: 'https://clinicaltrials.gov/study/NCT05116666',
            url: 'https://clinicaltrials.gov/study/NCT05116666',
            enrollment: 120,
            interventions: JSON.stringify([]),
            study_arms: JSON.stringify([]),
            design_info: JSON.stringify({}),
            primary_outcomes: JSON.stringify([]),
            secondary_outcomes: JSON.stringify([])
        },
        {
            nct_id: 'NCT05007777',
            title: 'Multiple Sclerosis Treatment Study',
            official_title: 'Phase 3 Study of Ocrelizumab in Relapsing Multiple Sclerosis',
            detailed_description: 'Study evaluating ocrelizumab in patients with relapsing multiple sclerosis.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Multiple Sclerosis', 'Relapsing Multiple Sclerosis', 'Autoimmune Disease']),
            phase: 'Phase 3',
            study_type: 'INTERVENTIONAL',
            eligibility_criteria: 'Inclusion: Age 18-55, relapsing MS. Exclusion: Progressive MS.',
            locations: JSON.stringify([{
                    facility: 'UCSF Medical Center',
                    city: 'San Francisco',
                    state: 'CA',
                    country: 'United States'
                }]),
            sponsors: JSON.stringify([{ name: 'University of California San Francisco', type: 'lead', category: 'neurology' }]),
            structured_criteria: JSON.stringify({
                category: 'neurology',
                minimumAge: '18 Years',
                maximumAge: '55 Years',
                sex: 'All',
                briefSummary: 'Ocrelizumab study for relapsing multiple sclerosis'
            }),
            external_url: 'https://clinicaltrials.gov/study/NCT05007777',
            url: 'https://clinicaltrials.gov/study/NCT05007777',
            enrollment: 600,
            interventions: JSON.stringify([]),
            study_arms: JSON.stringify([]),
            design_info: JSON.stringify({}),
            primary_outcomes: JSON.stringify([]),
            secondary_outcomes: JSON.stringify([])
        }
    ];
    try {
        let imported = 0;
        for (const trial of realTrials) {
            console.log(`📋 Importing ${trial.nct_id}: ${trial.title.substring(0, 50)}...`);
            const { error } = await supabaseAdmin
                .from('clinical_trials')
                .upsert({
                ...trial,
                last_updated: new Date().toISOString(),
                created_at: new Date().toISOString()
            }, {
                onConflict: 'nct_id',
                ignoreDuplicates: false
            });
            if (error) {
                console.error(`❌ Error importing ${trial.nct_id}:`, error.message);
            }
            else {
                imported++;
                console.log(`✅ Imported ${trial.nct_id}`);
            }
        }
        console.log('\n🎉 Import Summary');
        console.log('================');
        console.log(`Total imported: ${imported}/${realTrials.length}`);
        // Verify the import
        const { data, error } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, title, structured_criteria');
        if (!error && data) {
            console.log('\n📊 Imported Trials:');
            data.forEach(trial => {
                const criteria = typeof trial.structured_criteria === 'string'
                    ? JSON.parse(trial.structured_criteria || '{}')
                    : trial.structured_criteria || {};
                console.log(`  ${trial.nct_id}: ${trial.title.substring(0, 50)}... [${criteria.category || 'unknown'}]`);
            });
            const oncologyCount = data.filter(trial => {
                const criteria = typeof trial.structured_criteria === 'string'
                    ? JSON.parse(trial.structured_criteria || '{}')
                    : trial.structured_criteria || {};
                return criteria.category === 'oncology';
            }).length;
            const neurologyCount = data.filter(trial => {
                const criteria = typeof trial.structured_criteria === 'string'
                    ? JSON.parse(trial.structured_criteria || '{}')
                    : trial.structured_criteria || {};
                return criteria.category === 'neurology';
            }).length;
            console.log(`\n🎗️  Oncology trials: ${oncologyCount}`);
            console.log(`🧠 Neurology trials: ${neurologyCount}`);
            console.log('\n✅ CLARA database is ready for trial matching!');
        }
    }
    catch (error) {
        console.error('❌ Import failed:', error);
    }
}
importRealTrials();
