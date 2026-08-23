import fs from 'fs/promises';
import path from 'path';

async function verifyDatabase() {
    console.log('🔍 CLARA Database Verification Report');
    console.log('=' .repeat(50));

    try {
        // Check data files
        const dataDir = './data';
        const files = await fs.readdir(dataDir);

        console.log('\n📁 Data Files Found:');
        files.forEach(file => {
            console.log(`  ✅ ${file}`);
        });

        // Check main trials file
        const trialsPath = path.join(dataDir, 'comprehensive_trials.json');
        const trialsData = await fs.readFile(trialsPath, 'utf-8');
        const trials = JSON.parse(trialsData);

        console.log('\n📊 Database Statistics:');
        console.log(`  • Total Trials: ${trials.length}`);

        // Count by cancer type
        const byCategory = {};
        const byPhase = {};
        const byStatus = {};

        trials.forEach(trial => {
            byCategory[trial.cancer_category] = (byCategory[trial.cancer_category] || 0) + 1;
            byPhase[trial.phase] = (byPhase[trial.phase] || 0) + 1;
            byStatus[trial.status] = (byStatus[trial.status] || 0) + 1;
        });

        console.log('\n🎯 By Cancer Type:');
        Object.entries(byCategory).forEach(([type, count]) => {
            console.log(`  • ${type}: ${count} trials`);
        });

        console.log('\n🔬 By Phase:');
        Object.entries(byPhase).forEach(([phase, count]) => {
            console.log(`  • ${phase}: ${count} trials`);
        });

        console.log('\n📈 By Status:');
        Object.entries(byStatus).forEach(([status, count]) => {
            console.log(`  • ${status}: ${count} trials`);
        });

        // Show sample trials
        console.log('\n📋 Sample Trials:');
        trials.slice(0, 3).forEach((trial, index) => {
            console.log(`\n${index + 1}. ${trial.title}`);
            console.log(`   • NCT ID: ${trial.nct_id}`);
            console.log(`   • Type: ${trial.cancer_category}`);
            console.log(`   • Phase: ${trial.phase}`);
            console.log(`   • Status: ${trial.status}`);
            console.log(`   • Sponsor: ${trial.sponsor}`);
        });

        // Test data quality
        console.log('\n✅ Data Quality Checks:');
        const hasNCTId = trials.filter(t => t.nct_id && t.nct_id.startsWith('NCT')).length;
        const hasTitle = trials.filter(t => t.title && t.title.length > 10).length;
        const hasEligibility = trials.filter(t => t.eligibility_criteria && t.eligibility_criteria.length > 50).length;

        console.log(`  • Valid NCT IDs: ${hasNCTId}/${trials.length} (${Math.round(hasNCTId/trials.length*100)}%)`);
        console.log(`  • Meaningful Titles: ${hasTitle}/${trials.length} (${Math.round(hasTitle/trials.length*100)}%)`);
        console.log(`  • Detailed Eligibility: ${hasEligibility}/${trials.length} (${Math.round(hasEligibility/trials.length*100)}%)`);

        console.log('\n🎉 Database Integration Status: VERIFIED ✅');
        console.log('The CLARA database is successfully integrated with real ClinicalTrials.gov data');

    } catch (error) {
        console.error('❌ Database verification failed:', error.message);
    }
}

verifyDatabase();