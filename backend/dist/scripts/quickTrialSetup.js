#!/usr/bin/env tsx
/**
 * Quick setup script to populate clinical trials data for immediate testing
 * This works with your existing database schema and imports trial data
 */
import ClinicalTrialsApiClient from '../services/clinicalTrialsApiClient.js';
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function quickImportTrials() {
    console.log('🚀 Quick Clinical Trials Setup');
    console.log('============================');
    console.log('This will quickly populate your database with trial data for testing');
    console.log('');
    try {
        // Check current database state
        const { count: currentCount } = await supabaseAdmin
            .from('clinical_trials')
            .select('*', { count: 'exact', head: true });
        console.log(`📊 Current database: ${currentCount || 0} trials`);
        if (currentCount && currentCount > 50) {
            console.log('✅ Database already has trial data. Skipping import.');
            console.log('💡 To force re-import, run: npm run import-trials-oncology-quick');
            return;
        }
        console.log('📥 Starting quick import of oncology trials...');
        console.log('');
        const client = new ClinicalTrialsApiClient();
        // Import a focused set of oncology trials
        const progress = await client.importStudies({
            oncologyOnly: true,
            batchSize: 25,
            maxStudies: 50, // Quick import - 50 trials
            onProgress: (progress) => {
                const percentage = progress.total > 0
                    ? ((progress.processed / progress.total) * 100).toFixed(1)
                    : '0.0';
                process.stdout.write(`\r📈 Progress: ${progress.processed}/${progress.total || '?'} (${percentage}%) | ` +
                    `❌ ${progress.errors} errors | 📋 ${progress.lastProcessedId || 'N/A'}`);
            }
        });
        console.log('\n'); // New line after progress
        console.log('✅ Quick import completed!');
        console.log(`📊 Processed: ${progress.processed} trials`);
        console.log(`❌ Errors: ${progress.errors} trials`);
        // Verify the import
        const { count: finalCount } = await supabaseAdmin
            .from('clinical_trials')
            .select('*', { count: 'exact', head: true });
        console.log(`📈 Database now has: ${finalCount || 0} trials`);
        if (finalCount && finalCount > 0) {
            // Test a sample trial
            const { data: sampleTrials, error } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id, title, conditions, locations')
                .limit(3);
            if (!error && sampleTrials && sampleTrials.length > 0) {
                console.log('');
                console.log('🔍 Sample trials in your database:');
                sampleTrials.forEach((trial, index) => {
                    console.log(`  ${index + 1}. ${trial.nct_id}: ${trial.title}`);
                });
                console.log('');
                console.log('🎉 Setup complete! You can now:');
                console.log('   1. Start your backend: npm run dev');
                console.log('   2. Start your frontend: npm run dev');
                console.log('   3. Go to /trials and click "See Details" on any trial');
                console.log('   4. You should see local trial details instead of redirects!');
            }
        }
        else {
            console.log('⚠️  Import completed but no trials found in database.');
            console.log('   This might indicate an issue with the API or database connection.');
        }
    }
    catch (error) {
        console.error('❌ Quick setup failed:', error);
        console.log('');
        console.log('🔧 Troubleshooting:');
        console.log('   1. Check your internet connection');
        console.log('   2. Verify Supabase environment variables in .env');
        console.log('   3. Try running: npm run trials-status');
        process.exit(1);
    }
}
async function testTrialDetails() {
    console.log('🧪 Testing trial details functionality...');
    try {
        // Get a sample trial from the database
        const { data: trials, error } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, title')
            .limit(1);
        if (error || !trials || trials.length === 0) {
            console.log('⚠️  No trials found for testing. Run import first.');
            return;
        }
        const testTrial = trials[0];
        console.log(`Testing with trial: ${testTrial.nct_id} - ${testTrial.title}`);
        // Test the API endpoint directly
        const { getTrialByNctId } = await import('../services/supabaseAdmin.js');
        const trialDetails = await getTrialByNctId(testTrial.nct_id);
        if (trialDetails) {
            console.log('✅ Trial details retrieval working');
            console.log(`   - Title: ${trialDetails.title}`);
            console.log(`   - Status: ${trialDetails.status}`);
            console.log(`   - Conditions: ${Array.isArray(trialDetails.conditions) ? trialDetails.conditions.length : 'N/A'} items`);
        }
        else {
            console.log('❌ Trial details retrieval failed');
        }
    }
    catch (error) {
        console.error('❌ Testing failed:', error);
    }
}
async function main() {
    const args = process.argv.slice(2);
    if (args.includes('--test')) {
        await testTrialDetails();
    }
    else {
        await quickImportTrials();
        console.log('');
        await testTrialDetails();
    }
}
// Run only if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}
export { quickImportTrials, testTrialDetails };
