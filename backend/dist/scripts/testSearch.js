#!/usr/bin/env tsx
import ClinicalTrialsService from '../services/clinicalTrialsService.js';
async function testSearch() {
    console.log('🔍 Testing CLARA Search Functionality');
    console.log('====================================');
    // Test 1: Basic search with no filters (should show all trials)
    console.log('\n📊 Test 1: Show all trials (no search term)');
    const allTrials = await ClinicalTrialsService.searchTrials({
        query: '',
        filters: {},
        limit: 50,
        offset: 0
    });
    console.log(`✅ Total trials found: ${allTrials.total_count}`);
    console.log(`📋 Trials returned: ${allTrials.trials.length}`);
    console.log(`🎯 Source: ${allTrials.source}`);
    // Show sample trials
    console.log('\n📝 Sample trials:');
    allTrials.trials.slice(0, 5).forEach((trial, i) => {
        console.log(`  ${i + 1}. ${trial.nct_id}: ${trial.title}`);
    });
    // Test 2: Search for oncology trials
    console.log('\n🎗️  Test 2: Search for cancer/oncology trials');
    const cancerTrials = await ClinicalTrialsService.searchTrials({
        query: 'cancer',
        filters: {},
        limit: 20,
        offset: 0
    });
    console.log(`✅ Cancer trials found: ${cancerTrials.total_count}`);
    console.log(`📋 Cancer trials returned: ${cancerTrials.trials.length}`);
    // Test 3: Search for neurology trials
    console.log('\n🧠 Test 3: Search for neurology trials');
    const neuroTrials = await ClinicalTrialsService.searchTrials({
        query: 'alzheimer',
        filters: {},
        limit: 20,
        offset: 0
    });
    console.log(`✅ Alzheimer trials found: ${neuroTrials.total_count}`);
    console.log(`📋 Alzheimer trials returned: ${neuroTrials.trials.length}`);
    // Test 4: Test specific status filter
    console.log('\n📍 Test 4: Filter by recruiting status');
    const recruitingTrials = await ClinicalTrialsService.searchTrials({
        query: '',
        filters: { status: 'RECRUITING' },
        limit: 30,
        offset: 0
    });
    console.log(`✅ Recruiting trials found: ${recruitingTrials.total_count}`);
    console.log(`📋 Recruiting trials returned: ${recruitingTrials.trials.length}`);
    // Test 5: Category-specific search
    console.log('\n🔬 Test 5: Search by condition filter');
    const conditionTrials = await ClinicalTrialsService.searchTrials({
        query: '',
        filters: { condition: 'cancer' },
        limit: 25,
        offset: 0
    });
    console.log(`✅ Condition-filtered trials found: ${conditionTrials.total_count}`);
    console.log(`📋 Condition-filtered trials returned: ${conditionTrials.trials.length}`);
    console.log('\n🎉 Search functionality tests completed!');
    console.log('=======================================');
}
testSearch().catch(error => {
    console.error('❌ Test failed:', error);
});
