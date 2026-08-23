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
    };
    conditionsModule?: {
      conditions?: string[];
    };
    designModule?: {
      phases?: string[];
      studyType?: string;
    };
    eligibilityModule?: {
      eligibilityCriteria?: string;
      minimumAge?: string;
      maximumAge?: string;
      sex?: string;
    };
    descriptionModule?: {
      briefSummary?: string;
      detailedDescription?: string;
    };
    sponsorCollaboratorsModule?: {
      leadSponsor?: {
        name: string;
      };
    };
  };
}

async function fetchAndImportTrials() {
  console.log('🚀 Quick Trial Import - Fetching Real Data from ClinicalTrials.gov');
  console.log('=================================================================');

  try {
    // Multiple queries to get diverse trials
    const queries = [
      'cancer',
      'breast cancer',
      'lung cancer',
      'diabetes',
      'alzheimer',
      'heart disease',
      'immunotherapy',
      'lymphoma',
      'glioblastoma',
      'prostate cancer'
    ];

    let totalImported = 0;
    let totalErrors = 0;

    for (const query of queries) {
      console.log(`\n📡 Fetching trials for: ${query}`);

      try {
        const response = await axios.get('https://clinicaltrials.gov/api/v2/studies', {
          params: {
            'query.cond': query,
            'filter.overallStatus': 'RECRUITING',
            pageSize: 50,
            format: 'json'
          },
          timeout: 30000,
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'CLARA-Clinical-Trial-Matcher/1.0'
          }
        });

        const studies = response.data.studies || [];
        console.log(`   Found ${studies.length} studies`);

        for (const study of studies) {
          try {
            const trialData = transformStudyToDbFormat(study);
            await saveTrialToDatabase(trialData);
            totalImported++;

            if (totalImported % 10 === 0) {
              process.stdout.write(`\r   Imported: ${totalImported}`);
            }
          } catch (error) {
            totalErrors++;
            console.error(`\n   Error importing ${study.protocolSection?.identificationModule?.nctId}:`, error.message);
          }
        }

        console.log(`\n   ✅ Imported ${studies.length} trials for ${query}`);

        // Rate limiting - be respectful to the API
        await new Promise(resolve => setTimeout(resolve, 1000));

      } catch (error) {
        console.error(`   ❌ Error fetching ${query}:`, error.message);
        totalErrors++;
      }
    }

    console.log('\n🎉 Import Summary');
    console.log('================');
    console.log(`Total imported: ${totalImported}`);
    console.log(`Total errors: ${totalErrors}`);

    // Check final database count
    const { count } = await supabaseAdmin
      .from('clinical_trials')
      .select('*', { count: 'exact', head: true });

    console.log(`Database now contains: ${count || 0} trials`);

  } catch (error) {
    console.error('❌ Import failed:', error);
    process.exit(1);
  }
}

function transformStudyToDbFormat(study: ClinicalTrialAPI) {
  const protocol = study.protocolSection;
  const identification = protocol.identificationModule;
  const status = protocol.statusModule;
  const conditions = protocol.conditionsModule?.conditions || [];
  const phases = protocol.designModule?.phases || [];
  const phase = phases.length > 0 ? phases.join(', ') : 'Not Specified';

  return {
    nct_id: identification.nctId,
    title: identification.briefTitle,
    official_title: identification.officialTitle || '',
    status: normalizeStatus(status.overallStatus),
    conditions: JSON.stringify(conditions),
    keywords: JSON.stringify([]),
    interventions: JSON.stringify([]),
    study_arms: JSON.stringify([]),
    eligibility_criteria: protocol.eligibilityModule?.eligibilityCriteria || '',
    structured_criteria: JSON.stringify({
      minimumAge: protocol.eligibilityModule?.minimumAge,
      maximumAge: protocol.eligibilityModule?.maximumAge,
      sex: protocol.eligibilityModule?.sex,
      healthyVolunteers: 'No'
    }),
    locations: JSON.stringify([]),
    sponsors: JSON.stringify([{
      name: protocol.sponsorCollaboratorsModule?.leadSponsor?.name || 'Unknown',
      type: 'lead'
    }]),
    study_type: protocol.designModule?.studyType || 'INTERVENTIONAL',
    phase,
    enrollment: 0,
    enrollment_type: 'Estimated',
    design_info: JSON.stringify({}),
    primary_outcomes: JSON.stringify([]),
    secondary_outcomes: JSON.stringify([]),
    brief_summary: protocol.descriptionModule?.briefSummary || '',
    detailed_description: protocol.descriptionModule?.detailedDescription || '',
    start_date: null,
    completion_date: null,
    last_update_posted: null,
    first_posted: null,
    results_first_posted: null,
    disposition_first_posted: null,
    last_updated: new Date().toISOString(),
    references: JSON.stringify({}),
    study_docs: JSON.stringify([]),
    external_url: `https://clinicaltrials.gov/study/${identification.nctId}`,
    created_at: new Date().toISOString()
  };
}

function normalizeStatus(status: string): string {
  const statusMap: Record<string, string> = {
    'RECRUITING': 'RECRUITING',
    'NOT_YET_RECRUITING': 'NOT_YET_RECRUITING',
    'ACTIVE_NOT_RECRUITING': 'ACTIVE_NOT_RECRUITING',
    'ENROLLING_BY_INVITATION': 'ENROLLING_BY_INVITATION',
    'COMPLETED': 'COMPLETED',
    'SUSPENDED': 'SUSPENDED',
    'TERMINATED': 'TERMINATED',
    'WITHDRAWN': 'WITHDRAWN',
    'UNKNOWN': 'UNKNOWN'
  };

  return statusMap[status.toUpperCase()] || 'UNKNOWN';
}

async function saveTrialToDatabase(trialData: any): Promise<void> {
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

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  fetchAndImportTrials();
}

export { fetchAndImportTrials };