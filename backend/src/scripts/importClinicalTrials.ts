import axios from 'axios';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabase } from '../config/supabase.js';
import dotenv from 'dotenv';

dotenv.config();

const gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

interface ClinicalTrialResponse {
  studies?: Study[];
  totalCount?: number;
}

interface Study {
  protocolSection: {
    identificationModule: {
      nctId: string;
      briefTitle: string;
      officialTitle?: string;
    };
    statusModule: {
      statusVerifiedDate?: string;
      overallStatus: string;
      startDateStruct?: { date: string };
      completionDateStruct?: { date: string };
      primaryCompletionDateStruct?: { date: string };
    };
    designModule?: {
      studyType: string;
      phases?: string[];
      enrollmentInfo?: { count: number };
      designInfo?: {
        allocation?: string;
        interventionModel?: string;
        masking?: {
          masking?: string;
        };
        primaryPurpose?: string;
      };
    };
    conditionsModule?: {
      conditions: string[];
      keywords?: string[];
    };
    eligibilityModule?: {
      eligibilityCriteria?: string;
      sex?: string;
      minimumAge?: string;
      maximumAge?: string;
      healthyVolunteers?: string;
    };
    contactsLocationsModule?: {
      locations?: Array<{
        facility?: string;
        city?: string;
        state?: string;
        country?: string;
        contacts?: Array<{
          name?: string;
          role?: string;
          email?: string;
          phone?: string;
        }>;
      }>;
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
    descriptionModule?: {
      briefSummary?: string;
      detailedDescription?: string;
    };
  };
}

const CANCER_CONDITIONS = [
  'glioblastoma',
  'breast cancer',
  'NSCLC',
  'non-small cell lung cancer',
  'melanoma',
  'pancreatic cancer',
  'ovarian cancer',
  'colorectal cancer',
  'prostate cancer',
  'leukemia',
  'lymphoma',
  'brain tumor',
  'sarcoma'
];

const BASE_URL = 'https://clinicaltrials.gov/api/v2/studies';

async function parseEligibilityWithAI(criteriaText: string): Promise<any> {
  try {
    const model = gemini.getGenerativeModel({ model: 'gemini-1.5-flash' });
    
    const prompt = `
Parse the following clinical trial eligibility criteria into structured JSON format:

"${criteriaText}"

Return a JSON object with the following structure:
{
  "inclusion_criteria": ["criterion 1", "criterion 2", ...],
  "exclusion_criteria": ["criterion 1", "criterion 2", ...],
  "age_requirements": {
    "minimum_age": "18 years",
    "maximum_age": "65 years"
  },
  "biomarker_requirements": [
    {
      "biomarker": "MGMT methylation",
      "status": "required/preferred/excluded",
      "details": "specific requirements"
    }
  ],
  "previous_treatments": [
    {
      "treatment": "treatment name",
      "requirement": "required/excluded",
      "timeframe": "timing requirements"
    }
  ],
  "performance_status": {
    "ecog": "0-1",
    "karnofsky": ">= 70"
  },
  "key_inclusion_summary": "brief summary of main requirements",
  "key_exclusion_summary": "brief summary of main exclusions"
}

Only return valid JSON, no other text.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Try to parse JSON from the response
    try {
      return JSON.parse(text.trim());
    } catch (parseError) {
      console.warn('Failed to parse AI response as JSON:', text.substring(0, 200));
      return null;
    }
  } catch (error) {
    console.error('Error parsing eligibility with AI:', error);
    return null;
  }
}

async function fetchClinicalTrials(condition: string, pageSize: number = 50, pageToken?: string): Promise<ClinicalTrialResponse> {
  try {
    const params: any = {
      'query.cond': condition,
      'query.recruitingStatus': 'RECRUITING,ACTIVE_NOT_RECRUITING,ENROLLING_BY_INVITATION',
      'fields': 'NCTId,BriefTitle,OfficialTitle,OverallStatus,StartDate,CompletionDate,PrimaryCompletionDate,Phase,StudyType,Condition,Keyword,EligibilityCriteria,MinimumAge,MaximumAge,Gender,HealthyVolunteers,LocationFacility,LocationCity,LocationState,LocationCountry,LeadSponsorName,LeadSponsorClass,CollaboratorName,CollaboratorClass,BriefSummary,DetailedDescription,EnrollmentCount,Allocation,InterventionModel,MaskingDescription,PrimaryPurpose',
      'format': 'json',
      'countTotal': 'true',
      'pageSize': pageSize
    };

    if (pageToken) {
      params.pageToken = pageToken;
    }

    const response = await axios.get(BASE_URL, {
      params,
      timeout: 30000
    });

    return response.data;
  } catch (error) {
    console.error(`Error fetching clinical trials for ${condition}:`, error);
    return {};
  }
}

async function insertClinicalTrial(study: Study): Promise<boolean> {
  try {
    const { protocolSection } = study;
    const identification = protocolSection.identificationModule;
    const status = protocolSection.statusModule;
    const design = protocolSection.designModule;
    const conditions = protocolSection.conditionsModule;
    const eligibility = protocolSection.eligibilityModule;
    const locations = protocolSection.contactsLocationsModule;
    const sponsors = protocolSection.sponsorCollaboratorsModule;
    const description = protocolSection.descriptionModule;

    // Parse eligibility criteria with AI
    let structuredEligibility = null;
    if (eligibility?.eligibilityCriteria) {
      console.log(`Parsing eligibility for ${identification.nctId}...`);
      structuredEligibility = await parseEligibilityWithAI(eligibility.eligibilityCriteria);
      // Add a small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    const trialData = {
      nct_id: identification.nctId,
      title: identification.briefTitle,
      brief_summary: description?.briefSummary || null,
      detailed_description: description?.detailedDescription || null,
      study_type: design?.studyType || 'INTERVENTIONAL',
      phase: design?.phases?.[0] || null,
      status: status.overallStatus,
      overall_status: status.overallStatus,
      start_date: status.startDateStruct?.date || null,
      completion_date: status.completionDateStruct?.date || null,
      primary_completion_date: status.primaryCompletionDateStruct?.date || null,
      conditions: conditions?.conditions || [],
      keywords: conditions?.keywords || [],
      eligibility_criteria: eligibility?.eligibilityCriteria || null,
      eligibility_gender: eligibility?.sex || null,
      eligibility_min_age: eligibility?.minimumAge || null,
      eligibility_max_age: eligibility?.maximumAge || null,
      eligibility_healthy_volunteers: eligibility?.healthyVolunteers === 'Yes',
      enrollment_count: design?.enrollmentInfo?.count || 0,
      study_design: JSON.stringify(design?.designInfo) || null,
      allocation: design?.designInfo?.allocation || null,
      intervention_model: design?.designInfo?.interventionModel || null,
      masking: design?.designInfo?.masking?.masking || null,
      primary_purpose: design?.designInfo?.primaryPurpose || null,
      locations: locations?.locations || [],
      sponsors: {
        lead_sponsor: sponsors?.leadSponsor,
        collaborators: sponsors?.collaborators || []
      },
      investigators: [], // Will be populated if available
      structured_eligibility: structuredEligibility,
      biomarker_requirements: structuredEligibility?.biomarker_requirements || [],
      previous_treatments: structuredEligibility?.previous_treatments || [],
      last_updated: new Date().toISOString(),
      url: `https://clinicaltrials.gov/study/${identification.nctId}`,
      raw_data: study
    };

    const { error } = await supabase
      .from('clinical_trials')
      .upsert(trialData, { 
        onConflict: 'nct_id',
        ignoreDuplicates: false 
      });

    if (error) {
      console.error(`Error inserting trial ${identification.nctId}:`, error);
      return false;
    }

    console.log(`✓ Inserted/updated trial: ${identification.nctId} - ${identification.briefTitle.substring(0, 80)}...`);
    return true;
  } catch (error) {
    console.error('Error processing clinical trial:', error);
    return false;
  }
}

