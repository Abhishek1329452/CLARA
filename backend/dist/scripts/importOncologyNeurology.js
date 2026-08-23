#!/usr/bin/env tsx
import axios from 'axios';
import { supabaseAdmin } from '../services/supabaseAdmin.js';
// CLARA Clinical Trials Import - Oncology and Neurology ONLY
export class ClaraTrialsImport {
    API_BASE = 'https://clinicaltrials.gov/api/v2';
    BATCH_SIZE = 50;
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
            'pancreatic cancer'
        ],
        neurology: [
            'alzheimer',
            'dementia',
            'parkinson',
            'multiple sclerosis',
            'epilepsy',
            'stroke',
            'brain injury',
            'neurological',
            'cognitive impairment',
            'seizure'
        ]
    };
    async importTrials() {
        console.log('\n🚀 CLARA Clinical Trials Import - Oncology & Neurology');
        console.log('=====================================================');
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
                        if (error.message && !error.message.includes('duplicate key')) {
                            console.error(`\n    Error importing ${study.protocolSection?.identificationModule?.nctId}:`, error.message);
                        }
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
        // Map to existing table structure with category as a custom field
        return {
            nct_id: identification.nctId,
            title: identification.briefTitle,
            official_title: identification.officialTitle || null,
            detailed_description: protocol.descriptionModule?.detailedDescription || protocol.descriptionModule?.briefSummary || null,
            status: this.normalizeStatus(status.overallStatus),
            conditions: JSON.stringify(conditions),
            phase: phases.length > 0 ? phases.join(', ') : null,
            study_type: protocol.designModule?.studyType || 'INTERVENTIONAL',
            eligibility_criteria: protocol.eligibilityModule?.eligibilityCriteria || null,
            locations: JSON.stringify(locations),
            sponsors: JSON.stringify([{
                    name: protocol.sponsorCollaboratorsModule?.leadSponsor?.name || 'Unknown',
                    type: 'lead',
                    category: category // Store category in sponsors for now
                }]),
            // Store additional data in structured_criteria
            structured_criteria: JSON.stringify({
                minimumAge: protocol.eligibilityModule?.minimumAge,
                maximumAge: protocol.eligibilityModule?.maximumAge,
                sex: protocol.eligibilityModule?.sex,
                category: category, // Store category here too
                briefSummary: protocol.descriptionModule?.briefSummary
            }),
            external_url: `https://clinicaltrials.gov/study/${identification.nctId}`,
            url: `https://clinicaltrials.gov/study/${identification.nctId}`,
            last_updated: new Date().toISOString(),
            created_at: new Date().toISOString(),
            enrollment: 0,
            interventions: JSON.stringify([]),
            study_arms: JSON.stringify([]),
            design_info: JSON.stringify({}),
            primary_outcomes: JSON.stringify([]),
            secondary_outcomes: JSON.stringify([])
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
            // Count by category (stored in structured_criteria)
            const { data: allTrials } = await supabaseAdmin
                .from('clinical_trials')
                .select('structured_criteria, nct_id, title');
            let oncologyCount = 0;
            let neurologyCount = 0;
            allTrials?.forEach(trial => {
                try {
                    const criteria = typeof trial.structured_criteria === 'string'
                        ? JSON.parse(trial.structured_criteria)
                        : trial.structured_criteria;
                    if (criteria?.category === 'oncology')
                        oncologyCount++;
                    if (criteria?.category === 'neurology')
                        neurologyCount++;
                }
                catch (e) {
                    // Skip parsing errors
                }
            });
            // Active trials
            const { data: activeData, error: activeError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .eq('status', 'RECRUITING');
            if (activeError)
                throw activeError;
            console.log('📊 Database Status:');
            console.log(`  Total trials: ${totalData?.length || 0}`);
            console.log(`  Oncology trials: ${oncologyCount}`);
            console.log(`  Neurology trials: ${neurologyCount}`);
            console.log(`  Active/Recruiting: ${activeData?.length || 0}`);
            // Show sample trials
            if (allTrials && allTrials.length > 0) {
                console.log('\n📋 Sample trials:');
                allTrials.slice(0, 5).forEach(trial => {
                    const criteria = typeof trial.structured_criteria === 'string'
                        ? JSON.parse(trial.structured_criteria || '{}')
                        : trial.structured_criteria || {};
                    console.log(`  ${trial.nct_id}: ${trial.title.substring(0, 50)}... [${criteria.category || 'unknown'}]`);
                });
            }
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
    const importer = new ClaraTrialsImport();
    try {
        await importer.importTrials();
    }
    catch (error) {
        console.error('❌ Import failed:', error);
        process.exit(1);
    }
}
// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main();
}
