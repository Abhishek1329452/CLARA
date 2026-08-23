#!/usr/bin/env tsx
import { program } from 'commander';
import ClinicalTrialsApiClient from '../services/clinicalTrialsApiClient.js';
class OncologyTrialsImporter {
    client;
    stats;
    constructor() {
        this.client = new ClinicalTrialsApiClient();
        this.stats = {
            startTime: new Date(),
            totalProcessed: 0,
            totalErrors: 0,
            successRate: 0,
            durationMinutes: 0
        };
    }
    async run(options = {}) {
        const { limit, batchSize = 50, verify = true } = options;
        console.log('🏥 CLARA Clinical Trials Importer - Oncology Focus');
        console.log('================================================');
        console.log(`Start time: ${this.stats.startTime.toISOString()}`);
        console.log(`Batch size: ${batchSize}`);
        if (limit)
            console.log(`Limit: ${limit} studies`);
        console.log('');
        try {
            // Check initial database state
            const initialCount = await this.client.getDatabaseStudyCount();
            console.log(`📊 Initial database count: ${initialCount} studies`);
            console.log('');
            // Start import with progress tracking
            console.log('🚀 Starting oncology-focused import...');
            console.log('This will import cancer, oncology, and related studies');
            console.log('');
            const progress = await this.client.importStudies({
                oncologyOnly: true,
                batchSize,
                maxStudies: limit,
                onProgress: (progress) => {
                    const percentage = progress.total > 0
                        ? ((progress.processed / progress.total) * 100).toFixed(1)
                        : '0.0';
                    process.stdout.write(`\r📈 Progress: ${progress.processed}/${progress.total || '?'} (${percentage}%) | Errors: ${progress.errors} | Last: ${progress.lastProcessedId || 'N/A'}`);
                }
            });
            console.log('\n'); // New line after progress
            // Update stats
            this.stats.endTime = new Date();
            this.stats.totalProcessed = progress.processed;
            this.stats.totalErrors = progress.errors;
            this.stats.successRate = progress.processed > 0
                ? ((progress.processed - progress.errors) / progress.processed) * 100
                : 0;
            this.stats.durationMinutes = (this.stats.endTime.getTime() - this.stats.startTime.getTime()) / (1000 * 60);
            // Show final stats
            console.log('✅ Import completed!');
            console.log('==================');
            console.log(`📊 Total processed: ${this.stats.totalProcessed}`);
            console.log(`❌ Total errors: ${this.stats.totalErrors}`);
            console.log(`✨ Success rate: ${this.stats.successRate.toFixed(1)}%`);
            console.log(`⏱️  Duration: ${this.stats.durationMinutes.toFixed(1)} minutes`);
            console.log(`📅 Completed at: ${this.stats.endTime.toISOString()}`);
            // Verify import if requested
            if (verify && this.stats.totalProcessed > 0) {
                console.log('');
                console.log('🔍 Verifying import...');
                await this.verifyImport();
            }
            // Final database count
            const finalCount = await this.client.getDatabaseStudyCount();
            const newStudies = finalCount - initialCount;
            console.log('');
            console.log(`📈 Final database count: ${finalCount} studies (+${newStudies} new)`);
            console.log('');
            console.log('🎉 Oncology import completed successfully!');
            console.log('Your Supabase database now contains cancer-focused clinical trials');
            console.log('that can be used for patient matching without external redirects.');
        }
        catch (error) {
            console.error('');
            console.error('❌ Import failed:');
            console.error(error instanceof Error ? error.message : String(error));
            process.exit(1);
        }
    }
    async verifyImport() {
        try {
            const verification = await this.client.verifyImport();
            console.log('📋 Verification Results:');
            console.log(`   Total studies: ${verification.totalStudies}`);
            console.log(`   Active studies: ${verification.activeStudies}`);
            console.log(`   Studies with conditions: ${verification.studiesWithConditions}`);
            console.log(`   Recently updated: ${verification.recentlyUpdated}`);
            console.log('');
            console.log('📈 Phase Distribution:');
            Object.entries(verification.studiesByPhase)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10) // Show top 10 phases
                .forEach(([phase, count]) => {
                console.log(`   ${phase}: ${count}`);
            });
            // Data quality checks
            const qualityScore = this.calculateQualityScore(verification);
            console.log('');
            console.log(`🏆 Data Quality Score: ${qualityScore.toFixed(1)}%`);
            if (qualityScore >= 90) {
                console.log('   Excellent! Your data import is high quality.');
            }
            else if (qualityScore >= 75) {
                console.log('   Good data quality. Consider reviewing any import errors.');
            }
            else {
                console.log('   ⚠️  Data quality could be improved. Check for import issues.');
            }
        }
        catch (error) {
            console.error('Verification failed:', error);
        }
    }
    calculateQualityScore(verification) {
        if (verification.totalStudies === 0)
            return 0;
        // Quality metrics (weighted)
        const activeRatio = verification.activeStudies / verification.totalStudies; // 40%
        const conditionsRatio = verification.studiesWithConditions / verification.totalStudies; // 30%
        const recentRatio = verification.recentlyUpdated / verification.totalStudies; // 20%
        const errorRatio = 1 - (this.stats.totalErrors / Math.max(this.stats.totalProcessed, 1)); // 10%
        const score = ((activeRatio * 40) +
            (conditionsRatio * 30) +
            (recentRatio * 20) +
            (errorRatio * 10));
        return Math.min(100, Math.max(0, score));
    }
}
// CLI Program Definition
program
    .name('import-oncology-trials')
    .description('Import oncology-focused clinical trials from ClinicalTrials.gov into Supabase')
    .version('1.0.0');
