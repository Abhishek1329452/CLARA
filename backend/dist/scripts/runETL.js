#!/usr/bin/env tsx
import { program } from 'commander';
import { runETLPipeline, DEFAULT_ETL_CONFIG } from './etl/masterETL.js';
import { initializeDatabase } from '../models/index.js';
import dotenv from 'dotenv';
dotenv.config();
// CLI program setup
program
    .name('clara-etl')
    .description('CLARA Medical Data ETL Pipeline')
    .version('1.0.0');
// Full ETL command
program
    .command('full')
    .description('Run complete ETL pipeline with all data sources')
    .option('--trials-per-condition <number>', 'Number of trials per cancer condition', '100')
    .option('--enable-ai-parsing', 'Enable AI parsing of eligibility criteria', false)
    .option('--enable-web-scraping', 'Enable web scraping (use carefully)', false)
    .option('--enable-synthetic', 'Enable synthetic data generation', true)
    .option('--synthetic-patients <number>', 'Number of synthetic patients', '100')
    .option('--synthetic-trials <number>', 'Number of synthetic trials', '50')
    .option('--batch-size <number>', 'Processing batch size', '25')
    .action(async (options) => {
    console.log('🚀 Starting Full ETL Pipeline...\n');
    const config = {
        sources: {
            clinicalTrialsGov: {
                ...DEFAULT_ETL_CONFIG.sources.clinicalTrialsGov,
                trialsPerCondition: parseInt(options.trialsPerCondition),
            },
            webScraping: {
                ...DEFAULT_ETL_CONFIG.sources.webScraping,
                enabled: options.enableWebScraping,
            },
            synthetic: {
                ...DEFAULT_ETL_CONFIG.sources.synthetic,
                enabled: options.enableSynthetic,
                patientCount: parseInt(options.syntheticPatients),
                trialCount: parseInt(options.syntheticTrials),
            }
        },
        processing: {
            ...DEFAULT_ETL_CONFIG.processing,
            batchSize: parseInt(options.batchSize),
            enableAIParsing: options.enableAiParsing,
        }
    };
    try {
        await initializeDatabase();
        await runETLPipeline(config);
        console.log('\n✅ Full ETL Pipeline completed successfully!');
    }
    catch (error) {
        console.error('\n❌ ETL Pipeline failed:', error);
        process.exit(1);
    }
});
// Quick test command
program
    .command('quick')
    .description('Run quick ETL pipeline for testing (limited data)')
    .action(async () => {
    console.log('⚡ Starting Quick ETL Pipeline...\n');
    const config = {
        sources: {
            clinicalTrialsGov: {
                ...DEFAULT_ETL_CONFIG.sources.clinicalTrialsGov,
                trialsPerCondition: 5,
                maxPages: 1,
            },
            webScraping: {
                ...DEFAULT_ETL_CONFIG.sources.webScraping,
                enabled: false,
            },
            synthetic: {
                ...DEFAULT_ETL_CONFIG.sources.synthetic,
                enabled: true,
                patientCount: 10,
                trialCount: 5,
            }
        },
        processing: {
            ...DEFAULT_ETL_CONFIG.processing,
            batchSize: 10,
            enableAIParsing: false, // Disabled for speed
        }
    };
    try {
        await initializeDatabase();
        await runETLPipeline(config);
        console.log('\n✅ Quick ETL Pipeline completed successfully!');
    }
    catch (error) {
        console.error('\n❌ Quick ETL Pipeline failed:', error);
        process.exit(1);
    }
});
// Clinical trials only command
program
    .command('trials')
    .description('Import clinical trials data only')
    .option('--condition <string>', 'Specific cancer condition to search')
    .option('--max-trials <number>', 'Maximum number of trials to import', '200')
    .option('--phases <phases>', 'Comma-separated list of phases (PHASE1,PHASE2,etc)')
    .action(async (options) => {
    console.log('🏥 Starting Clinical Trials Import...\n');
    const phases = options.phases ? options.phases.split(',') : ['PHASE1', 'PHASE2', 'PHASE3', 'PHASE4'];
    const config = {
        sources: {
            clinicalTrialsGov: {
                ...DEFAULT_ETL_CONFIG.sources.clinicalTrialsGov,
                enabled: true,
                trialsPerCondition: parseInt(options.maxTrials),
                phases,
            },
            webScraping: {
                ...DEFAULT_ETL_CONFIG.sources.webScraping,
                enabled: false,
            },
            synthetic: {
                ...DEFAULT_ETL_CONFIG.sources.synthetic,
                enabled: false,
            }
        }
    };
    try {
        await initializeDatabase();
        await runETLPipeline(config);
        console.log('\n✅ Clinical Trials Import completed successfully!');
    }
    catch (error) {
        console.error('\n❌ Clinical Trials Import failed:', error);
        process.exit(1);
    }
});
// Synthetic data only command
program
    .command('synthetic')
    .description('Generate synthetic data only')
    .option('--patients <number>', 'Number of synthetic patients', '100')
    .option('--trials <number>', 'Number of synthetic trials', '50')
    .action(async (options) => {
    console.log('🤖 Starting Synthetic Data Generation...\n');
    console.log(`   • Patients: ${options.patients}`);
    console.log(`   • Trials: ${options.trials}\n`);
    const config = {
        sources: {
            clinicalTrialsGov: {
                ...DEFAULT_ETL_CONFIG.sources.clinicalTrialsGov,
                enabled: false,
            },
            webScraping: {
                ...DEFAULT_ETL_CONFIG.sources.webScraping,
                enabled: false,
            },
            synthetic: {
                ...DEFAULT_ETL_CONFIG.sources.synthetic,
                enabled: true,
                patientCount: parseInt(options.patients),
                trialCount: parseInt(options.trials),
            }
        }
    };
    try {
        await initializeDatabase();
        await runETLPipeline(config);
        console.log('\n✅ Synthetic Data Generation completed successfully!');
    }
    catch (error) {
        console.error('\n❌ Synthetic Data Generation failed:', error);
        process.exit(1);
    }
});
// Status command
program
    .command('status')
    .description('Check ETL system status and data statistics')
    .action(async () => {
    console.log('📊 CLARA ETL System Status\n');
    try {
        await initializeDatabase();
        // Import models and Op from sequelize
        const { ClinicalTrial, DataSource, Biomarker, sequelize } = await import('../models/index.js');
        const { Op } = await import('sequelize');
        // Get database statistics
        const trialsCount = await ClinicalTrial.count();
        const biomarkersCount = await Biomarker.count();
        const dataSourcesCount = await DataSource.count();
        // Get trials by status
        const trialsByStatus = await ClinicalTrial.findAll({
            attributes: [
                'status',
                [sequelize.fn('COUNT', '*'), 'count']
            ],
            group: ['status'],
            raw: true
        });
        // Get trials by source
        const trialsBySource = await ClinicalTrial.findAll({
            attributes: [
                'source',
                [sequelize.fn('COUNT', '*'), 'count']
            ],
            group: ['source'],
            raw: true
        });
        // Get data sources status
        const dataSources = await DataSource.findAll({
            attributes: ['name', 'type', 'status', 'last_sync', 'total_records_imported', 'last_import_count'],
            raw: true
        });
        console.log('📈 Database Statistics:');
        console.log(`   • Total Clinical Trials: ${trialsCount}`);
        console.log(`   • Total Biomarkers: ${biomarkersCount}`);
        console.log(`   • Data Sources: ${dataSourcesCount}`);
        console.log('\n📊 Trials by Status:');
        if (trialsByStatus.length > 0) {
            trialsByStatus.forEach((item) => {
                console.log(`   • ${item.status}: ${item.count}`);
            });
        }
        else {
            console.log(`   • No trials found`);
        }
        console.log('\n🏢 Trials by Source:');
        if (trialsBySource.length > 0) {
            trialsBySource.forEach((item) => {
                console.log(`   • ${item.source}: ${item.count}`);
            });
        }
        else {
            console.log(`   • No trials found`);
        }
        console.log('\n🔄 Data Sources Status:');
        dataSources.forEach((source) => {
            const lastSync = source.last_sync ? new Date(source.last_sync).toLocaleDateString() : 'Never';
            console.log(`   • ${source.name}: ${source.status} (Last sync: ${lastSync}, Records: ${source.total_records_imported || 0})`);
        });
        // Check for recent data
        const recentTrials = await ClinicalTrial.count({
            where: {
                created_at: {
                    [Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
                }
            }
        });
        console.log(`\n🕒 Recent Activity:`);
        console.log(`   • New trials in last 7 days: ${recentTrials}`);
        console.log('\n✅ System is operational');
    }
    catch (error) {
        console.error('\n❌ Error checking system status:', error);
        process.exit(1);
    }
});
// Clear data command
program
    .command('clear')
    .description('Clear all ETL data (WARNING: This will delete all imported data)')
    .option('--confirm', 'Confirm deletion')
    .action(async (options) => {
    if (!options.confirm) {
        console.log('⚠️  This will delete ALL imported clinical trials, biomarkers, and data source records.');
        console.log('If you are sure, run: npm run etl clear --confirm');
        return;
    }
    console.log('🗑️  Clearing ETL data...\n');
    try {
        await initializeDatabase();
        const { ClinicalTrial, DataSource, Biomarker } = await import('../models/index.js');
        const trialsDeleted = await ClinicalTrial.destroy({ where: {} });
        const biomarkersDeleted = await Biomarker.destroy({ where: {} });
        const dataSourcesDeleted = await DataSource.destroy({ where: {} });
        console.log(`✅ Cleared ETL data:`);
        console.log(`   • Clinical Trials: ${trialsDeleted} deleted`);
        console.log(`   • Biomarkers: ${biomarkersDeleted} deleted`);
        console.log(`   • Data Sources: ${dataSourcesDeleted} deleted`);
    }
    catch (error) {
        console.error('\n❌ Error clearing data:', error);
        process.exit(1);
    }
});
// Parse command line arguments
program.parse();
// If no command provided, show help
if (!process.argv.slice(2).length) {
    program.outputHelp();
}
