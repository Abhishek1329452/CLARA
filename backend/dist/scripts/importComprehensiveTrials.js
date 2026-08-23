#!/usr/bin/env tsx
import ClinicalTrialsApiClient from '../services/clinicalTrialsApiClient.js';
async function importComprehensiveTrials() {
    console.log('🌍 Starting Comprehensive Clinical Trials Import');
    console.log('===============================================');
    const client = new ClinicalTrialsApiClient();
    try {
        // Check initial database state
        const initialCount = await client.getDatabaseStudyCount();
        console.log(`📊 Initial database count: ${initialCount} studies`);
        // Import trials in phases to get comprehensive coverage
        const phases = [
            {
                name: 'Active Cancer Trials',
                options: {
                    oncologyOnly: true,
                    batchSize: 100,
                    maxStudies: 2000
                }
            },
            {
                name: 'General Active Trials',
                options: {
                    oncologyOnly: false,
                    batchSize: 100,
                    maxStudies: 3000
                }
            }
        ];
        let totalProcessed = 0;
        let totalErrors = 0;
        for (const phase of phases) {
            console.log(`\n🚀 Starting ${phase.name}...`);
            const progress = await client.importStudies({
                ...phase.options,
                onProgress: (progress) => {
                    const percentage = progress.total > 0
                        ? ((progress.processed / progress.total) * 100).toFixed(1)
                        : '0.0';
                    process.stdout.write(`\r📈 ${progress.processed}/${progress.total || '?'} (${percentage}%) | ` +
                        `❌ ${progress.errors} | 📋 ${progress.lastProcessedId || 'N/A'}`);
                }
            });
            totalProcessed += progress.processed;
            totalErrors += progress.errors;
            console.log(`\n✅ ${phase.name} completed: ${progress.processed} studies processed, ${progress.errors} errors`);
        }
        // Final stats
        const finalCount = await client.getDatabaseStudyCount();
        const newStudies = finalCount - initialCount;
        console.log('\n🎉 Import completed successfully!');
        console.log('================================');
        console.log(`📊 Total processed: ${totalProcessed}`);
        console.log(`❌ Total errors: ${totalErrors}`);
        console.log(`📈 Final database count: ${finalCount} studies (+${newStudies} new)`);
        // Verify import
        console.log('\n🔍 Verifying import...');
        const verification = await client.verifyImport();
        console.log('📋 Verification Results:');
        console.log(`   Total studies: ${verification.totalStudies.toLocaleString()}`);
        console.log(`   Active studies: ${verification.activeStudies.toLocaleString()}`);
        console.log(`   Studies with conditions: ${verification.studiesWithConditions.toLocaleString()}`);
        console.log('\n📈 Top Study Phases:');
        Object.entries(verification.studiesByPhase)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .forEach(([phase, count]) => {
            console.log(`   ${phase}: ${count.toLocaleString()}`);
        });
        console.log('\n🎉 Your database now contains comprehensive clinical trials data!');
    }
    catch (error) {
        console.error('❌ Import failed:', error);
        process.exit(1);
    }
}
// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    importComprehensiveTrials();
}
export { importComprehensiveTrials };