program
    .option('-l, --limit <number>', 'Maximum number of studies to import', (value) => parseInt(value))
    .option('-b, --batch-size <number>', 'Batch size for API requests', (value) => parseInt(value), 50)
    .option('--no-verify', 'Skip verification after import')
    .action(async (options) => {
    const importer = new OncologyTrialsImporter();
    await importer.run({
        limit: options.limit,
        batchSize: options.batchSize,
        verify: options.verify
    });
});
// Quick import command for common use cases
program
    .command('quick')
    .description('Quick import of 500 oncology studies for testing')
    .action(async () => {
    console.log('🚀 Quick oncology import - 500 studies');
    const importer = new OncologyTrialsImporter();
    await importer.run({
        limit: 500,
        batchSize: 25,
        verify: true
    });
});
// Large import command
program
    .command('full')
    .description('Full import of all oncology studies (may take hours)')
    .option('-b, --batch-size <number>', 'Batch size for API requests', (value) => parseInt(value), 50)
    .action(async (options) => {
    console.log('🏥 Full oncology import - all studies');
    console.log('⚠️  This may take several hours and process thousands of studies');
    const importer = new OncologyTrialsImporter();
    await importer.run({
        batchSize: options.batchSize,
        verify: true
    });
});
// Status command
program
    .command('status')
    .description('Check current database status and statistics')
    .action(async () => {
    console.log('📊 Clinical Trials Database Status');
    console.log('=================================');
    try {
        const client = new ClinicalTrialsApiClient();
        const count = await client.getDatabaseStudyCount();
        console.log(`Total studies in database: ${count}`);
        if (count > 0) {
            const verification = await client.verifyImport();
            console.log(`Active studies: ${verification.activeStudies}`);
            console.log(`Studies with conditions: ${verification.studiesWithConditions}`);
            console.log(`Recently updated: ${verification.recentlyUpdated}`);
            console.log('');
            console.log('Top phases:');
            Object.entries(verification.studiesByPhase)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .forEach(([phase, count]) => {
                console.log(`  ${phase}: ${count}`);
            });
        }
        else {
            console.log('No studies found. Run an import first.');
        }
    }
    catch (error) {
        console.error('Error checking status:', error);
    }
});
// Only run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    program.parse();
}
export { OncologyTrialsImporter };
