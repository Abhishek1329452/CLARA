import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';

async function quickImportTrials() {
    console.log('🚀 Starting quick clinical trials import...');

    try {
        const response = await axios.get('https://clinicaltrials.gov/api/v2/studies', {
            params: {
                'query.cond': 'glioblastoma',
                'filter.overallStatus': 'RECRUITING',
                'pageSize': 10,
                'format': 'json',
                'fields': 'NCTId,BriefTitle,OverallStatus,Condition,Phase,EligibilityCriteria'
            },
            timeout: 30000
        });

        console.log('📡 API Response received');

        if (response.data && response.data.studies) {
            const trials = response.data.studies.map(study => {
                const protocol = study.protocolSection || {};
                const identification = protocol.identificationModule || {};
                const status = protocol.statusModule || {};
                const conditions = protocol.conditionsModule || {};
                const design = protocol.designModule || {};
                const eligibility = protocol.eligibilityModule || {};

                return {
                    nct_id: identification.nctId || 'Unknown',
                    title: identification.briefTitle || 'Unknown Title',
                    status: status.overallStatus || 'Unknown',
                    conditions: conditions.conditions || ['glioblastoma'],
                    phase: design.phases?.[0] || 'Unknown',
                    eligibility_criteria: eligibility.eligibilityCriteria || 'Not specified'
                };
            });

            console.log(`✅ Processed ${trials.length} trials`);

            // Create data directory and save
            await fs.mkdir('data', { recursive: true });
            await fs.writeFile('data/clinical_trials.json', JSON.stringify(trials, null, 2));

            console.log('💾 Data saved to data/clinical_trials.json');

            // Show examples
            console.log('\n📋 Sample trials:');
            trials.slice(0, 3).forEach((trial, i) => {
                console.log(`${i + 1}. ${trial.title}`);
                console.log(`   NCT ID: ${trial.nct_id}`);
                console.log(`   Status: ${trial.status}\n`);
            });

            return trials;
        } else {
            console.log('❌ No trials data in response');
            return [];
        }
    } catch (error) {
        console.error('❌ Import failed:', error.message);
        return [];
    }
}

quickImportTrials();