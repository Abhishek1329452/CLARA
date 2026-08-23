#!/usr/bin/env tsx

import axios from 'axios';
import { supabaseAdmin } from '../services/supabaseAdmin.js';

interface ClinicalTrialAPI {
  protocolSection: {
    identificationModule: {
      nctId: string;
      briefTitle: string;
      officialTitle?: string;
    };
    statusModule: {
      overallStatus: string;
      lastUpdateSubmitted?: string;
      enrollmentInfo?: {
        count?: number;
        type?: string;
      };
    };
    conditionsModule?: {
      conditions?: string[];
      keywords?: string[];
    };
    designModule?: {
      phases?: string[];
      studyType?: string;
      designInfo?: {
        allocation?: string;
        interventionModel?: string;
        primaryPurpose?: string;
        masking?: string;
      };
    };
    eligibilityModule?: {
      eligibilityCriteria?: string;
      minimumAge?: string;
      maximumAge?: string;
      sex?: string;
      healthyVolunteers?: string;
    };
    descriptionModule?: {
      briefSummary?: string;
      detailedDescription?: string;
    };
    sponsorCollaboratorsModule?: {
      leadSponsor?: {
        name: string;
        class?: string;
      };
      collaborators?: Array<{
        name: string;
        class?: string;
      }>;
    };
    contactsLocationsModule?: {
      locations?: Array<{
        facility: string;
        city: string;
        state?: string;
        country: string;
        status?: string;
        contacts?: Array<{
          name?: string;
          role?: string;
          phone?: string;
          email?: string;
        }>;
      }>;
    };
    armsInterventionsModule?: {
      interventions?: Array<{
        type: string;
        name: string;
        description?: string;
      }>;
      armGroups?: Array<{
        label: string;
        type: string;
        description?: string;
      }>;
    };
    outcomesModule?: {
      primaryOutcomes?: Array<{
        measure: string;
        description?: string;
        timeFrame?: string;
      }>;
      secondaryOutcomes?: Array<{
        measure: string;
        description?: string;
        timeFrame?: string;
      }>;
    };
  };
}

export class FreshClaraImport {
  private readonly API_BASE = 'https://clinicaltrials.gov/api/v2';
  private readonly DELAY_MS = 1000;

  // Comprehensive conditions for each category
  private readonly ONCOLOGY_CONDITIONS = [
    'cancer', 'carcinoma', 'sarcoma', 'lymphoma', 'leukemia', 'melanoma',
    'glioblastoma', 'glioma', 'brain tumor', 'breast cancer', 'lung cancer',
    'colorectal cancer', 'prostate cancer', 'ovarian cancer', 'pancreatic cancer',
    'liver cancer', 'kidney cancer', 'bladder cancer', 'stomach cancer',
    'neoplasm', 'oncology', 'malignancy', 'tumor', 'metastatic',
    'adenocarcinoma', 'squamous cell carcinoma', 'non-hodgkin lymphoma',
    'hodgkin lymphoma', 'myeloma', 'acute leukemia', 'chronic leukemia'
  ];

  private readonly NEUROLOGY_CONDITIONS = [
    'alzheimer', 'dementia', 'parkinson', 'multiple sclerosis', 'epilepsy',
    'stroke', 'brain injury', 'neurological', 'cognitive impairment',
    'seizure', 'migraine', 'headache', 'neuropathy', 'neurodegenerative',
    'huntington', 'als', 'amyotrophic lateral sclerosis', 'cerebral palsy',
    'traumatic brain injury', 'spinal cord injury', 'guillain-barre',
    'myasthenia gravis', 'dystonia', 'essential tremor', 'brain disorder'
  ];

  async startFresh(): Promise<void> {
    console.log('🚀 CLARA Fresh Start - Comprehensive Clinical Trials Import');
    console.log('========================================================');

    // Step 1: Clear existing data
    await this.clearDatabase();

    // Step 2: Import comprehensive trials
    let totalImported = 0;

    console.log('\n📋 Importing 100+ ONCOLOGY trials...');
    const oncologyCount = await this.importCategoryComprehensive('oncology', this.ONCOLOGY_CONDITIONS, 150);
    totalImported += oncologyCount;

    console.log('\n🧠 Importing 100+ NEUROLOGY trials...');
    const neurologyCount = await this.importCategoryComprehensive('neurology', this.NEUROLOGY_CONDITIONS, 150);
    totalImported += neurologyCount;

    // Step 3: Verify and report
    await this.verifyImport(totalImported);
  }

