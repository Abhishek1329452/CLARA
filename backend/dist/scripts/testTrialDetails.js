#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function testTrialDetails() {
    console.log('🔍 Testing CLARA Trial Details Functionality');
    console.log('==========================================');
    // Test 1: Get a sample trial from database
    console.log('\n📊 Test 1: Fetch sample trials from database');
    const { data: sampleTrials, error } = await supabaseAdmin
        .from('clinical_trials')
        .select('nct_id, title, detailed_description, eligibility_criteria, structured_criteria')
        .limit(5);
    if (error) {
        console.error('❌ Error fetching sample trials:', error);
        return;
    }
    console.log(`✅ Found ${sampleTrials?.length || 0} sample trials`);
    if (sampleTrials && sampleTrials.length > 0) {
        console.log('\n📋 Sample trials:');
        sampleTrials.forEach((trial, i) => {
            const hasDetailedDescription = trial.detailed_description && trial.detailed_description.length > 100;
            const hasEligibilityCriteria = trial.eligibility_criteria && trial.eligibility_criteria.length > 50;
            const hasStructuredCriteria = trial.structured_criteria && Object.keys(trial.structured_criteria).length > 0;
            console.log(`  ${i + 1}. ${trial.nct_id}: ${trial.title}`);
            console.log(`     📝 Detailed Description: ${hasDetailedDescription ? '✅ Complete' : '❌ Missing/Short'}`);
            console.log(`     📋 Eligibility Criteria: ${hasEligibilityCriteria ? '✅ Complete' : '❌ Missing/Short'}`);
            console.log(`     🏗️  Structured Criteria: ${hasStructuredCriteria ? '✅ Available' : '❌ Missing'}`);
        });
        // Test 2: Test API endpoint simulation for first trial
        const testNctId = sampleTrials[0].nct_id;
        console.log(`\n🌐 Test 2: Test trial details retrieval for ${testNctId}`);
        const { data: fullTrial, error: detailError } = await supabaseAdmin
            .from('clinical_trials')
            .select('*')
            .eq('nct_id', testNctId)
            .single();
        if (detailError) {
            console.error('❌ Error fetching trial details:', detailError);
            return;
        }
        if (fullTrial) {
            console.log('✅ Trial details retrieved successfully');
            console.log(`📊 Trial has:`);
            // Parse JSON fields to check completeness
            const conditions = Array.isArray(fullTrial.conditions) ? fullTrial.conditions :
                (typeof fullTrial.conditions === 'string' ? JSON.parse(fullTrial.conditions || '[]') : []);
            const locations = Array.isArray(fullTrial.locations) ? fullTrial.locations :
                (typeof fullTrial.locations === 'string' ? JSON.parse(fullTrial.locations || '[]') : []);
            const sponsors = Array.isArray(fullTrial.sponsors) ? fullTrial.sponsors :
                (typeof fullTrial.sponsors === 'string' ? JSON.parse(fullTrial.sponsors || '[]') : []);
            const interventions = Array.isArray(fullTrial.interventions) ? fullTrial.interventions :
                (typeof fullTrial.interventions === 'string' ? JSON.parse(fullTrial.interventions || '[]') : []);
            const primaryOutcomes = Array.isArray(fullTrial.primary_outcomes) ? fullTrial.primary_outcomes :
                (typeof fullTrial.primary_outcomes === 'string' ? JSON.parse(fullTrial.primary_outcomes || '[]') : []);
            const secondaryOutcomes = Array.isArray(fullTrial.secondary_outcomes) ? fullTrial.secondary_outcomes :
                (typeof fullTrial.secondary_outcomes === 'string' ? JSON.parse(fullTrial.secondary_outcomes || '[]') : []);
            const studyArms = Array.isArray(fullTrial.study_arms) ? fullTrial.study_arms :
                (typeof fullTrial.study_arms === 'string' ? JSON.parse(fullTrial.study_arms || '[]') : []);
            console.log(`   - Title: ${fullTrial.title ? '✅' : '❌'}`);
            console.log(`   - Official Title: ${fullTrial.official_title ? '✅' : '❌'}`);
            console.log(`   - Detailed Description: ${fullTrial.detailed_description && fullTrial.detailed_description.length > 100 ? '✅' : '❌'}`);
            console.log(`   - Eligibility Criteria: ${fullTrial.eligibility_criteria && fullTrial.eligibility_criteria.length > 50 ? '✅' : '❌'}`);
            console.log(`   - Conditions: ${conditions.length} items ${conditions.length > 0 ? '✅' : '❌'}`);
            console.log(`   - Locations: ${locations.length} items ${locations.length > 0 ? '✅' : '❌'}`);
            console.log(`   - Sponsors: ${sponsors.length} items ${sponsors.length > 0 ? '✅' : '❌'}`);
            console.log(`   - Interventions: ${interventions.length} items ${interventions.length > 0 ? '✅' : '❌'}`);
            console.log(`   - Primary Outcomes: ${primaryOutcomes.length} items ${primaryOutcomes.length > 0 ? '✅' : '❌'}`);
            console.log(`   - Secondary Outcomes: ${secondaryOutcomes.length} items ${secondaryOutcomes.length > 0 ? '✅' : '❌'}`);
            console.log(`   - Study Arms: ${studyArms.length} items ${studyArms.length > 0 ? '✅' : '❌'}`);
            console.log(`   - Status: ${fullTrial.status ? '✅' : '❌'}`);
            console.log(`   - Phase: ${fullTrial.phase ? '✅' : '❌'}`);
            console.log(`   - Enrollment: ${fullTrial.enrollment > 0 ? '✅' : '❌'}`);
            // Check if this trial has comprehensive data
            const hasComprehensiveData = fullTrial.detailed_description && fullTrial.detailed_description.length > 100 &&
                fullTrial.eligibility_criteria && fullTrial.eligibility_criteria.length > 50 &&
                conditions.length > 0 &&
                locations.length > 0 &&
                sponsors.length > 0 &&
                interventions.length > 0 &&
                primaryOutcomes.length > 0;
            console.log(`\n📊 Comprehensive Data Check: ${hasComprehensiveData ? '✅ COMPLETE' : '❌ INCOMPLETE'}`);
            console.log(`🌐 External URL: ${fullTrial.external_url || fullTrial.url || 'Not set'}`);
            if (hasComprehensiveData) {
                console.log('🎉 This trial has all the data needed for complete local display!');
                console.log('🚀 No external redirects required - everything is in the database!');
            }
            else {
                console.log('⚠️  This trial may need additional data for complete display');
            }
        }
        // Test 3: Check database completeness for all trial types
        console.log('\n📊 Test 3: Database completeness analysis');
        const { data: oncologyTrials } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, structured_criteria')
            .like('structured_criteria', '%"category":"oncology"%')
            .limit(10);
        const { data: neurologyTrials } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, structured_criteria')
            .like('structured_criteria', '%"category":"neurology"%')
            .limit(10);
        console.log(`🎗️  Sample Oncology Trials: ${oncologyTrials?.length || 0}`);
        console.log(`🧠 Sample Neurology Trials: ${neurologyTrials?.length || 0}`);
        if (oncologyTrials && oncologyTrials.length > 0) {
            console.log('   Oncology samples:', oncologyTrials.slice(0, 3).map(t => t.nct_id).join(', '));
        }
        if (neurologyTrials && neurologyTrials.length > 0) {
            console.log('   Neurology samples:', neurologyTrials.slice(0, 3).map(t => t.nct_id).join(', '));
        }
        console.log('\n✅ Trial details functionality test completed!');
        console.log('==========================================');
    }
}
testTrialDetails().catch(error => {
    console.error('❌ Test failed:', error);
});
