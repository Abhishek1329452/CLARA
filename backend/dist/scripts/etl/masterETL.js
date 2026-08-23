import { ClinicalTrialsGovAPI, EligibilityCriteriaParser, CANCER_CONDITIONS, RECRUITMENT_STATUS } from './clinicalTrialsAPI.js';
import { MedicalWebScraper, SyntheticDataGenerator, TRIAL_SOURCES, CANCER_CONDITION_CODES } from './webScraping.js';
import { DataValidator, DataQualityMonitor } from './dataValidation.js';
import { ClinicalTrial, DataSource, Biomarker } from '../../models/index.js';
import dotenv from 'dotenv';
import cron from 'node-cron';
dotenv.config();
export class MasterETLPipeline {
    clinicalTrialsAPI;
    webScraper;
    syntheticGenerator;
    eligibilityParser;
    validator;
    qualityMonitor;
    config;
    constructor(config) {
        this.clinicalTrialsAPI = new ClinicalTrialsGovAPI();
        this.webScraper = new MedicalWebScraper();
        this.syntheticGenerator = new SyntheticDataGenerator();
        this.eligibilityParser = new EligibilityCriteriaParser();
        this.validator = new DataValidator();
        this.qualityMonitor = new DataQualityMonitor();
        this.config = config;
    }
    async runFullETLPipeline() {
        const startTime = Date.now();
        console.log('🚀 Starting Master ETL Pipeline...\n');
        try {
            // Initialize data sources tracking
            await this.initializeDataSources();
            const results = {
                clinicalTrialsGov: 0,
                webScraping: 0,
                synthetic: 0,
                biomarkers: 0,
                totalProcessed: 0,
                errors: 0,
                warnings: 0
            };
            // Phase 1: Clinical Trials from ClinicalTrials.gov
            if (this.config.sources.clinicalTrialsGov.enabled) {
                console.log('📊 Phase 1: Extracting from ClinicalTrials.gov...');
                results.clinicalTrialsGov = await this.extractFromClinicalTrialsGov();
            }
            // Phase 2: Web Scraping from multiple sources
            if (this.config.sources.webScraping.enabled) {
                console.log('🕷️ Phase 2: Web scraping from medical websites...');
                results.webScraping = await this.extractFromWebSources();
            }
            // Phase 3: Generate synthetic data for testing
            if (this.config.sources.synthetic.enabled) {
                console.log('🤖 Phase 3: Generating synthetic medical data...');
                results.synthetic = await this.generateSyntheticData();
            }
            // Phase 4: Extract and populate biomarker data
            console.log('🧬 Phase 4: Processing biomarker data...');
            results.biomarkers = await this.processBiomarkerData();
            // Phase 5: Data quality analysis and reporting
            console.log('📈 Phase 5: Analyzing data quality...');
            await this.generateQualityReport();
            results.totalProcessed = results.clinicalTrialsGov + results.webScraping + results.synthetic;
            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            console.log('\n🎉 ETL Pipeline completed successfully!');
            console.log('📊 Final Statistics:');
            console.log(`   • ClinicalTrials.gov: ${results.clinicalTrialsGov} trials`);
            console.log(`   • Web scraping: ${results.webScraping} trials`);
            console.log(`   • Synthetic data: ${results.synthetic} records`);
            console.log(`   • Biomarkers: ${results.biomarkers} entries`);
            console.log(`   • Total processed: ${results.totalProcessed} records`);
            console.log(`   • Processing time: ${duration.toFixed(2)} seconds`);
            // Update data sources with sync status
            await this.updateDataSourceStatus('success', results);
        }
        catch (error) {
            console.error('❌ ETL Pipeline failed:', error);
            await this.updateDataSourceStatus('error', { error: error.message });
            throw error;
        }
    }
    async extractFromClinicalTrialsGov() {
        let totalExtracted = 0;
        const config = this.config.sources.clinicalTrialsGov;
        try {
            for (const condition of CANCER_CONDITIONS) {
                console.log(`  🔍 Searching for "${condition}" trials...`);
                const searchParams = {
                    condition,
                    recruitingStatus: RECRUITMENT_STATUS,
                    phase: config.phases,
                    country: config.countries,
                    pageSize: this.config.processing.batchSize,
                    studyType: ['INTERVENTIONAL']
                };
                let pageToken;
                let pagesProcessed = 0;
                while (pagesProcessed < config.maxPages) {
                    const response = await this.clinicalTrialsAPI.fetchStudies({
                        ...searchParams,
                        pageToken
                    });
                    if (!response.studies || response.studies.length === 0) {
                        break;
                    }
                    console.log(`    Processing ${response.studies.length} studies (page ${pagesProcessed + 1})...`);
                    // Process studies in batches
                    const batchResults = await this.processClinicalTrialsBatch(response.studies, 'clinicaltrials.gov');
                    totalExtracted += batchResults.successful;
                    // Check for next page
                    if (!response.nextPageToken || response.studies.length < this.config.processing.batchSize) {
                        break;
                    }
                    pageToken = response.nextPageToken;
                    pagesProcessed++;
                    // Rate limiting
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                console.log(`    ✅ Extracted ${totalExtracted} trials for ${condition}`);
                // Delay between conditions
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
            return totalExtracted;
        }
        catch (error) {
            console.error('Error extracting from ClinicalTrials.gov:', error);
            return totalExtracted;
        }
    }
    async extractFromWebSources() {
        let totalExtracted = 0;
        const config = this.config.sources.webScraping;
        try {
            for (const sourceName of config.sources) {
                const sourceConfig = TRIAL_SOURCES[sourceName];
                if (!sourceConfig) {
                    console.warn(`Unknown web source: ${sourceName}`);
                    continue;
                }
                console.log(`  🌐 Scraping from ${sourceConfig.name}...`);
                for (const condition of CANCER_CONDITIONS.slice(0, 5)) { // Limit for web scraping
                    try {
                        const scrapedData = await this.webScraper.scrapeTrialsFromSource(sourceConfig, condition, config.maxTrialsPerSource);
                        // Convert scraped data to clinical trial format
                        const convertedTrials = scrapedData.map(trial => this.convertScrapedToTrial(trial));
                        const batchResults = await this.processClinicalTrialsBatch(convertedTrials, sourceConfig.name);
                        totalExtracted += batchResults.successful;
                    }
                    catch (error) {
                        console.error(`Error scraping ${condition} from ${sourceConfig.name}:`, error);
                    }
                    // Rate limiting between conditions
                    await new Promise(resolve => setTimeout(resolve, 3000));
                }
            }
            return totalExtracted;
        }
        catch (error) {
            console.error('Error in web scraping:', error);
            return totalExtracted;
        }
    }
    async generateSyntheticData() {
        let totalGenerated = 0;
        const config = this.config.sources.synthetic;
        try {
            console.log(`  🧪 Generating ${config.patientCount} synthetic patients...`);
            // Generate synthetic patients
            for (let i = 0; i < config.patientCount; i++) {
                const patient = this.syntheticGenerator.generateSyntheticFHIRPatient();
                // Generate conditions for the patient
                const conditionKeys = Object.keys(CANCER_CONDITION_CODES);
                const randomCondition = conditionKeys[Math.floor(Math.random() * conditionKeys.length)];
                const conditionData = CANCER_CONDITION_CODES[randomCondition];
                const condition = this.syntheticGenerator.generateSyntheticCondition(patient.id, conditionData.code, conditionData.name);
                // Generate lab observations
                const labTypes = ['hemoglobin', 'platelet-count', 'white-blood-cell'];
                for (const labType of labTypes) {
                    this.syntheticGenerator.generateSyntheticObservation(patient.id, labType);
                }
                totalGenerated++;
            }
            console.log(`  📊 Generating ${config.trialCount} synthetic trials...`);
            // Generate synthetic clinical trials
            for (let i = 0; i < config.trialCount; i++) {
                const syntheticTrial = this.generateSyntheticTrial();
                const processingStart = Date.now();
                const validation = this.validator.validateClinicalTrial(syntheticTrial);
                const processingTime = Date.now() - processingStart;
                this.qualityMonitor.recordValidation(validation, processingTime);
                if (validation.isValid) {
                    await this.saveClinicalTrial(syntheticTrial, 'synthetic');
                    totalGenerated++;
                }
            }
            return totalGenerated;
        }
        catch (error) {
            console.error('Error generating synthetic data:', error);
            return totalGenerated;
        }
    }
    async processBiomarkerData() {
        const commonBiomarkers = [
            {
                name: 'PD-L1',
                category: 'protein',
                description: 'Programmed death-ligand 1, immune checkpoint protein',
                clinical_significance: ['Immunotherapy response prediction'],
                associated_conditions: ['Non-small cell lung cancer', 'Melanoma', 'Bladder cancer'],
                therapeutic_targets: ['Pembrolizumab', 'Nivolumab', 'Atezolizumab']
            },
            {
                name: 'EGFR',
                category: 'gene',
                description: 'Epidermal growth factor receptor',
                clinical_significance: ['Targeted therapy selection'],
                associated_conditions: ['Lung adenocarcinoma', 'Colorectal cancer'],
                therapeutic_targets: ['Erlotinib', 'Gefitinib', 'Cetuximab']
            },
            {
                name: 'BRCA1',
                category: 'gene',
                description: 'Breast cancer susceptibility gene 1',
                clinical_significance: ['Hereditary cancer risk', 'PARP inhibitor sensitivity'],
                associated_conditions: ['Breast cancer', 'Ovarian cancer'],
                therapeutic_targets: ['Olaparib', 'Rucaparib']
            },
            {
                name: 'KRAS',
                category: 'gene',
                description: 'Kirsten rat sarcoma viral oncogene',
                clinical_significance: ['Treatment resistance prediction'],
                associated_conditions: ['Colorectal cancer', 'Pancreatic cancer', 'Lung cancer'],
                therapeutic_targets: ['Sotorasib', 'Adagrasib']
            },
            {
                name: 'MSI',
                category: 'mutation',
                description: 'Microsatellite instability',
                clinical_significance: ['Immunotherapy response prediction'],
                associated_conditions: ['Colorectal cancer', 'Endometrial cancer'],
                therapeutic_targets: ['Pembrolizumab', 'Nivolumab']
            }
        ];
        let biomarkersCreated = 0;
        for (const biomarkerData of commonBiomarkers) {
            try {
                const biomarker = await Biomarker.findOrCreate({
                    where: { name: biomarkerData.name },
                    defaults: {
                        ...biomarkerData,
                        synonyms: [],
                        external_ids: {},
                        references: [],
                        last_updated: new Date().toISOString()
                    }
                });
                if (biomarker[1]) { // If created (not found)
                    biomarkersCreated++;
                }
            }
            catch (error) {
                console.error(`Error creating biomarker ${biomarkerData.name}:`, error);
            }
        }
        return biomarkersCreated;
    }
    async processClinicalTrialsBatch(studies, source) {
        let successful = 0;
        let failed = 0;
        for (const study of studies) {
            try {
                const processingStart = Date.now();
                // Convert study to our clinical trial format
                const trialData = await this.convertStudyToTrial(study, source);
                // Validate the trial data
                const validation = this.validator.validateClinicalTrial(trialData);
                const processingTime = Date.now() - processingStart;
                this.qualityMonitor.recordValidation(validation, processingTime);
                if (validation.isValid) {
                    await this.saveClinicalTrial(trialData, source);
                    successful++;
                }
                else {
                    console.warn(`Validation failed for trial ${trialData.nct_id}:`, validation.errors);
                    failed++;
                }
            }
            catch (error) {
                console.error('Error processing study:', error);
                failed++;
            }
        }
        return { successful, failed };
    }
    async convertStudyToTrial(study, source) {
        const protocolSection = study.protocolSection || study;
        const identification = protocolSection.identificationModule || {};
        const status = protocolSection.statusModule || {};
        const design = protocolSection.designModule || {};
        const conditions = protocolSection.conditionsModule || {};
        const eligibility = protocolSection.eligibilityModule || {};
        const locations = protocolSection.contactsLocationsModule || {};
        const sponsors = protocolSection.sponsorCollaboratorsModule || {};
        const description = protocolSection.descriptionModule || {};
        const outcomes = protocolSection.outcomesModule || {};
        // Parse eligibility criteria with AI if enabled
        let structuredEligibility = null;
        if (this.config.processing.enableAIParsing && eligibility.eligibilityCriteria) {
            structuredEligibility = await this.eligibilityParser.parseEligibility(eligibility.eligibilityCriteria, conditions.conditions?.[0]);
            await this.eligibilityParser.delay(); // Rate limiting
        }
        return {
            nct_id: identification.nctId || `${source.toUpperCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            title: identification.briefTitle || study.title || 'Unknown Title',
            brief_summary: description.briefSummary || study.description || 'No summary available',
            detailed_description: description.detailedDescription || study.detailed_description,
            status: this.mapStatus(status.overallStatus || study.status || 'UNKNOWN'),
            phase: design.phases?.[0] || study.phase,
            study_type: design.studyType || 'INTERVENTIONAL',
            conditions: conditions.conditions || study.conditions || [],
            interventions: this.extractInterventions(protocolSection.armsInterventionsModule),
            eligibility_criteria: {
                inclusion_criteria: structuredEligibility?.inclusion_criteria || [],
                exclusion_criteria: structuredEligibility?.exclusion_criteria || [],
                minimum_age: eligibility.minimumAge,
                maximum_age: eligibility.maximumAge,
                gender: this.mapGender(eligibility.sex),
                healthy_volunteers: eligibility.healthyVolunteers === 'Yes'
            },
            structured_criteria: structuredEligibility,
            locations: this.extractLocations(locations.locations || study.locations || []),
            sponsors: this.extractSponsors(sponsors),
            primary_outcomes: outcomes.primaryOutcomes || study.primary_outcomes || [],
            secondary_outcomes: outcomes.secondaryOutcomes || study.secondary_outcomes,
            enrollment: design.enrollmentInfo?.count || study.enrollment || 0,
            start_date: status.startDateStruct?.date || study.start_date,
            completion_date: status.completionDateStruct?.date || study.completion_date,
            last_update_date: status.lastUpdatePostDateStruct?.date || new Date().toISOString().split('T')[0],
            url: study.url || `https://clinicaltrials.gov/study/${identification.nctId}`,
            source,
            keywords: conditions.keywords || study.keywords || [],
            cancer_specific: this.extractCancerSpecificData(conditions.conditions || study.conditions || [])
        };
    }
    convertScrapedToTrial(scrapedData) {
        return {
            protocolSection: {
                identificationModule: {
                    nctId: scrapedData.nct_id || `WEB-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
                    briefTitle: scrapedData.title
                },
                statusModule: {
                    overallStatus: scrapedData.status || 'UNKNOWN'
                },
                conditionsModule: {
                    conditions: scrapedData.conditions,
                    keywords: []
                },
                eligibilityModule: {
                    eligibilityCriteria: [
                        ...scrapedData.inclusion_criteria.map(c => `Inclusion: ${c}`),
                        ...scrapedData.exclusion_criteria.map(c => `Exclusion: ${c}`)
                    ].join('\n')
                },
                contactsLocationsModule: {
                    locations: scrapedData.locations
                },
                sponsorCollaboratorsModule: {
                    leadSponsor: { name: scrapedData.sponsor || 'Unknown' }
                },
                descriptionModule: {
                    briefSummary: scrapedData.description || 'No description available'
                },
                designModule: {
                    studyType: 'INTERVENTIONAL',
                    phases: scrapedData.phase ? [scrapedData.phase] : []
                }
            }
        };
    }
    generateSyntheticTrial() {
        const conditions = Object.values(CANCER_CONDITION_CODES);
        const randomCondition = conditions[Math.floor(Math.random() * conditions.length)];
        const phases = ['PHASE1', 'PHASE2', 'PHASE3', 'PHASE4'];
        const statuses = ['RECRUITING', 'ACTIVE_NOT_RECRUITING', 'NOT_YET_RECRUITING'];
        return {
            nct_id: `NCT${Math.floor(Math.random() * 90000000) + 10000000}`,
            title: `Synthetic Study of ${randomCondition.name} Treatment`,
            brief_summary: `This is a synthetic clinical trial studying ${randomCondition.name} for research and testing purposes.`,
            status: statuses[Math.floor(Math.random() * statuses.length)],
            phase: phases[Math.floor(Math.random() * phases.length)],
            study_type: 'INTERVENTIONAL',
            conditions: [randomCondition.name],
            interventions: [{
                    type: 'Drug',
                    name: 'Synthetic Compound X',
                    description: 'Experimental therapeutic compound'
                }],
            eligibility_criteria: {
                inclusion_criteria: ['Age 18 or older', 'Confirmed diagnosis'],
                exclusion_criteria: ['Pregnancy', 'Severe comorbidities'],
                minimum_age: '18 Years',
                maximum_age: '75 Years',
                gender: 'All',
                healthy_volunteers: false
            },
            locations: [{
                    facility: 'Synthetic Medical Center',
                    city: 'Test City',
                    state: 'TS',
                    country: 'United States',
                    status: 'RECRUITING'
                }],
            sponsors: [{
                    name: 'Synthetic Research Institute',
                    type: 'Lead Sponsor'
                }],
            primary_outcomes: [{
                    measure: 'Overall Response Rate',
                    time_frame: '12 months',
                    description: 'Percentage of participants with tumor response'
                }],
            enrollment: Math.floor(Math.random() * 200) + 20,
            url: `https://clinicaltrials.gov/study/NCT${Math.floor(Math.random() * 90000000) + 10000000}`,
            source: 'synthetic',
            keywords: ['cancer', 'treatment', 'synthetic'],
            last_update_date: new Date().toISOString().split('T')[0]
        };
    }
    async saveClinicalTrial(trialData, source) {
        try {
            await ClinicalTrial.upsert(trialData, {
                conflictFields: ['nct_id']
            });
        }
        catch (error) {
            console.error(`Error saving trial ${trialData.nct_id}:`, error);
            throw error;
        }
    }
    async initializeDataSources() {
        const dataSources = [
            {
                name: 'ClinicalTrials.gov API',
                type: 'api',
                description: 'Official US clinical trials registry',
                base_url: 'https://clinicaltrials.gov/api/v2',
                data_format: 'json',
                status: 'active',
                last_sync: new Date().toISOString(),
                total_records_imported: 0,
                last_import_count: 0,
                configuration: this.config.sources.clinicalTrialsGov
            },
            {
                name: 'Medical Web Scraping',
                type: 'web_scraping',
                description: 'Various medical research websites',
                data_format: 'html',
                status: 'active',
                last_sync: new Date().toISOString(),
                total_records_imported: 0,
                last_import_count: 0,
                configuration: this.config.sources.webScraping
            },
            {
                name: 'Synthetic Data Generator',
                type: 'synthetic',
                description: 'AI-generated synthetic medical data',
                data_format: 'json',
                status: 'active',
                last_sync: new Date().toISOString(),
                total_records_imported: 0,
                last_import_count: 0,
                configuration: this.config.sources.synthetic
            }
        ];
        for (const sourceData of dataSources) {
            await DataSource.upsert(sourceData, {
                conflictFields: ['name']
            });
        }
    }
    async updateDataSourceStatus(status, results) {
        // Update each data source with sync results
        const updates = [
            {
                name: 'ClinicalTrials.gov API',
                last_import_count: results.clinicalTrialsGov || 0
            },
            {
                name: 'Medical Web Scraping',
                last_import_count: results.webScraping || 0
            },
            {
                name: 'Synthetic Data Generator',
                last_import_count: results.synthetic || 0
            }
        ];
        for (const update of updates) {
            await DataSource.update({
                last_sync: new Date().toISOString(),
                last_import_count: update.last_import_count,
                status: status === 'success' ? 'active' : 'error',
                error_log: status === 'error' ? [{
                        timestamp: new Date().toISOString(),
                        error: results.error || 'Unknown error'
                    }] : []
            }, {
                where: { name: update.name }
            });
        }
    }
    async generateQualityReport() {
        const report = this.qualityMonitor.getQualityReport();
        console.log('\n📊 Data Quality Report:');
        console.log(`   • Total records processed: ${report.summary.total_records_processed}`);
        console.log(`   • Validation error rate: ${report.summary.validation_error_rate}`);
        console.log(`   • Average completion rate: ${report.summary.average_completion_rate}`);
        console.log(`   • Average processing time: ${report.summary.average_processing_time}`);
        console.log(`   • Warning count: ${report.summary.warning_count}`);
        if (report.recommendations.length > 0) {
            console.log('\n💡 Recommendations:');
            report.recommendations.forEach((rec, index) => {
                console.log(`   ${index + 1}. ${rec}`);
            });
        }
    }
    // Utility methods for data transformation
    mapStatus(status) {
        const statusMap = {
            'Recruiting': 'RECRUITING',
            'Active, not recruiting': 'ACTIVE_NOT_RECRUITING',
            'Not yet recruiting': 'NOT_YET_RECRUITING',
            'Completed': 'COMPLETED',
            'Suspended': 'SUSPENDED',
            'Terminated': 'TERMINATED',
            'Withdrawn': 'WITHDRAWN'
        };
        return statusMap[status] || 'RECRUITING';
    }
    mapGender(gender) {
        if (gender === 'Male')
            return 'Male';
        if (gender === 'Female')
            return 'Female';
        return 'All';
    }
    extractInterventions(interventionsModule) {
        if (!interventionsModule?.interventions)
            return [];
        return interventionsModule.interventions.map((intervention) => ({
            type: intervention.type || 'Other',
            name: intervention.name || 'Unknown',
            description: intervention.description
        }));
    }
    extractLocations(locations) {
        return locations.map(location => ({
            facility: location.facility || 'Unknown Facility',
            city: location.city || 'Unknown City',
            state: location.state,
            country: location.country || 'Unknown Country',
            status: location.status || 'Unknown',
            contact: location.contacts?.[0] ? {
                name: location.contacts[0].name,
                phone: location.contacts[0].phone,
                email: location.contacts[0].email
            } : undefined
        }));
    }
    extractSponsors(sponsorsModule) {
        const sponsors = [];
        if (sponsorsModule?.leadSponsor) {
            sponsors.push({
                name: sponsorsModule.leadSponsor.name,
                type: 'Lead Sponsor'
            });
        }
        if (sponsorsModule?.collaborators) {
            sponsors.push(...sponsorsModule.collaborators.map((collab) => ({
                name: collab.name,
                type: 'Collaborator'
            })));
        }
        return sponsors;
    }
    extractCancerSpecificData(conditions) {
        // Basic cancer classification
        const cancerKeywords = conditions.join(' ').toLowerCase();
        const cancerTypes = {
            'breast': 'Breast Cancer',
            'lung': 'Lung Cancer',
            'colon': 'Colorectal Cancer',
            'prostate': 'Prostate Cancer',
            'melanoma': 'Melanoma',
            'glioblastoma': 'Brain Cancer',
            'pancreatic': 'Pancreatic Cancer',
            'ovarian': 'Ovarian Cancer'
        };
        for (const [keyword, type] of Object.entries(cancerTypes)) {
            if (cancerKeywords.includes(keyword)) {
                return {
                    cancer_type: type,
                    stage: [],
                    histology: [],
                    molecular_targets: []
                };
            }
        }
        return null;
    }
    // Scheduled ETL methods
    setupScheduledETL() {
        if (!this.config.schedule.enabled) {
            console.log('Scheduled ETL is disabled');
            return;
        }
        console.log(`Setting up scheduled ETL with cron: ${this.config.schedule.cronExpression}`);
        cron.schedule(this.config.schedule.cronExpression, async () => {
            console.log('🕐 Running scheduled ETL pipeline...');
            try {
                if (this.config.schedule.incrementalSync) {
                    await this.runIncrementalSync();
                }
                else {
                    await this.runFullETLPipeline();
                }
            }
            catch (error) {
                console.error('Scheduled ETL failed:', error);
            }
        });
    }
    async runIncrementalSync() {
        console.log('Running incremental data sync...');
        // Implementation for incremental updates
        // This would check for updates since last sync and only process new/changed data
    }
}
// Default configuration
export const DEFAULT_ETL_CONFIG = {
    sources: {
        clinicalTrialsGov: {
            enabled: true,
            trialsPerCondition: 100,
            phases: ['PHASE1', 'PHASE2', 'PHASE3', 'PHASE4'],
            countries: ['United States', 'Canada'],
            maxPages: 5
        },
        webScraping: {
            enabled: false, // Disabled by default due to website policies
            sources: ['nciTrials'],
            maxTrialsPerSource: 20
        },
        synthetic: {
            enabled: true,
            patientCount: 100,
            trialCount: 50
        }
    },
    processing: {
        batchSize: 25,
        enableAIParsing: true,
        validateData: true,
        parallelProcessing: false
    },
    schedule: {
        enabled: false,
        cronExpression: '0 2 * * *', // Daily at 2 AM
        incrementalSync: true
    }
};
// Export function to run ETL with custom config
export async function runETLPipeline(config = {}) {
    const finalConfig = { ...DEFAULT_ETL_CONFIG, ...config };
    const pipeline = new MasterETLPipeline(finalConfig);
    await pipeline.runFullETLPipeline();
}
// If this file is run directly, execute the ETL pipeline
if (import.meta.url === `file://${process.argv[1]}`) {
    const config = process.argv.includes('--quick') ? {
        sources: {
            ...DEFAULT_ETL_CONFIG.sources,
            clinicalTrialsGov: {
                ...DEFAULT_ETL_CONFIG.sources.clinicalTrialsGov,
                trialsPerCondition: 10,
                maxPages: 1
            },
            synthetic: {
                ...DEFAULT_ETL_CONFIG.sources.synthetic,
                patientCount: 10,
                trialCount: 5
            }
        }
    } : {};
    runETLPipeline(config)
        .then(() => {
        console.log('ETL Pipeline completed successfully');
        process.exit(0);
    })
        .catch((error) => {
        console.error('ETL Pipeline failed:', error);
        process.exit(1);
    });
}
