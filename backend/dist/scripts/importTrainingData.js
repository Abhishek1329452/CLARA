#!/usr/bin/env tsx
/**
 * CLARA Training Data Import Script
 *
 * Imports authentic oncology data from three key sources:
 * 1. ClinicalTrials.gov - Real clinical trials (NO API KEY NEEDED)
 * 2. Synthea - Realistic synthetic patients (FREE FHIR ACCESS)
 * 3. TCIA - Real cancer patients with biomarkers (FREE ACCESS)
 *
 * Usage:
 *   npm run import-training-data
 *   npm run import-training-data -- --quick
 *   npm run import-training-data -- --source=trials
 *   npm run import-training-data -- --source=synthea
 *   npm run import-training-data -- --source=tcia
 */
import { Command } from 'commander';
import dotenv from 'dotenv';
import { initializeDatabase } from '../models/index.js';
import ComprehensiveDataIntegrator from '../services/comprehensiveDataIntegrator.js';
dotenv.config();
class TrainingDataImporter {
    integrator;
    options;
    constructor(options) {
        this.options = options;
        // Configure based on options
        const config = {
            clinicalTrials: {
                enabled: options.source === 'all' || options.source === 'trials',
                maxTrialsPerCancer: options.quick ? 10 : options.maxTrials,
                priorityCancers: [
                    'glioblastoma',
                    'breast cancer',
                    'lung cancer',
                    'prostate cancer',
                    'colorectal cancer'
                ],
                includeRecruitingOnly: true,
            },
            syntheaPatients: {
                enabled: options.source === 'all' || options.source === 'synthea',
                maxPatientsPerCancer: options.quick ? 20 : options.maxPatients,
                downloadBulkData: !options.quick,
                prioritizeCancerPatients: true,
            },
            tciaPatients: {
                enabled: options.source === 'all' || options.source === 'tcia',
                maxPatientsPerCollection: options.quick ? 10 : Math.floor(options.maxPatients / 2),
                priorityCollections: [
                    'TCGA-GBM', // Glioblastoma (highest priority)
                    'TCGA-BRCA', // Breast cancer
                    'TCGA-LGG', // Low-grade glioma
                    'TCGA-LUAD', // Lung adenocarcinoma
                    'TCGA-KIRC', // Kidney cancer
                    'TCGA-PRAD' // Prostate cancer
                ],
                includeBiomarkerData: true,
            },
            dataQuality: {
                minimumCompleteness: 0.7,
                requireBiomarkers: true,
                validateData: true,
            },
            batchConfig: {
                batchSize: options.quick ? 5 : 10,
                delayBetweenBatches: options.quick ? 1000 : 2000,
                maxConcurrentRequests: 3,
            },
        };
        this.integrator = new ComprehensiveDataIntegrator(config);
    }
    async run() {
        console.log('🚀 CLARA Training Data Import');
        console.log('=====================================');
        console.log('Importing authentic oncology data from:');
        console.log('✅ ClinicalTrials.gov - Real trials (NO API KEY)');
        console.log('✅ Synthea - Realistic patients (FREE FHIR)');
        console.log('✅ TCIA - Cancer patients + biomarkers (FREE)');
        console.log('=====================================\n');
        if (this.options.quick) {
            console.log('🏃 Quick mode enabled - importing smaller datasets for testing\n');
        }
        try {
            // Initialize database
            console.log('📊 Initializing database...');
            const dbInitialized = await initializeDatabase();
            if (!dbInitialized) {
                throw new Error('Failed to initialize database');
            }
            console.log('✅ Database initialized successfully\n');
            // Start progress monitoring
            this.startProgressMonitoring();
            // Run comprehensive data integration
            console.log('🔄 Starting comprehensive data integration...\n');
            const result = await this.integrator.integrateAllData(this.options.quick);
            // Stop progress monitoring
            this.stopProgressMonitoring();
            // Display results
            this.displayResults(result);
            if (result.success) {
                console.log('\n🎉 CLARA training data import completed successfully!');
                console.log('\n📋 Next Steps:');
                console.log('1. Review data quality metrics');
                console.log('2. Start CLARA model training');
                console.log('3. Test trial matching algorithms');
                console.log('4. Validate biomarker extraction');
                if (result.trainingReadiness.ready) {
                    console.log('\n✅ Dataset is ready for CLARA training!');
                }
                else {
                    console.log('\n⚠️  Dataset needs improvement before training');
                    result.trainingReadiness.recommendedNextSteps.forEach(step => {
                        console.log(`   - ${step}`);
                    });
                }
            }
            else {
                console.log('\n❌ Import completed with errors. Check logs for details.');
                process.exit(1);
            }
        }
        catch (error) {
            console.error('\n💥 Import failed:', error);
            if (this.options.verbose) {
                console.error('Stack trace:', error.stack);
            }
            process.exit(1);
        }
    }
    progressInterval;
    startProgressMonitoring() {
        this.progressInterval = setInterval(() => {
            const progress = this.integrator.getProgress();
            const percentage = progress.total > 0 ?
                Math.round((progress.completed / progress.total) * 100) : 0;
            const elapsed = Date.now() - progress.startTime.getTime();
            const elapsedSeconds = Math.floor(elapsed / 1000);
            let timeDisplay = '';
            if (elapsedSeconds < 60) {
                timeDisplay = `${elapsedSeconds}s`;
            }
            else {
                const minutes = Math.floor(elapsedSeconds / 60);
                const seconds = elapsedSeconds % 60;
                timeDisplay = `${minutes}m ${seconds}s`;
            }
            // Estimate completion time
            let etaDisplay = '';
            if (progress.completed > 0 && progress.total > progress.completed) {
                const rate = progress.completed / elapsedSeconds;
                const remaining = progress.total - progress.completed;
                const etaSeconds = Math.floor(remaining / rate);
                if (etaSeconds < 60) {
                    etaDisplay = ` (ETA: ${etaSeconds}s)`;
                }
                else {
                    const etaMinutes = Math.floor(etaSeconds / 60);
                    etaDisplay = ` (ETA: ${etaMinutes}m)`;
                }
            }
            console.log(`\r🔄 ${progress.stage}: ${progress.completed}/${progress.total} (${percentage}%) - ${timeDisplay}${etaDisplay}${progress.currentItem ? ` - ${progress.currentItem}` : ''}`);
            if (progress.errors.length > 0 && this.options.verbose) {
                console.log(`   ❌ Errors: ${progress.errors.length}`);
            }
        }, 2000);
    }
    stopProgressMonitoring() {
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
        }
    }
    displayResults(result) {
        console.log('\n📊 IMPORT SUMMARY');
        console.log('=================');
        // Clinical Trials
        console.log(`\n📋 Clinical Trials (ClinicalTrials.gov):`);
        console.log(`   ✅ Imported: ${result.summary.clinicalTrials.imported}`);
        console.log(`   ⏭️  Skipped: ${result.summary.clinicalTrials.skipped}`);
        console.log(`   ❌ Errors: ${result.summary.clinicalTrials.errors}`);
        // TCIA Patients
        console.log(`\n🏥 TCIA Cancer Patients:`);
        console.log(`   ✅ Imported: ${result.summary.tciaPatients.imported}`);
        console.log(`   🧬 With Biomarkers: ${result.summary.tciaPatients.withBiomarkers}`);
        console.log(`   ❌ Errors: ${result.summary.tciaPatients.errors}`);
        // Synthea Patients
        console.log(`\n👥 Synthea Synthetic Patients:`);
        console.log(`   ✅ Total Imported: ${result.summary.syntheaPatients.imported}`);
        console.log(`   🎯 Cancer Patients: ${result.summary.syntheaPatients.cancerPatients}`);
        console.log(`   ❌ Errors: ${result.summary.syntheaPatients.errors}`);
        // Biomarkers
        console.log(`\n🧬 Biomarkers:`);
        console.log(`   🔍 Discovered: ${result.summary.biomarkers.discovered}`);
        console.log(`   ✅ Imported: ${result.summary.biomarkers.imported}`);
        // Data Quality
        console.log(`\n📈 DATA QUALITY METRICS:`);
        console.log(`   🎯 Overall Score: ${Math.round(result.dataQuality.overallScore * 100)}%`);
        console.log(`   🧬 Biomarker Coverage: ${Math.round(result.dataQuality.biomarkerCoverage * 100)}%`);
        console.log(`   🏥 Clinical Data Richness: ${Math.round(result.dataQuality.clinicalDataRichness * 100)}%`);
        console.log(`   🔗 Trial Matching Potential: ${Math.round(result.dataQuality.trialMatchingPotential * 100)}%`);
        // Training Readiness
        console.log(`\n🎓 TRAINING READINESS:`);
        console.log(`   📊 Dataset Size: ${result.trainingReadiness.datasetSize.toLocaleString()} records`);
        console.log(`   🎯 Ready for Training: ${result.trainingReadiness.ready ? 'YES' : 'NO'}`);
        if (Object.keys(result.trainingReadiness.coverageByCancerType).length > 0) {
            console.log(`   📋 Coverage by Cancer Type:`);
            Object.entries(result.trainingReadiness.coverageByCancerType).forEach(([cancer, count]) => {
                console.log(`      ${cancer}: ${count} records`);
            });
        }
        // Performance
        console.log(`\n⏱️  PERFORMANCE:`);
        console.log(`   🕐 Duration: ${Math.round(result.duration / 1000)}s`);
        console.log(`   🎯 Success Rate: ${result.success ? '100%' : 'FAILED'}`);
        // Errors and Warnings
        if (result.errors.length > 0) {
            console.log(`\n❌ ERRORS (${result.errors.length}):`);
            result.errors.slice(0, 5).forEach((error, index) => {
                console.log(`   ${index + 1}. ${error}`);
            });
            if (result.errors.length > 5) {
                console.log(`   ... and ${result.errors.length - 5} more errors`);
            }
        }
        if (result.warnings.length > 0) {
            console.log(`\n⚠️  WARNINGS (${result.warnings.length}):`);
            result.warnings.slice(0, 3).forEach((warning, index) => {
                console.log(`   ${index + 1}. ${warning}`);
            });
            if (result.warnings.length > 3) {
                console.log(`   ... and ${result.warnings.length - 3} more warnings`);
            }
        }
    }
}
// CLI Setup
const program = new Command();
program
    .name('import-training-data')
    .description('Import authentic oncology training data for CLARA')
    .version('1.0.0')
    .option('-q, --quick', 'Quick mode with smaller datasets', false)
    .option('-s, --source <source>', 'Data source to import', 'all')
    .option('-t, --max-trials <number>', 'Maximum trials per cancer type', '50')
    .option('-p, --max-patients <number>', 'Maximum patients per source', '100')
    .option('-v, --verbose', 'Verbose output', false);
program.parse();
const options = program.opts();
// Validate source option
if (options.source && !['all', 'trials', 'synthea', 'tcia'].includes(options.source)) {
    console.error('❌ Invalid source. Must be one of: all, trials, synthea, tcia');
    process.exit(1);
}
// Run the import
const importer = new TrainingDataImporter({
    quick: options.quick,
    source: options.source || 'all',
    maxTrials: parseInt(options.maxTrials) || 50,
    maxPatients: parseInt(options.maxPatients) || 100,
    verbose: options.verbose,
});
importer.run().catch(error => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
});
