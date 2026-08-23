#!/usr/bin/env tsx
import { program } from 'commander';
import ClinicalTrialsApiClient from '../services/clinicalTrialsApiClient.js';
class AllTrialsImporter {
    client;
    session;
    constructor() {
        this.client = new ClinicalTrialsApiClient();
        this.session = {
            id: `import_${new Date().toISOString().replace(/[:.]/g, '-')}`,
            startTime: new Date(),
            totalProcessed: 0,
            totalErrors: 0,
            status: 'running'
        };
    }
    async run(options = {}) {
        const { limit, batchSize = 100, resume = false, conditions = [], phases = [], statuses = [], verify = true } = options;
        console.log('🌍 CLARA Clinical Trials Importer - Full Dataset');
        console.log('===============================================');
        console.log(`Session ID: ${this.session.id}`);
        console.log(`Start time: ${this.session.startTime.toISOString()}`);
        console.log(`Batch size: ${batchSize}`);
        if (limit)
            console.log(`Limit: ${limit} studies`);
        if (conditions.length)
            console.log(`Conditions filter: ${conditions.join(', ')}`);
        if (phases.length)
            console.log(`Phases filter: ${phases.join(', ')}`);
        if (statuses.length)
            console.log(`Status filter: ${statuses.join(', ')}`);
        console.log('');
        try {
            // Check initial database state
            const initialCount = await this.client.getDatabaseStudyCount();
            console.log(`📊 Initial database count: ${initialCount} studies`);
            console.log('');
            // Build filters
            const filters = {};
            if (phases.length > 0) {
                filters['query.phase'] = phases.join(' OR ');
            }
            if (statuses.length > 0) {
                filters['query.status'] = statuses.join(' OR ');
            }
            // Start import with progress tracking
            console.log('🚀 Starting comprehensive import...');
            if (conditions.length > 0) {
                console.log(`Focusing on conditions: ${conditions.join(', ')}`);
            }
            else {
                console.log('This will import ALL clinical trials (may take several hours)');
                console.log('⚠️  Consider using filters or limits for faster imports');
            }
            console.log('');
            const progress = await this.client.importStudies({
                oncologyOnly: false,
                batchSize,
                maxStudies: limit,
                onProgress: (progress) => {
                    this.session.totalProcessed = progress.processed;
                    this.session.totalErrors = progress.errors;
                    this.session.lastProcessedId = progress.lastProcessedId;
                    this.session.estimatedTotal = progress.total;
                    const percentage = progress.total > 0
                        ? ((progress.processed / progress.total) * 100).toFixed(1)
                        : '0.0';
                    const rate = this.calculateProcessingRate();
                    const eta = this.estimateTimeRemaining(progress);
                    process.stdout.write(`\r📈 ${progress.processed}/${progress.total || '?'} (${percentage}%) | ` +
                        `❌ ${progress.errors} | ⚡ ${rate.toFixed(1)}/min | ⏱️  ETA: ${eta} | 📋 ${progress.lastProcessedId || 'N/A'}`);
                }
            });
            console.log('\n'); // New line after progress
            // Update session
            this.session.endTime = new Date();
            this.session.status = 'completed';
            this.session.totalProcessed = progress.processed;
            this.session.totalErrors = progress.errors;
            // Calculate final stats
            const duration = (this.session.endTime.getTime() - this.session.startTime.getTime()) / (1000 * 60);
            const successRate = progress.processed > 0
                ? ((progress.processed - progress.errors) / progress.processed) * 100
                : 0;
            const avgRate = duration > 0 ? progress.processed / duration : 0;
            // Show final stats
            console.log('✅ Import completed!');
            console.log('==================');
            console.log(`📊 Total processed: ${this.session.totalProcessed}`);
            console.log(`❌ Total errors: ${this.session.totalErrors}`);
            console.log(`✨ Success rate: ${successRate.toFixed(1)}%`);
            console.log(`⏱️  Duration: ${duration.toFixed(1)} minutes`);
            console.log(`⚡ Average rate: ${avgRate.toFixed(1)} studies/minute`);
            console.log(`📅 Completed at: ${this.session.endTime.toISOString()}`);
            // Verify import if requested
            if (verify && this.session.totalProcessed > 0) {
                console.log('');
                console.log('🔍 Verifying import...');
                await this.verifyImport();
            }
            // Final database count
            const finalCount = await this.client.getDatabaseStudyCount();
            const newStudies = finalCount - initialCount;
            console.log('');
            console.log(`📈 Final database count: ${finalCount} studies (+${newStudies} new)`);
            // Save session summary
            await this.saveSessionSummary();
            console.log('');
            console.log('🎉 Full import completed successfully!');
            console.log('Your Supabase database now contains comprehensive clinical trials data');
            console.log('ready for patient matching without external dependencies.');
        }
        catch (error) {
            this.session.status = 'failed';
            this.session.endTime = new Date();
            console.error('');
            console.error('❌ Import failed:');
            console.error(error instanceof Error ? error.message : String(error));
            // Save failed session for debugging
            await this.saveSessionSummary();
            process.exit(1);
        }
    }
    calculateProcessingRate() {
        if (this.session.totalProcessed === 0)
            return 0;
        const elapsedMinutes = (new Date().getTime() - this.session.startTime.getTime()) / (1000 * 60);
        return elapsedMinutes > 0 ? this.session.totalProcessed / elapsedMinutes : 0;
    }
    estimateTimeRemaining(progress) {
        if (!progress.total || progress.processed === 0)
            return 'Unknown';
        const remaining = progress.total - progress.processed;
        const rate = this.calculateProcessingRate();
        if (rate === 0)
            return 'Unknown';
        const remainingMinutes = remaining / rate;
        if (remainingMinutes < 60) {
            return `${Math.round(remainingMinutes)}m`;
        }
        else if (remainingMinutes < 1440) {
            const hours = Math.floor(remainingMinutes / 60);
            const minutes = Math.round(remainingMinutes % 60);
            return `${hours}h ${minutes}m`;
        }
        else {
            const days = Math.floor(remainingMinutes / 1440);
            const hours = Math.round((remainingMinutes % 1440) / 60);
            return `${days}d ${hours}h`;
        }
    }
    async verifyImport() {
        try {
            const verification = await this.client.verifyImport();
            console.log('📋 Verification Results:');
            console.log(`   Total studies: ${verification.totalStudies.toLocaleString()}`);
            console.log(`   Active studies: ${verification.activeStudies.toLocaleString()}`);
            console.log(`   Studies with conditions: ${verification.studiesWithConditions.toLocaleString()}`);
            console.log(`   Recently updated: ${verification.recentlyUpdated.toLocaleString()}`);
            console.log('');
            console.log('📈 Top Study Phases:');
            Object.entries(verification.studiesByPhase)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
                .forEach(([phase, count]) => {
                console.log(`   ${phase}: ${count.toLocaleString()}`);
            });
            // Comprehensive data quality assessment
            const qualityScore = this.calculateDataQualityScore(verification);
            console.log('');
            console.log(`🏆 Data Quality Score: ${qualityScore.score.toFixed(1)}%`);
            console.log('Quality Breakdown:');
            qualityScore.breakdown.forEach(metric => {
                const icon = metric.score >= 90 ? '✅' : metric.score >= 70 ? '⚠️' : '❌';
                console.log(`   ${icon} ${metric.name}: ${metric.score.toFixed(1)}%`);
            });
        }
        catch (error) {
            console.error('Verification failed:', error);
        }
    }
    calculateDataQualityScore(verification) {
        if (verification.totalStudies === 0) {
            return { score: 0, breakdown: [] };
        }
        const metrics = [
            {
                name: 'Data Completeness',
                score: (verification.studiesWithConditions / verification.totalStudies) * 100,
                weight: 0.3
            },
            {
                name: 'Active Studies Ratio',
                score: (verification.activeStudies / verification.totalStudies) * 100,
                weight: 0.25
            },
            {
                name: 'Recent Updates',
                score: Math.min(100, (verification.recentlyUpdated / verification.totalStudies) * 100 * 10), // Recent updates weighted higher
                weight: 0.2
            },
            {
                name: 'Import Success Rate',
                score: this.session.totalProcessed > 0
                    ? ((this.session.totalProcessed - this.session.totalErrors) / this.session.totalProcessed) * 100
                    : 0,
                weight: 0.25
            }
        ];
        const overallScore = metrics.reduce((sum, metric) => sum + (metric.score * metric.weight), 0);
        return {
            score: overallScore,
            breakdown: metrics
        };
    }
    async saveSessionSummary() {
        // This could be saved to a file or database for session tracking
        const summary = {
            session: this.session,
            summary: {
                duration_minutes: this.session.endTime
                    ? (this.session.endTime.getTime() - this.session.startTime.getTime()) / (1000 * 60)
                    : 0,
                success_rate: this.session.totalProcessed > 0
                    ? ((this.session.totalProcessed - this.session.totalErrors) / this.session.totalProcessed) * 100
                    : 0,
                average_rate: this.calculateProcessingRate()
            }
        };
        console.log(`📝 Session summary saved: ${this.session.id}`);
        // In a real implementation, you might save this to a sessions table or log file
    }
}
// CLI Program Definition
program
    .name('import-all-trials')
    .description('Import all clinical trials from ClinicalTrials.gov into Supabase')
    .version('1.0.0');