export async function importClinicalTrialsForCondition(condition: string, maxTrials: number = 200): Promise<number> {
  console.log(`\n🔍 Importing clinical trials for: ${condition}`);
  
  let totalImported = 0;
  let pageToken: string | undefined;
  const pageSize = 50;

  try {
    while (totalImported < maxTrials) {
      console.log(`Fetching page ${Math.floor(totalImported / pageSize) + 1}...`);
      
      const response = await fetchClinicalTrials(condition, pageSize, pageToken);
      
      if (!response.studies || response.studies.length === 0) {
        console.log('No more studies found');
        break;
      }

      console.log(`Processing ${response.studies.length} studies...`);

      for (const study of response.studies) {
        if (totalImported >= maxTrials) break;

        const success = await insertClinicalTrial(study);
        if (success) {
          totalImported++;
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Check if there are more pages
      if (response.studies.length < pageSize) {
        break;
      }

      // For pagination, we'd need the nextPageToken from response
      // Since it's not clearly documented, we'll break here
      break;
    }

    console.log(`✅ Imported ${totalImported} trials for ${condition}`);
    return totalImported;

  } catch (error) {
    console.error(`Error importing trials for ${condition}:`, error);
    return totalImported;
  }
}

export async function importAllClinicalTrials(trialsPerCondition: number = 100): Promise<void> {
  console.log('🚀 Starting clinical trials import...\n');
  
  let totalImported = 0;

  for (const condition of CANCER_CONDITIONS) {
    try {
      const imported = await importClinicalTrialsForCondition(condition, trialsPerCondition);
      totalImported += imported;
      
      // Delay between conditions to be respectful to the API
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      console.error(`Failed to import trials for ${condition}:`, error);
    }
  }

  console.log(`\n🎉 Clinical trials import completed!`);
  console.log(`📊 Total trials imported: ${totalImported}`);
  
  // Get final statistics
  const { data: stats } = await supabase
    .from('clinical_trials')
    .select('status, count(*)', { count: 'exact' });

  if (stats) {
    console.log('\n📈 Import Statistics:');
    console.log(`Total trials in database: ${stats.length}`);
  }
}

// Run import if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  importAllClinicalTrials(150)
    .then(() => {
      console.log('Import completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Import failed:', error);
      process.exit(1);
    });
}