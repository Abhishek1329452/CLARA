import axios from 'axios';
import { promises as fs } from 'fs';
import path from 'path';
/**
 * Simple data import that fetches real clinical trials and stores them locally
 * This works without requiring database setup first
 */
class SimpleDataImporter {
    async importClinicalTrials() {
        try {
            console.log('🚀 Starting simple clinical trials import...');
            // Create data directory
            const dataDir = path.join(process.cwd(), 'data');
            await fs.mkdir(dataDir, { recursive: true });
            const cancerTypes = [
                'glioblastoma',
                'breast cancer',
                'lung cancer',
                'melanoma',
                'prostate cancer'
            ];
            const allTrials = [];
            for (const cancerType of cancerTypes) {
                console.log(`📋 Fetching ${cancerType} trials...`);
                const params = {
                    format: 'json',
                    countTotal: 'true',
                    pageSize: 20, // Get 20 trials per cancer type
                    'query.cond': cancerType,
                    'filter.overallStatus': 'RECRUITING',
                    fields: [
                        'NCTId',
                        'BriefTitle',
                        'OfficialTitle',
                        'OverallStatus',
                        'Phase',
                        'StudyType',
                        'Condition',
                        'EligibilityCriteria',
                        'EnrollmentCount',
                        'LeadSponsorName',
                        'LocationFacility',
                        'LocationCity',
                        'LocationState',
                        'LocationCountry'
                    ].join(',')
                };
                try {
                    const response = await axios.get('https://clinicaltrials.gov/api/v2/studies', {
                        params,
                        timeout: 30000
                    });
                    if (response.data?.studies) {
                        const trials = response.data.studies.map((study) => {
                            const protocolSection = study.protocolSection || {};
                            const identificationModule = protocolSection.identificationModule || {};
                            const statusModule = protocolSection.statusModule || {};
                            const designModule = protocolSection.designModule || {};
                            const eligibilityModule = protocolSection.eligibilityModule || {};
                            const sponsorCollaboratorsModule = protocolSection.sponsorCollaboratorsModule || {};
                            const contactsLocationsModule = protocolSection.contactsLocationsModule || {};
                            return {
                                nct_id: identificationModule.nctId || 'Unknown',
                                title: identificationModule.briefTitle || identificationModule.officialTitle || 'Unknown Title',
                                status: statusModule.overallStatus || 'Unknown',
                                conditions: protocolSection.conditionsModule?.conditions || [cancerType],
                                phase: designModule.phases?.[0] || 'Unknown',
                                eligibility_criteria: eligibilityModule.eligibilityCriteria || 'Not specified',
                                study_type: designModule.studyType || 'Unknown',
                                enrollment: statusModule.enrollmentInfo?.count || 0,
                                sponsors: [sponsorCollaboratorsModule.leadSponsor?.name || 'Unknown'].filter(Boolean),
                                locations: contactsLocationsModule.locations || []
                            };
                        });
                        allTrials.push(...trials);
                        console.log(`  ✅ Found ${trials.length} ${cancerType} trials`);
                    }
                    else {
                        console.log(`  ⚠️ No trials found for ${cancerType}`);
                    }
                    // Add delay to respect API limits
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                catch (error) {
                    console.error(`  ❌ Error fetching ${cancerType} trials:`, error.message);
                }
            }
            // Save all trials to JSON file
            const trialsFile = path.join(dataDir, 'clinical_trials.json');
            await fs.writeFile(trialsFile, JSON.stringify(allTrials, null, 2));
            console.log(`\n✅ Import complete!`);
            console.log(`📊 Total trials imported: ${allTrials.length}`);
            console.log(`💾 Data saved to: ${trialsFile}`);
            // Create a simple search index
            await this.createSearchIndex(allTrials, dataDir);
            // Show some examples
            this.showTrialExamples(allTrials);
        }
        catch (error) {
            console.error('❌ Import failed:', error);
            throw error;
        }
    }
    async createSearchIndex(trials, dataDir) {
        console.log('\n📇 Creating search index...');
        // Create searchable index by condition
        const indexByCondition = {};
        const indexByPhase = {};
        trials.forEach(trial => {
            // Index by conditions
            trial.conditions.forEach(condition => {
                const key = condition.toLowerCase();
                if (!indexByCondition[key])
                    indexByCondition[key] = [];
                indexByCondition[key].push(trial);
            });
            // Index by phase
            const phase = trial.phase.toLowerCase();
            if (!indexByPhase[phase])
                indexByPhase[phase] = [];
            indexByPhase[phase].push(trial);
        });
        // Save indices
        await fs.writeFile(path.join(dataDir, 'trials_by_condition.json'), JSON.stringify(indexByCondition, null, 2));
        await fs.writeFile(path.join(dataDir, 'trials_by_phase.json'), JSON.stringify(indexByPhase, null, 2));
        console.log('✅ Search index created');
    }
    showTrialExamples(trials) {
        console.log('\n📋 Sample Clinical Trials:');
        console.log('='.repeat(50));
        trials.slice(0, 3).forEach((trial, index) => {
            console.log(`\n${index + 1}. ${trial.title}`);
            console.log(`   NCT ID: ${trial.nct_id}`);
            console.log(`   Status: ${trial.status}`);
            console.log(`   Phase: ${trial.phase}`);
            console.log(`   Conditions: ${trial.conditions.slice(0, 2).join(', ')}`);
            console.log(`   Enrollment: ${trial.enrollment}`);
        });
    }
    async searchTrials(query) {
        try {
            const dataDir = path.join(process.cwd(), 'data');
            const trialsFile = path.join(dataDir, 'clinical_trials.json');
            // Check if data exists
            try {
                await fs.access(trialsFile);
            }
            catch {
                console.log('❌ No trial data found. Run import first.');
                return [];
            }
            const trialsData = await fs.readFile(trialsFile, 'utf-8');
            const trials = JSON.parse(trialsData);
            const searchTerm = query.toLowerCase();
            const results = trials.filter(trial => trial.title.toLowerCase().includes(searchTerm) ||
                trial.conditions.some(condition => condition.toLowerCase().includes(searchTerm)) ||
                trial.nct_id.toLowerCase().includes(searchTerm));
            return results;
        }
        catch (error) {
            console.error('Search failed:', error);
            return [];
        }
    }
    async getTrialStats() {
        try {
            const dataDir = path.join(process.cwd(), 'data');
            const trialsFile = path.join(dataDir, 'clinical_trials.json');
            const trialsData = await fs.readFile(trialsFile, 'utf-8');
            const trials = JSON.parse(trialsData);
            const stats = {
                total_trials: trials.length,
                by_status: this.groupBy(trials, 'status'),
                by_phase: this.groupBy(trials, 'phase'),
                by_condition: this.groupBy(trials, trial => trial.conditions[0] || 'Unknown'),
                recruiting_trials: trials.filter(t => t.status === 'RECRUITING').length
            };
            return stats;
        }
        catch (error) {
            console.error('Stats failed:', error);
            return null;
        }
    }
    groupBy(array, keyFunc) {
        const result = {};
        array.forEach(item => {
            const key = typeof keyFunc === 'string' ? item[keyFunc] : keyFunc(item);
            result[key] = (result[key] || 0) + 1;
        });
        return result;
    }
}
// CLI interface
async function main() {
    const importer = new SimpleDataImporter();
    const command = process.argv[2];
    switch (command) {
        case 'import':
            await importer.importClinicalTrials();
            break;
        case 'search':
            const query = process.argv[3];
            if (!query) {
                console.log('Usage: npm run simple-import search "cancer type"');
                return;
            }
            const results = await importer.searchTrials(query);
            console.log(`\n🔍 Found ${results.length} trials for "${query}":`);
            results.slice(0, 5).forEach((trial, i) => {
                console.log(`${i + 1}. ${trial.title} (${trial.nct_id})`);
            });
            break;
        case 'stats':
            const stats = await importer.getTrialStats();
            if (stats) {
                console.log('\n📊 Clinical Trials Statistics:');
                console.log(`Total trials: ${stats.total_trials}`);
                console.log(`Recruiting: ${stats.recruiting_trials}`);
                console.log('\nBy Phase:');
                Object.entries(stats.by_phase).forEach(([phase, count]) => {
                    console.log(`  ${phase}: ${count}`);
                });
                console.log('\nBy Condition:');
                Object.entries(stats.by_condition).slice(0, 5).forEach(([condition, count]) => {
                    console.log(`  ${condition}: ${count}`);
                });
            }
            break;
        default:
            console.log(`
🚀 CLARA Simple Data Import Tool

Commands:
  npm run simple-import import    # Import clinical trials data
  npm run simple-import search "melanoma"   # Search for trials
  npm run simple-import stats     # Show data statistics
      `);
    }
}
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(console.error);
}
export { SimpleDataImporter };
