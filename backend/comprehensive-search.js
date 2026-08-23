import fs from 'fs/promises';

async function searchComprehensiveTrials(query, category = null, phase = null) {
    try {
        console.log(`🔍 Searching comprehensive dataset for: "${query}"`);
        if (category) console.log(`   📊 Cancer type filter: ${category}`);
        if (phase) console.log(`   🔬 Phase filter: ${phase}`);

        const data = await fs.readFile('data/comprehensive_trials.json', 'utf-8');
        const trials = JSON.parse(data);

        let results = trials;

        // Apply filters
        if (category) {
            results = results.filter(trial =>
                trial.cancer_category.toLowerCase().includes(category.toLowerCase())
            );
        }

        if (phase) {
            results = results.filter(trial =>
                trial.phase.toLowerCase().includes(phase.toLowerCase())
            );
        }

        // Apply text search
        if (query) {
            const searchTerm = query.toLowerCase();
            results = results.filter(trial =>
                trial.title.toLowerCase().includes(searchTerm) ||
                trial.conditions.some(condition => condition.toLowerCase().includes(searchTerm)) ||
                trial.eligibility_criteria.toLowerCase().includes(searchTerm) ||
                trial.nct_id.toLowerCase().includes(searchTerm) ||
                trial.sponsor.toLowerCase().includes(searchTerm)
            );
        }

        console.log(`\n📊 Found ${results.length} matching trials:`);
        console.log('=' .repeat(80));

        results.slice(0, 10).forEach((trial, index) => {
            console.log(`\n${index + 1}. ${trial.title}`);
            console.log(`   🆔 NCT ID: ${trial.nct_id}`);
            console.log(`   📊 Category: ${trial.cancer_category}`);
            console.log(`   🔬 Phase: ${trial.phase}`);
            console.log(`   📈 Status: ${trial.status}`);
            console.log(`   👥 Enrollment: ${trial.enrollment}`);
            console.log(`   🏢 Sponsor: ${trial.sponsor}`);

            // Show key conditions
            console.log(`   🎯 Conditions: ${trial.conditions.slice(0, 3).join(', ')}`);

            // Show sample eligibility criteria
            const criteria = trial.eligibility_criteria.substring(0, 150);
            console.log(`   📋 Eligibility: ${criteria}...`);
        });

        if (results.length > 10) {
            console.log(`\n... and ${results.length - 10} more trials`);
        }

        if (results.length === 0) {
            console.log('\n💡 Try searching for:');
            console.log('  Cancer types: glioblastoma, breast cancer, lung cancer, melanoma, prostate cancer');
            console.log('  Phases: PHASE1, PHASE2, PHASE3');
            console.log('  Terms: "age", "ECOG", "biomarker", "metastatic"');
        }

        return results;

    } catch (error) {
        console.error('❌ Search failed:', error.message);
        return [];
    }
}

async function showStats() {
    try {
        const data = await fs.readFile('data/comprehensive_trials.json', 'utf-8');
        const trials = JSON.parse(data);

        console.log('\n📊 CLARA Clinical Trials Database Statistics');
        console.log('=' .repeat(50));
        console.log(`Total trials: ${trials.length}`);

        // Group by cancer type
        const byCategory = {};
        const byPhase = {};
        const byStatus = {};

        trials.forEach(trial => {
            byCategory[trial.cancer_category] = (byCategory[trial.cancer_category] || 0) + 1;
            byPhase[trial.phase] = (byPhase[trial.phase] || 0) + 1;
            byStatus[trial.status] = (byStatus[trial.status] || 0) + 1;
        });

        console.log('\n🎯 By Cancer Type:');
        Object.entries(byCategory).sort((a, b) => b[1] - a[1]).forEach(([type, count]) => {
            console.log(`  ${type}: ${count} trials`);
        });

        console.log('\n🔬 By Phase:');
        Object.entries(byPhase).sort((a, b) => b[1] - a[1]).forEach(([phase, count]) => {
            console.log(`  ${phase}: ${count} trials`);
        });

        console.log('\n📈 By Status:');
        Object.entries(byStatus).forEach(([status, count]) => {
            console.log(`  ${status}: ${count} trials`);
        });

    } catch (error) {
        console.error('❌ Stats failed:', error.message);
    }
}

// Command line interface
const command = process.argv[2];

if (command === 'stats') {
    showStats();
} else if (command) {
    const category = process.argv[3];
    const phase = process.argv[4];
    searchComprehensiveTrials(command, category, phase);
} else {
    console.log(`
🔍 CLARA Clinical Trials Search

Usage:
  node comprehensive-search.js "search term" [cancer_type] [phase]
  node comprehensive-search.js stats

Examples:
  node comprehensive-search.js "immunotherapy"
  node comprehensive-search.js "pembrolizumab" "lung cancer"
  node comprehensive-search.js "phase 2" "" "PHASE2"
  node comprehensive-search.js stats
    `);
}