  private async clearDatabase(): Promise<void> {
    console.log('🗑️  Clearing existing trials...');

    try {
      const { error } = await supabaseAdmin
        .from('clinical_trials')
        .delete()
        .neq('nct_id', 'IMPOSSIBLE_ID'); // Delete all

      if (error) {
        console.error('Error clearing database:', error);
      } else {
        console.log('✅ Database cleared');
      }
    } catch (error) {
      console.error('Clear failed:', error);
    }
  }

  private async importCategoryComprehensive(
    category: string,
    conditions: string[],
    targetCount: number
  ): Promise<number> {
    let totalImported = 0;
    const seenNctIds = new Set<string>();

    for (const condition of conditions) {
      if (totalImported >= targetCount) break;

      try {
        console.log(`  📡 Fetching ${condition} trials...`);

        const response = await axios.get(`${this.API_BASE}/studies`, {
          params: {
            'query.cond': condition,
            pageSize: 100, // Get max per request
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

        let imported = 0;
        for (const study of studies) {
          if (totalImported >= targetCount) break;

          const nctId = study.protocolSection?.identificationModule?.nctId;
          if (!nctId || seenNctIds.has(nctId)) continue; // Skip duplicates

          try {
            const trialData = this.transformToComprehensiveFormat(study, category);
            await this.saveToDatabase(trialData);

            seenNctIds.add(nctId);
            totalImported++;
            imported++;

            if (totalImported % 25 === 0) {
              process.stdout.write(`\r    Progress: ${totalImported}/${targetCount}`);
            }
          } catch (error) {
            if (!error.message?.includes('duplicate key')) {
              console.error(`\n    Error importing ${nctId}:`, error.message);
            }
          }
        }

        console.log(`\n    ✅ ${condition}: ${imported} new trials`);
        await new Promise(resolve => setTimeout(resolve, this.DELAY_MS));

      } catch (error) {
        console.error(`    ❌ Error fetching ${condition}:`, error.message);
      }
    }

    return totalImported;
  }

  private transformToComprehensiveFormat(study: ClinicalTrialAPI, category: string) {
    const protocol = study.protocolSection;
    const identification = protocol.identificationModule;
    const status = protocol.statusModule;
    const conditions = protocol.conditionsModule?.conditions || [];
    const keywords = protocol.conditionsModule?.keywords || [];
    const phases = protocol.designModule?.phases || [];
    const locations = protocol.contactsLocationsModule?.locations || [];
    const interventions = protocol.armsInterventionsModule?.interventions || [];
    const armGroups = protocol.armsInterventionsModule?.armGroups || [];
    const primaryOutcomes = protocol.outcomesModule?.primaryOutcomes || [];
    const secondaryOutcomes = protocol.outcomesModule?.secondaryOutcomes || [];

    // Extract sponsors
    const sponsors = [];
    if (protocol.sponsorCollaboratorsModule?.leadSponsor) {
      sponsors.push({
        name: protocol.sponsorCollaboratorsModule.leadSponsor.name,
        type: 'lead',
        class: protocol.sponsorCollaboratorsModule.leadSponsor.class || 'Unknown'
      });
    }
    if (protocol.sponsorCollaboratorsModule?.collaborators) {
      protocol.sponsorCollaboratorsModule.collaborators.forEach(collab => {
        sponsors.push({
          name: collab.name,
          type: 'collaborator',
          class: collab.class || 'Unknown'
        });
      });
    }

    return {
      nct_id: identification.nctId,
      title: identification.briefTitle,
      official_title: identification.officialTitle || null,
      brief_summary: protocol.descriptionModule?.briefSummary || null,
      detailed_description: protocol.descriptionModule?.detailedDescription || null,
      status: this.normalizeStatus(status.overallStatus),
      conditions: JSON.stringify(conditions),
      keywords: JSON.stringify(keywords),
      phase: phases.length > 0 ? phases.join(', ') : null,
      study_type: protocol.designModule?.studyType || 'INTERVENTIONAL',
      eligibility_criteria: protocol.eligibilityModule?.eligibilityCriteria || null,
      locations: JSON.stringify(locations),
      sponsors: JSON.stringify(sponsors),
      interventions: JSON.stringify(interventions),
      study_arms: JSON.stringify(armGroups),
      primary_outcomes: JSON.stringify(primaryOutcomes),
      secondary_outcomes: JSON.stringify(secondaryOutcomes),
      enrollment: status.enrollmentInfo?.count || 0,
      enrollment_type: status.enrollmentInfo?.type || 'Estimated',

      // Store category and other data in structured_criteria for compatibility
      structured_criteria: JSON.stringify({
        category: category,
        minimumAge: protocol.eligibilityModule?.minimumAge,
        maximumAge: protocol.eligibilityModule?.maximumAge,
        sex: protocol.eligibilityModule?.sex,
        healthyVolunteers: protocol.eligibilityModule?.healthyVolunteers,
        briefSummary: protocol.descriptionModule?.briefSummary,
        allocation: protocol.designModule?.designInfo?.allocation,
        interventionModel: protocol.designModule?.designInfo?.interventionModel,
        primaryPurpose: protocol.designModule?.designInfo?.primaryPurpose,
        masking: protocol.designModule?.designInfo?.masking
      }),

      design_info: JSON.stringify(protocol.designModule?.designInfo || {}),
      external_url: `https://clinicaltrials.gov/study/${identification.nctId}`,
      url: `https://clinicaltrials.gov/study/${identification.nctId}`,
      last_updated: new Date().toISOString(),
      created_at: new Date().toISOString()
    };
  }

  private normalizeStatus(status: string): string {
    const statusMap: Record<string, string> = {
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

  private async saveToDatabase(trialData: any): Promise<void> {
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

  private async verifyImport(expectedTotal: number): Promise<void> {
    console.log('\n🔍 Verifying comprehensive import...');

    try {
      const { data: allTrials, error } = await supabaseAdmin
        .from('clinical_trials')
        .select('nct_id, title, structured_criteria, status');

      if (error) throw error;

      let oncologyCount = 0;
      let neurologyCount = 0;
      let recruitingCount = 0;

      allTrials?.forEach(trial => {
        try {
          const criteria = typeof trial.structured_criteria === 'string'
            ? JSON.parse(trial.structured_criteria)
            : trial.structured_criteria;

          if (criteria?.category === 'oncology') oncologyCount++;
          if (criteria?.category === 'neurology') neurologyCount++;
          if (trial.status === 'RECRUITING') recruitingCount++;
        } catch (e) {
          // Skip parsing errors
        }
      });

      console.log('\n🎉 COMPREHENSIVE IMPORT COMPLETE!');
      console.log('================================');
      console.log(`📊 Total trials: ${allTrials?.length || 0}`);
      console.log(`🎗️  Oncology trials: ${oncologyCount}`);
      console.log(`🧠 Neurology trials: ${neurologyCount}`);
      console.log(`🟢 Recruiting trials: ${recruitingCount}`);

      if (allTrials && allTrials.length >= 200) {
        console.log('\n✅ SUCCESS: 200+ trials imported!');
        console.log('Your CLARA database now contains comprehensive clinical trials data');
        console.log('for oncology and neurology with full details - no external redirects needed!');
      } else {
        console.log(`\n⚠️  Imported ${allTrials?.length || 0} trials (target was 300+)`);
        console.log('Consider running the import again to get more trials.');
      }

      // Show sample from each category
      console.log('\n📋 Sample Oncology Trials:');
      allTrials?.filter(trial => {
        const criteria = typeof trial.structured_criteria === 'string'
          ? JSON.parse(trial.structured_criteria || '{}')
          : trial.structured_criteria || {};
        return criteria.category === 'oncology';
      }).slice(0, 3).forEach(trial => {
        console.log(`  ${trial.nct_id}: ${trial.title.substring(0, 60)}...`);
      });

      console.log('\n🧠 Sample Neurology Trials:');
      allTrials?.filter(trial => {
        const criteria = typeof trial.structured_criteria === 'string'
          ? JSON.parse(trial.structured_criteria || '{}')
          : trial.structured_criteria || {};
        return criteria.category === 'neurology';
      }).slice(0, 3).forEach(trial => {
        console.log(`  ${trial.nct_id}: ${trial.title.substring(0, 60)}...`);
      });

    } catch (error) {
      console.error('Verification failed:', error);
    }
  }
}

// Main execution
async function main() {
  const importer = new FreshClaraImport();
  try {
    await importer.startFresh();
  } catch (error) {
    console.error('❌ Fresh start failed:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}