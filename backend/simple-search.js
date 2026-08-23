import fs from 'fs/promises';

async function searchTrials(query) {
    try {
        console.log(`🔍 Searching for: "${query}"`);

        const data = await fs.readFile('data/clinical_trials.json', 'utf-8');
        const trials = JSON.parse(data);

        const searchTerm = query.toLowerCase();

        const results = trials.filter(trial =>
            trial.title.toLowerCase().includes(searchTerm) ||
            trial.conditions.some(condition => condition.toLowerCase().includes(searchTerm)) ||
            trial.eligibility_criteria.toLowerCase().includes(searchTerm) ||
            trial.nct_id.toLowerCase().includes(searchTerm)
        );

        console.log(`\n📊 Found ${results.length} matching trials:`);
        console.log('=' .repeat(60));

        results.forEach((trial, index) => {
            console.log(`\n${index + 1}. ${trial.title}`);
            console.log(`   NCT ID: ${trial.nct_id}`);
            console.log(`   Status: ${trial.status}`);
            console.log(`   Phase: ${trial.phase}`);
            console.log(`   Conditions: ${trial.conditions.join(', ')}`);

            // Show key eligibility criteria
            const criteria = trial.eligibility_criteria.substring(0, 200);
            console.log(`   Eligibility: ${criteria}...`);
        });

        if (results.length === 0) {
            console.log('\n💡 Try searching for:');
            console.log('  - "glioblastoma"');
            console.log('  - "phase"');
            console.log('  - "age"');
            console.log('  - "ECOG"');
        }

        return results;

    } catch (error) {
        console.error('❌ Search failed:', error.message);
        return [];
    }
}

// Get search term from command line
const searchQuery = process.argv[2];

if (!searchQuery) {
    console.log('Usage: node simple-search.js "search term"');
    console.log('Example: node simple-search.js "glioblastoma"');
} else {
    searchTrials(searchQuery);
}