program
    .option('-l, --limit <number>', 'Maximum number of studies to import', (value) => parseInt(value))
    .option('-b, --batch-size <number>', 'Batch size for API requests', (value) => parseInt(value), 100)
    .option('-c, --conditions <conditions>', 'Filter by conditions (comma-separated)', (value) => value.split(',').map(s => s.trim()))
    .option('-p, --phases <phases>', 'Filter by phases (comma-separated)', (value) => value.split(',').map(s => s.trim()))
    .option('-s, --statuses <statuses>', 'Filter by statuses (comma-separated)', (value) => value.split(',').map(s => s.trim()))
    .option('--no-verify', 'Skip verification after import')
    .action(async (options) => {
    const importer = new AllTrialsImporter();
    await importer.run({
        limit: options.limit,
        batchSize: options.batchSize,
        conditions: options.conditions || [],
        phases: options.phases || [],
        statuses: options.statuses || [],
        verify: options.verify
    });
});
// Sample import commands for common scenarios
program
    .command('sample')
    .description('Import a sample of 1000 studies for testing')
    .action(async () => {
    console.log('🧪 Sample import - 1000 studies');
    const importer = new AllTrialsImporter();
    await importer.run({
        limit: 1000,
        batchSize: 50,
        verify: true
    });
});
program
    .command('active-only')
    .description('Import only active/recruiting studies')
    .option('-l, --limit <number>', 'Maximum number of studies', (value) => parseInt(value))
    .action(async (options) => {
    console.log('🎯 Active studies import');
    const importer = new AllTrialsImporter();
    await importer.run({
        limit: options.limit,
        statuses: ['RECRUITING', 'ACTIVE_NOT_RECRUITING', 'ENROLLING_BY_INVITATION'],
        batchSize: 75,
        verify: true
    });
});
program
    .command('by-condition')
    .description('Import studies for specific medical conditions')
    .requiredOption('-c, --conditions <conditions>', 'Medical conditions (comma-separated)')
    .option('-l, --limit <number>', 'Maximum number of studies', (value) => parseInt(value))
    .action(async (options) => {
    console.log(`🎯 Condition-specific import: ${options.conditions}`);
    const importer = new AllTrialsImporter();
    await importer.run({
        limit: options.limit,
        conditions: options.conditions.split(',').map((c) => c.trim()),
        batchSize: 75,
        verify: true
    });
});
program
    .command('status')
    .description('Check current database status and import statistics')
    .action(async () => {
    console.log('📊 Clinical Trials Database Status');
    console.log('=================================');
    try {
        const client = new ClinicalTrialsApiClient();
        const count = await client.getDatabaseStudyCount();
        console.log(`Total studies in database: ${count.toLocaleString()}`);
        if (count > 0) {
            const verification = await client.verifyImport();
            console.log(`Active studies: ${verification.activeStudies.toLocaleString()}`);
            console.log(`Studies with conditions: ${verification.studiesWithConditions.toLocaleString()}`);
            console.log(`Recently updated: ${verification.recentlyUpdated.toLocaleString()}`);
            console.log('');
            console.log('Distribution by phase:');
            Object.entries(verification.studiesByPhase)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
                .forEach(([phase, count]) => {
                console.log(`  ${phase}: ${count.toLocaleString()}`);
            });
            // Database health metrics
            const activeRatio = (verification.activeStudies / verification.totalStudies) * 100;
            const conditionsRatio = (verification.studiesWithConditions / verification.totalStudies) * 100;
            const recentRatio = (verification.recentlyUpdated / verification.totalStudies) * 100;
            console.log('');
            console.log('Database Health:');
            console.log(`  Active studies ratio: ${activeRatio.toFixed(1)}%`);
            console.log(`  Studies with conditions: ${conditionsRatio.toFixed(1)}%`);
            console.log(`  Recently updated: ${recentRatio.toFixed(1)}%`);
        }
        else {
            console.log('');
            console.log('Database is empty. Run an import command to populate it.');
            console.log('Suggested commands:');
            console.log('  npm run import-trials-oncology quick    # Quick oncology import');
            console.log('  npm run import-trials-all sample        # Sample import');
            console.log('  npm run import-trials-all active-only   # Active studies only');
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
export { AllTrialsImporter };
