import axios from 'axios';
import fs from 'fs/promises';

async function importMultipleCancers() {
    console.log('🚀 Importing trials for multiple cancer types...');

    const cancerTypes = [
        'glioblastoma',
        'breast cancer',
        'lung cancer',
        'melanoma',
        'prostate cancer'
    ];

    const allTrials = [];

    for (const cancerType of cancerTypes) {
        console.log(`\n📋 Fetching ${cancerType} trials...`);

        try {
            const response = await axios.get('https://clinicaltrials.gov/api/v2/studies', {
                params: {
                    'query.cond': cancerType,
                    'filter.overallStatus': 'RECRUITING',
                    'pageSize': 15,
                    'format': 'json',
                    'fields': 'NCTId,BriefTitle,OverallStatus,Condition,Phase,EligibilityCriteria,EnrollmentCount,LeadSponsorName'
                },
                timeout: 30000
            });

            if (response.data?.studies) {
                const trials = response.data.studies.map(study => {
                    const protocol = study.protocolSection || {};
                    const identification = protocol.identificationModule || {};
                    const status = protocol.statusModule || {};
                    const conditions = protocol.conditionsModule || {};
                    const design = protocol.designModule || {};
                    const eligibility = protocol.eligibilityModule || {};
                    const sponsors = protocol.sponsorCollaboratorsModule || {};

                    return {
                        nct_id: identification.nctId || 'Unknown',
                        title: identification.briefTitle || 'Unknown Title',
                        status: status.overallStatus || 'Unknown',
                        conditions: conditions.conditions || [cancerType],
                        phase: design.phases?.[0] || 'Unknown',
                        eligibility_criteria: eligibility.eligibilityCriteria || 'Not specified',
                        enrollment: status.enrollmentInfo?.count || 0,
                        sponsor: sponsors.leadSponsor?.name || 'Unknown',
                        cancer_category: cancerType
                    };
                });

                allTrials.push(...trials);
                console.log(`  ✅ Added ${trials.length} ${cancerType} trials`);
            }

            // Respect API limits
            await new Promise(resolve => setTimeout(resolve, 1000));

        } catch (error) {
            console.error(`  ❌ Error fetching ${cancerType}:`, error.message);
        }
    }

    // Save comprehensive dataset
    await fs.mkdir('data', { recursive: true });
    await fs.writeFile('data/comprehensive_trials.json', JSON.stringify(allTrials, null, 2));

    // Create indices
    const byCategory = {};
    const byPhase = {};

    allTrials.forEach(trial => {
        // By cancer category
        if (!byCategory[trial.cancer_category]) {
            byCategory[trial.cancer_category] = [];
        }
        byCategory[trial.cancer_category].push(trial);

        // By phase
        if (!byPhase[trial.phase]) {
            byPhase[trial.phase] = [];
        }
        byPhase[trial.phase].push(trial);
    });

    await fs.writeFile('data/trials_by_category.json', JSON.stringify(byCategory, null, 2));
    await fs.writeFile('data/trials_by_phase.json', JSON.stringify(byPhase, null, 2));

    console.log(`\n✅ Import complete!`);
    console.log(`📊 Total trials: ${allTrials.length}`);
    console.log(`📈 Cancer types: ${Object.keys(byCategory).length}`);
    console.log(`🔬 Phases: ${Object.keys(byPhase).join(', ')}`);

    // Show summary by category
    console.log('\n📋 Trials by cancer type:');
    Object.entries(byCategory).forEach(([category, trials]) => {
        console.log(`  ${category}: ${trials.length} trials`);
    });

    return allTrials;
}

importMultipleCancers().catch(console.error);