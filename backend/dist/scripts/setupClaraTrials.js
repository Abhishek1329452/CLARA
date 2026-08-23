#!/usr/bin/env tsx
import axios from 'axios';
import { supabaseAdmin } from '../services/supabaseAdmin.js';
// CLARA Clinical Trials Setup - Oncology and Neurology ONLY
export class ClaraTrialsSetup {
    API_BASE = 'https://clinicaltrials.gov/api/v2';
    BATCH_SIZE = 100;
    DELAY_MS = 1000; // 1 second between requests
    // Focused conditions - ONCOLOGY and NEUROLOGY only
    CONDITIONS = {
        oncology: [
            'cancer',
            'carcinoma',
            'sarcoma',
            'lymphoma',
            'leukemia',
            'melanoma',
            'glioblastoma',
            'glioma',
            'brain tumor',
            'breast cancer',
            'lung cancer',
            'colorectal cancer',
            'prostate cancer',
            'ovarian cancer',
            'pancreatic cancer',
            'neoplasm',
            'oncology',
            'malignancy',
            'tumor'
        ],
        neurology: [
            'alzheimer',
            'dementia',
            'parkinson',
            'multiple sclerosis',
            'epilepsy',
            'stroke',
            'brain injury',
            'neurology',
            'neurological',
            'brain disorder',
            'cognitive impairment',
            'memory loss',
            'seizure',
            'migraine',
            'headache'
        ]
    };
    async setupDatabase() {
        console.log('🗄️  Setting up clinical_trials table...');
        const createTableSQL = `
      CREATE TABLE IF NOT EXISTS clinical_trials (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nct_id VARCHAR(50) UNIQUE NOT NULL,
        title TEXT NOT NULL,
        official_title TEXT,
        brief_summary TEXT,
        detailed_description TEXT,
        status VARCHAR(50) NOT NULL,
        conditions JSONB DEFAULT '[]'::jsonb,
        phase VARCHAR(50),
        study_type VARCHAR(50),
        eligibility_criteria TEXT,
        min_age VARCHAR(20),
        max_age VARCHAR(20),
        sex VARCHAR(20),
        locations JSONB DEFAULT '[]'::jsonb,
        sponsor VARCHAR(500),
        category VARCHAR(20) NOT NULL, -- 'oncology' or 'neurology'
        external_url TEXT,
        last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_clinical_trials_nct_id ON clinical_trials(nct_id);
      CREATE INDEX IF NOT EXISTS idx_clinical_trials_status ON clinical_trials(status);
      CREATE INDEX IF NOT EXISTS idx_clinical_trials_category ON clinical_trials(category);
      CREATE INDEX IF NOT EXISTS idx_clinical_trials_conditions ON clinical_trials USING GIN(conditions);
    `;
        try {
            const { error } = await supabaseAdmin.rpc('exec_sql', { sql: createTableSQL });
            if (error) {
                console.error('Database setup error:', error);
                throw error;
            }
            console.log('✅ Database table ready');
        }
        catch (error) {
            console.error('Failed to setup database:', error);
            throw error;
        }
    }
    async importTrials() {
        console.log('\n🚀 CLARA Clinical Trials Import - Oncology & Neurology');
        console.log('=====================================================');
        await this.setupDatabase();
        let totalImported = 0;
        let totalErrors = 0;
        // Import oncology trials
        console.log('\n📋 Importing ONCOLOGY trials...');
        const oncologyCount = await this.importCategory('oncology', this.CONDITIONS.oncology);
        totalImported += oncologyCount.imported;
        totalErrors += oncologyCount.errors;
        // Import neurology trials
        console.log('\n🧠 Importing NEUROLOGY trials...');
        const neurologyCount = await this.importCategory('neurology', this.CONDITIONS.neurology);
        totalImported += neurologyCount.imported;
        totalErrors += neurologyCount.errors;
        // Final summary
        console.log('\n🎉 CLARA Import Complete!');
        console.log('========================');
        console.log(`Total imported: ${totalImported}`);
        console.log(`Total errors: ${totalErrors}`);
        // Verify data
        await this.verifyData();
    }
    async importCategory(category, conditions) {
        let imported = 0;
        let errors = 0;
        for (const condition of conditions) {
            try {
                console.log(`  📡 Fetching ${condition} trials...`);
                const response = await axios.get(`${this.API_BASE}/studies`, {
                    params: {
                        'query.cond': condition,
                        'filter.overallStatus': 'RECRUITING',
                        pageSize: this.BATCH_SIZE,
                        format: 'json'
                    },
                    timeout: 30000,
                    headers: {
                        'Accept': 'application/json',
                        'User-Agent': 'CLARA-Clinical-Trial-Matcher/1.0'
                    }
                });
                const studies = response.data.studies || [];
                console.log(`    Found ${studies.length} studies`);
                for (const study of studies) {
                    try {
                        const trialData = this.transformToDbFormat(study, category);
                        await this.saveToDatabase(trialData);
                        imported++;
                        if (imported % 50 === 0) {
                            process.stdout.write(`\r    Imported: ${imported}`);
                        }
                    }
                    catch (error) {
                        errors++;
                        console.error(`\n    Error importing ${study.protocolSection?.identificationModule?.nctId}:`, error.message);
                    }
                }
                console.log(`\n    ✅ ${condition}: ${studies.length} trials`);
                // Rate limiting
                await new Promise(resolve => setTimeout(resolve, this.DELAY_MS));
            }
            catch (error) {
                console.error(`    ❌ Error fetching ${condition}:`, error.message);
                errors++;
            }
        }
        return { imported, errors };
    }
    transformToDbFormat(study, category) {
        const protocol = study.protocolSection;
        const identification = protocol.identificationModule;
        const status = protocol.statusModule;
        const conditions = protocol.conditionsModule?.conditions || [];
        const phases = protocol.designModule?.phases || [];
        const locations = protocol.contactsLocationsModule?.locations || [];
        return {
            nct_id: identification.nctId,
            title: identification.briefTitle,
            official_title: identification.officialTitle || null,
            brief_summary: protocol.descriptionModule?.briefSummary || null,
            detailed_description: protocol.descriptionModule?.detailedDescription || null,
            status: this.normalizeStatus(status.overallStatus),
            conditions: JSON.stringify(conditions),
            phase: phases.length > 0 ? phases.join(', ') : null,
            study_type: protocol.designModule?.studyType || 'INTERVENTIONAL',
            eligibility_criteria: protocol.eligibilityModule?.eligibilityCriteria || null,
            min_age: protocol.eligibilityModule?.minimumAge || null,
            max_age: protocol.eligibilityModule?.maximumAge || null,
            sex: protocol.eligibilityModule?.sex || null,
            locations: JSON.stringify(locations),
            sponsor: protocol.sponsorCollaboratorsModule?.leadSponsor?.name || null,
            category,
            external_url: `https://clinicaltrials.gov/study/${identification.nctId}`,
            last_updated: new Date().toISOString(),
            created_at: new Date().toISOString()
        };
    }
    normalizeStatus(status) {
        const statusMap = {
            'RECRUITING': 'RECRUITING',
            'NOT_YET_RECRUITING': 'NOT_YET_RECRUITING',
            'ACTIVE_NOT_RECRUITING': 'ACTIVE_NOT_RECRUITING',
            'ENROLLING_BY_INVITATION': 'ENROLLING_BY_INVITATION',
            'COMPLETED': 'COMPLETED',
            'SUSPENDED': 'SUSPENDED',
            'TERMINATED': 'TERMINATED',
            'WITHDRAWN': 'WITHDRAWN'
        };
        return statusMap[status.toUpperCase()] || 'UNKNOWN';
    }
    async saveToDatabase(trialData) {
        const { error } = await supabaseAdmin
            .from('clinical_trials')
            .upsert(trialData, {
            onConflict: 'nct_id',
            ignoreDuplicates: false
        });
        if (error) {
            throw new Error(`Database error: ${error.message}`);
        }
    }
    async verifyData() {
        console.log('\n🔍 Verifying imported data...');
        try {
            // Total count
            const { data: totalData, error: totalError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true });
            if (totalError)
                throw totalError;
            // Oncology count
            const { data: oncologyData, error: oncologyError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .eq('category', 'oncology');
            if (oncologyError)
                throw oncologyError;
            // Neurology count
            const { data: neurologyData, error: neurologyError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .eq('category', 'neurology');
            if (neurologyError)
                throw neurologyError;
            // Active trials
            const { data: activeData, error: activeError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .eq('status', 'RECRUITING');
            if (activeError)
                throw activeError;
            console.log('📊 Database Status:');
            console.log(`  Total trials: ${totalData?.length || 0}`);
            console.log(`  Oncology trials: ${oncologyData?.length || 0}`);
            console.log(`  Neurology trials: ${neurologyData?.length || 0}`);
            console.log(`  Active/Recruiting: ${activeData?.length || 0}`);
            if ((totalData?.length || 0) > 0) {
                console.log('\n✅ CLARA database is ready for trial matching!');
            }
            else {
                console.log('\n⚠️  No trials imported - check your connection and try again');
            }
        }
        catch (error) {
            console.error('Verification failed:', error);
        }
    }
}
// Main execution
async function main() {
    const setup = new ClaraTrialsSetup();
    try {
        await setup.importTrials();
    }
    catch (error) {
        console.error('❌ Setup failed:', error);
        process.exit(1);
    }
}
// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main();
}
