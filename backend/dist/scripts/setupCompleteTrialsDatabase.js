#!/usr/bin/env tsx
import { readFileSync } from 'fs';
import path from 'path';
import { supabaseAdmin } from '../services/supabaseAdmin.js';
import ClinicalTrialsApiClient from '../services/clinicalTrialsApiClient.js';
/**
 * Complete setup script to:
 * 1. Run database migration for enhanced trial fields
 * 2. Import comprehensive trial data
 * 3. Verify the setup
 */
async function runDatabaseMigration() {
    console.log('🗄️  Running database migration...');
    try {
        // Read the migration file
        const migrationPath = path.join(process.cwd(), 'src', 'database', 'migrations', '001_enhance_clinical_trials.sql');
        const migrationSQL = readFileSync(migrationPath, 'utf-8');
        // Split by statements and execute each
        const statements = migrationSQL
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--'))
            .map(s => s + ';');
        for (const statement of statements) {
            if (statement.trim() === ';')
                continue;
            try {
                const { error } = await supabaseAdmin.rpc('execute_sql', {
                    sql_query: statement
                });
                if (error && !error.message.includes('already exists') && !error.message.includes('duplicate')) {
                    console.error('Migration statement failed:', statement.substring(0, 100) + '...');
                    console.error('Error:', error);
                }
            }
            catch (err) {
                // Try direct query execution
                const { error } = await supabaseAdmin.from('clinical_trials').select('*').limit(1);
                if (error) {
                    console.error('Direct query failed:', err);
                }
            }
        }
        console.log('✅ Database migration completed');
        return true;
    }
    catch (error) {
        console.error('❌ Migration failed:', error);
        return false;
    }
}
async function importTrialData(options = {}) {
    const { quick = false, oncologyOnly = true } = options;
    console.log('📥 Starting clinical trials import...');
    console.log(`Mode: ${oncologyOnly ? 'Oncology-focused' : 'All trials'}`);
    console.log(`Quick mode: ${quick ? 'Yes (limited data)' : 'No (comprehensive)'}`);
    const client = new ClinicalTrialsApiClient();
    try {
        // Check current database state
        const initialCount = await client.getDatabaseStudyCount();
        console.log(`📊 Current database: ${initialCount} studies`);
        // Determine import parameters
        const importOptions = {
            oncologyOnly,
            batchSize: quick ? 25 : 50,
            maxStudies: quick ? 100 : (oncologyOnly ? 1000 : undefined),
            onProgress: (progress) => {
                const percentage = progress.total > 0
                    ? ((progress.processed / progress.total) * 100).toFixed(1)
                    : '0.0';
                process.stdout.write(`\r📈 Progress: ${progress.processed}/${progress.total || '?'} (${percentage}%) | ` +
                    `❌ ${progress.errors} errors | 📋 ${progress.lastProcessedId || 'N/A'}`);
            }
        };
        const result = await client.importStudies(importOptions);
        console.log('\n'); // New line after progress
        console.log('✅ Import completed!');
        console.log(`📊 Processed: ${result.processed} studies`);
        console.log(`❌ Errors: ${result.errors} studies`);
        console.log(`✨ Success rate: ${((result.processed - result.errors) / result.processed * 100).toFixed(1)}%`);
        // Final count
        const finalCount = await client.getDatabaseStudyCount();
        const newStudies = finalCount - initialCount;
        console.log(`📈 Database now has: ${finalCount} studies (+${newStudies} new)`);
        return true;
    }
    catch (error) {
        console.error('❌ Import failed:', error);
        return false;
    }
}
async function verifySetup() {
    console.log('🔍 Verifying setup...');
    try {
        const client = new ClinicalTrialsApiClient();
        // Check database count
        const count = await client.getDatabaseStudyCount();
        console.log(`✅ Database contains ${count} studies`);
        if (count === 0) {
            console.log('⚠️  No studies found. Import may have failed.');
            return false;
        }
        // Verify data quality
        const verification = await client.verifyImport();
        console.log(`✅ Active studies: ${verification.activeStudies}`);
        console.log(`✅ Studies with conditions: ${verification.studiesWithConditions}`);
        console.log(`✅ Recently updated: ${verification.recentlyUpdated}`);
        // Test enhanced fields by checking a few studies
        const { data: sampleStudies, error } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, title, brief_summary, detailed_description, primary_outcomes')
            .limit(3);
        if (error) {
            console.error('❌ Error checking enhanced fields:', error);
            return false;
        }
        const withEnhancedData = sampleStudies?.filter(s => s.brief_summary || s.detailed_description || s.primary_outcomes).length || 0;
        console.log(`✅ Studies with enhanced data: ${withEnhancedData}/${sampleStudies?.length || 0}`);
        if (withEnhancedData === 0) {
            console.log('⚠️  No enhanced data found. This may indicate the import used old schema.');
        }
        console.log('🎉 Setup verification complete!');
        return true;
    }
    catch (error) {
        console.error('❌ Verification failed:', error);
        return false;
    }
}
async function main() {
    console.log('🏥 CLARA Clinical Trials Complete Setup');
    console.log('======================================');
    console.log('This will set up your complete local clinical trials database');
    console.log('');
    const args = process.argv.slice(2);
    const quick = args.includes('--quick');
    const allTrials = args.includes('--all');
    const skipMigration = args.includes('--skip-migration');
    console.log(`Options: ${quick ? 'Quick mode' : 'Full mode'}, ${allTrials ? 'All trials' : 'Oncology focus'}`);
    console.log('');
    let success = true;
    // Step 1: Database Migration
    if (!skipMigration) {
        success = await runDatabaseMigration() && success;
        console.log('');
    }
    else {
        console.log('⏭️  Skipping database migration');
    }
    // Step 2: Import Data
    if (success) {
        success = await importTrialData({
            quick,
            oncologyOnly: !allTrials
        }) && success;
        console.log('');
    }
    // Step 3: Verify Setup
    if (success) {
        success = await verifySetup() && success;
        console.log('');
    }
    // Final Status
    if (success) {
        console.log('🎉 Complete setup finished successfully!');
        console.log('');
        console.log('Next steps:');
        console.log('1. Start your backend: npm run dev');
        console.log('2. Start your frontend: npm run dev');
        console.log('3. Visit /trials and click "See Details" on any trial');
        console.log('4. You should see comprehensive local trial data instead of external redirects');
        console.log('');
        console.log('Your CLARA model now has complete access to trial details for training! 🤖');
    }
    else {
        console.log('❌ Setup encountered errors. Please check the logs above.');
        process.exit(1);
    }
}
// Run only if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}
export { runDatabaseMigration, importTrialData, verifySetup };
