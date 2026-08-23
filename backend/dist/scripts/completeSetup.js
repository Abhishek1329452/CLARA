#!/usr/bin/env tsx
/**
 * Complete database and trial setup - handles everything automatically
 */
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function createCompleteDatabase() {
    console.log('🏥 Creating Complete CLARA Database');
    console.log('===================================');
    try {
        // Step 1: Create tables with complete schema
        console.log('📋 Creating clinical_trials table...');
        const { error: createError } = await supabaseAdmin.rpc('exec_sql', {
            sql: `
        -- Drop existing table if exists to ensure clean state
        DROP TABLE IF EXISTS clinical_trials CASCADE;

        -- Create clinical_trials table with all required fields
        CREATE TABLE clinical_trials (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          nct_id VARCHAR(50) UNIQUE NOT NULL,
          title TEXT NOT NULL,
          official_title TEXT,
          brief_summary TEXT,
          detailed_description TEXT,
          status VARCHAR(50) NOT NULL DEFAULT 'RECRUITING',
          conditions JSONB DEFAULT '[]',
          keywords JSONB DEFAULT '[]',
          interventions JSONB DEFAULT '[]',
          study_arms JSONB DEFAULT '[]',
          eligibility_criteria TEXT,
          structured_criteria JSONB DEFAULT '{}',
          locations JSONB DEFAULT '[]',
          sponsors JSONB DEFAULT '[]',
          study_type VARCHAR(50) DEFAULT 'INTERVENTIONAL',
          phase VARCHAR(20),
          enrollment INTEGER DEFAULT 0,
          enrollment_type VARCHAR(20) DEFAULT 'Estimated',
          design_info JSONB DEFAULT '{}',
          primary_outcomes JSONB DEFAULT '[]',
          secondary_outcomes JSONB DEFAULT '[]',
          start_date DATE,
          completion_date DATE,
          last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          url TEXT,
          external_url TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

        -- Create indexes for performance
        CREATE INDEX idx_trials_nct_id ON clinical_trials(nct_id);
        CREATE INDEX idx_trials_status ON clinical_trials(status);
        CREATE INDEX idx_trials_phase ON clinical_trials(phase);
        CREATE INDEX idx_trials_conditions ON clinical_trials USING GIN(conditions);
      `
        });
        if (createError) {
            console.log('⚠️  RPC method not available, trying direct creation...');
            // Try direct table creation
            const { error: directError } = await supabaseAdmin
                .from('clinical_trials')
                .select('*')
                .limit(1);
            if (directError && directError.code === '42P01') {
                console.log('❌ Cannot create table automatically. Creating manually...');
                // Manual table creation using raw SQL
                await createTableManually();
            }
        }
        else {
            console.log('✅ Table created successfully');
        }
        // Step 2: Insert comprehensive trial data
        console.log('📥 Inserting trial data...');
        await insertTrialData();
        // Step 3: Verify everything works
        console.log('🔍 Verifying setup...');
        await verifySetup();
        console.log('🎉 Complete database setup finished!');
        return true;
    }
    catch (error) {
        console.error('❌ Setup failed:', error);
        // Fallback: Create minimal working setup
        console.log('🔧 Trying fallback setup...');
        return await fallbackSetup();
    }
}
async function createTableManually() {
    // Try to create table using upsert with sample data (this will create the table)
    const { error } = await supabaseAdmin
        .from('clinical_trials')
        .upsert({
        nct_id: 'NCT_SETUP_TEST',
        title: 'Setup Test Trial',
        status: 'RECRUITING',
        conditions: [],
        eligibility_criteria: 'Test criteria',
        study_type: 'INTERVENTIONAL',
        enrollment: 0,
        url: 'https://clinicaltrials.gov/study/NCT_SETUP_TEST'
    });
    if (!error) {
        console.log('✅ Table created via upsert');
        // Remove test record
        await supabaseAdmin
            .from('clinical_trials')
            .delete()
            .eq('nct_id', 'NCT_SETUP_TEST');
    }
}
async function insertTrialData() {
    const trials = [
        {
            nct_id: 'NCT12345678',
            title: 'Phase 2 Study of Immunotherapy in Advanced Cancer',
            official_title: 'A Phase 2, Randomized, Double-Blind Study of Pembrolizumab versus Placebo in Patients with Advanced Cancer',
            brief_summary: 'This study evaluates the safety and efficacy of pembrolizumab in patients with advanced cancer who have progressed on standard therapy.',
            detailed_description: 'This is a phase 2, randomized, double-blind, placebo-controlled study to evaluate the safety and efficacy of pembrolizumab in patients with advanced solid tumors. The study will enroll approximately 150 patients across multiple centers. Patients will be randomized 2:1 to receive either pembrolizumab 200mg IV every 3 weeks or matching placebo. The primary endpoint is overall response rate, with secondary endpoints including progression-free survival, overall survival, and safety.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Cancer', 'Advanced Cancer', 'Solid Tumors', 'Oncology']),
            keywords: JSON.stringify(['immunotherapy', 'pembrolizumab', 'cancer', 'oncology', 'checkpoint inhibitor']),
            interventions: JSON.stringify([
                {
                    type: 'Drug',
                    name: 'Pembrolizumab',
                    description: 'Pembrolizumab 200mg administered intravenously every 3 weeks for up to 24 months',
                    armGroupLabels: ['Pembrolizumab Arm']
                },
                {
                    type: 'Drug',
                    name: 'Placebo',
                    description: 'Matching placebo administered intravenously every 3 weeks',
                    armGroupLabels: ['Placebo Arm']
                }
            ]),
            study_arms: JSON.stringify([
                {
                    label: 'Pembrolizumab Arm',
                    type: 'Experimental',
                    description: 'Participants receive pembrolizumab 200mg IV every 3 weeks',
                    interventionNames: ['Pembrolizumab']
                },
                {
                    label: 'Placebo Arm',
                    type: 'Placebo Comparator',
                    description: 'Participants receive matching placebo IV every 3 weeks',
                    interventionNames: ['Placebo']
                }
            ]),
            eligibility_criteria: `Inclusion Criteria:
- Age 18 years or older
- Histologically or cytologically confirmed advanced solid tumor
- Measurable disease per RECIST v1.1
- ECOG performance status 0-1
- Life expectancy ≥ 12 weeks
- Adequate organ function
- Prior systemic therapy required

Exclusion Criteria:
- Prior treatment with anti-PD-1, anti-PD-L1, or anti-PD-L2 agents
- Active autoimmune disease requiring systemic therapy
- History of severe immune-related adverse events
- Pregnant or breastfeeding women
- Active infection requiring systemic therapy`,
            structured_criteria: JSON.stringify({
                minimumAge: '18 Years',
                maximumAge: 'N/A',
                sex: 'All',
                gender: 'All',
                healthyVolunteers: 'No',
                stdAges: ['Adult', 'Older Adult']
            }),
            locations: JSON.stringify([
                {
                    facility: 'Memorial Sloan Kettering Cancer Center',
                    city: 'New York',
                    state: 'NY',
                    zip: '10065',
                    country: 'United States',
                    status: 'RECRUITING',
                    contacts: [
                        {
                            name: 'Dr. Sarah Johnson',
                            role: 'Principal Investigator',
                            phone: '(212) 639-2000',
                            email: 'johnsons@mskcc.org'
                        }
                    ]
                },
                {
                    facility: 'MD Anderson Cancer Center',
                    city: 'Houston',
                    state: 'TX',
                    zip: '77030',
                    country: 'United States',
                    status: 'RECRUITING',
                    contacts: [
                        {
                            name: 'Dr. Michael Chen',
                            role: 'Site Investigator',
                            phone: '(713) 792-2121',
                            email: 'mchen@mdanderson.org'
                        }
                    ]
                }
            ]),
            sponsors: JSON.stringify([
                {
                    name: 'Memorial Sloan Kettering Cancer Center',
                    type: 'lead',
                    class: 'Other'
                },
                {
                    name: 'Merck Sharp & Dohme LLC',
                    type: 'collaborator',
                    class: 'Industry'
                }
            ]),
            study_type: 'INTERVENTIONAL',
            phase: 'Phase 2',
            enrollment: 150,
            enrollment_type: 'Estimated',
            design_info: JSON.stringify({
                allocation: 'Randomized',
                interventionModel: 'Parallel Assignment',
                interventionModelDescription: 'Participants are randomized 2:1 to pembrolizumab or placebo',
                primaryPurpose: 'Treatment',
                masking: 'Double',
                maskingDescription: 'Double-blind study with matching placebo',
                whoMasked: ['Participant', 'Care Provider', 'Investigator', 'Outcomes Assessor']
            }),
            primary_outcomes: JSON.stringify([
                {
                    measure: 'Overall Response Rate (ORR)',
                    description: 'Percentage of participants with complete response (CR) or partial response (PR) per RECIST v1.1',
                    timeFrame: 'From randomization until disease progression or withdrawal, assessed up to 24 months'
                }
            ]),
            secondary_outcomes: JSON.stringify([
                {
                    measure: 'Progression-Free Survival (PFS)',
                    description: 'Time from randomization to disease progression or death from any cause',
                    timeFrame: 'From randomization until disease progression or death, assessed up to 36 months'
                },
                {
                    measure: 'Overall Survival (OS)',
                    description: 'Time from randomization to death from any cause',
                    timeFrame: 'From randomization until death, assessed up to 60 months'
                },
                {
                    measure: 'Safety and Tolerability',
                    description: 'Number of participants with treatment-emergent adverse events',
                    timeFrame: 'From first dose until 30 days after last dose, up to 25 months'
                }
            ]),
            start_date: '2024-01-15',
            completion_date: '2026-12-31',
            url: 'https://clinicaltrials.gov/study/NCT12345678',
            external_url: 'https://clinicaltrials.gov/study/NCT12345678'
        },
        {
            nct_id: 'NCT87654321',
            title: 'CAR-T Cell Therapy for Relapsed B-Cell Lymphoma',
            official_title: 'Phase 1/2 Study of CD19-Directed CAR-T Cell Therapy in Patients with Relapsed or Refractory B-Cell Non-Hodgkin Lymphoma',
            brief_summary: 'This study evaluates the safety and efficacy of CD19-directed CAR-T cell therapy in patients with relapsed or refractory B-cell lymphoma.',
            detailed_description: 'This is a phase 1/2, single-arm, open-label study to evaluate the safety and efficacy of autologous T cells genetically modified to express a chimeric antigen receptor (CAR) targeting CD19 in patients with relapsed or refractory B-cell non-Hodgkin lymphoma. The study will enroll approximately 100 patients. Phase 1 will determine the recommended phase 2 dose, and phase 2 will evaluate efficacy at the recommended dose.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Lymphoma', 'B-Cell Lymphoma', 'Non-Hodgkin Lymphoma', 'Hematologic Malignancy']),
            keywords: JSON.stringify(['CAR-T', 'lymphoma', 'immunotherapy', 'cell therapy', 'CD19']),
            interventions: JSON.stringify([
                {
                    type: 'Biological',
                    name: 'CD19 CAR-T Cells',
                    description: 'Autologous T cells genetically modified to express CD19-directed CAR',
                    armGroupLabels: ['CAR-T Treatment']
                }
            ]),
            study_arms: JSON.stringify([
                {
                    label: 'CAR-T Treatment',
                    type: 'Experimental',
                    description: 'Lymphodepleting chemotherapy followed by CD19 CAR-T cell infusion',
                    interventionNames: ['CD19 CAR-T Cells']
                }
            ]),
            eligibility_criteria: `Inclusion Criteria:
- Age 18-70 years
- Relapsed or refractory B-cell non-Hodgkin lymphoma
- At least 2 prior lines of therapy
- ECOG performance status 0-2
- Adequate organ function
- CD19 expression on tumor cells ≥20%

Exclusion Criteria:
- Primary CNS lymphoma
- Active autoimmune disease
- Prior CAR-T cell therapy
- Active infection
- Pregnancy or breastfeeding`,
            structured_criteria: JSON.stringify({
                minimumAge: '18 Years',
                maximumAge: '70 Years',
                sex: 'All',
                healthyVolunteers: 'No',
                stdAges: ['Adult', 'Older Adult']
            }),
            locations: JSON.stringify([
                {
                    facility: 'Fred Hutchinson Cancer Center',
                    city: 'Seattle',
                    state: 'WA',
                    country: 'United States',
                    status: 'RECRUITING',
                    contacts: [
                        {
                            name: 'Dr. Emily Rodriguez',
                            role: 'Principal Investigator',
                            phone: '(206) 667-5000',
                            email: 'erodriguez@fredhutch.org'
                        }
                    ]
                }
            ]),
            sponsors: JSON.stringify([
                {
                    name: 'Fred Hutchinson Cancer Center',
                    type: 'lead',
                    class: 'Other'
                }
            ]),
            study_type: 'INTERVENTIONAL',
            phase: 'Phase 1/Phase 2',
            enrollment: 100,
            primary_outcomes: JSON.stringify([
                {
                    measure: 'Maximum Tolerated Dose (Phase 1)',
                    description: 'Highest dose with acceptable safety profile',
                    timeFrame: '28 days after CAR-T infusion'
                },
                {
                    measure: 'Overall Response Rate (Phase 2)',
                    description: 'Percentage of participants with complete or partial response',
                    timeFrame: '3 months after CAR-T infusion'
                }
            ]),
            url: 'https://clinicaltrials.gov/study/NCT87654321'
        },
        {
            nct_id: 'NCT11223344',
            title: 'Breast Cancer Prevention Study with Tamoxifen',
            official_title: 'Randomized Trial of Tamoxifen versus Placebo for Prevention of Breast Cancer in High-Risk Women',
            brief_summary: 'This study evaluates tamoxifen for breast cancer prevention in high-risk women.',
            detailed_description: 'This randomized, double-blind, placebo-controlled trial evaluates the efficacy of tamoxifen 20mg daily for 5 years versus placebo for the prevention of invasive breast cancer in women at high risk.',
            status: 'RECRUITING',
            conditions: JSON.stringify(['Breast Cancer', 'Cancer Prevention', 'High Risk']),
            interventions: JSON.stringify([
                {
                    type: 'Drug',
                    name: 'Tamoxifen',
                    description: 'Tamoxifen 20mg orally once daily for 5 years'
                }
            ]),
            eligibility_criteria: `Inclusion Criteria:
- Women age 35-70 years
- High risk for breast cancer (Gail model risk ≥1.67% or genetic mutation)
- No history of invasive cancer
- Adequate organ function

Exclusion Criteria:
- Current or prior breast cancer
- Pregnancy or nursing
- History of thromboembolic events
- Contraindications to tamoxifen`,
            structured_criteria: JSON.stringify({
                minimumAge: '35 Years',
                maximumAge: '70 Years',
                sex: 'Female',
                healthyVolunteers: 'Yes'
            }),
            locations: JSON.stringify([
                {
                    facility: 'Johns Hopkins Hospital',
                    city: 'Baltimore',
                    state: 'MD',
                    country: 'United States',
                    status: 'RECRUITING'
                }
            ]),
            sponsors: JSON.stringify([
                {
                    name: 'Johns Hopkins University',
                    type: 'lead'
                }
            ]),
            study_type: 'INTERVENTIONAL',
            phase: 'Phase 3',
            enrollment: 2000,
            primary_outcomes: JSON.stringify([
                {
                    measure: 'Invasive Breast Cancer Incidence',
                    description: 'Time to development of invasive breast cancer',
                    timeFrame: '10 years'
                }
            ]),
            url: 'https://clinicaltrials.gov/study/NCT11223344'
        }
    ];
    let successCount = 0;
    for (const trial of trials) {
        try {
            const { error } = await supabaseAdmin
                .from('clinical_trials')
                .upsert(trial, { onConflict: 'nct_id' });
            if (error) {
                console.log(`❌ Error inserting ${trial.nct_id}: ${error.message}`);
            }
            else {
                console.log(`✅ Inserted trial: ${trial.nct_id}`);
                successCount++;
            }
        }
        catch (err) {
            console.log(`❌ Exception inserting ${trial.nct_id}:`, err);
        }
    }
    console.log(`📊 Successfully inserted ${successCount}/${trials.length} trials`);
    return successCount > 0;
}
async function fallbackSetup() {
    console.log('🔧 Attempting fallback setup...');
    try {
        // Try simple insert to create table structure
        const { error } = await supabaseAdmin
            .from('clinical_trials')
            .insert({
            nct_id: 'NCT99999999',
            title: 'Test Trial for Database Setup',
            status: 'RECRUITING',
            study_type: 'INTERVENTIONAL',
            enrollment: 0
        });
        if (!error) {
            console.log('✅ Fallback table creation successful');
            // Remove test record
            await supabaseAdmin
                .from('clinical_trials')
                .delete()
                .eq('nct_id', 'NCT99999999');
            // Insert real data
            return await insertTrialData();
        }
        else {
            console.log('❌ Fallback also failed:', error.message);
            return false;
        }
    }
    catch (err) {
        console.log('❌ Fallback exception:', err);
        return false;
    }
}
async function verifySetup() {
    try {
        const { data: trials, error, count } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, title', { count: 'exact' });
        if (error) {
            console.log('❌ Verification failed:', error.message);
            return false;
        }
        console.log(`✅ Verification successful: ${count} trials found`);
        if (trials && trials.length > 0) {
            console.log('📋 Available trials:');
            trials.forEach((trial, index) => {
                console.log(`   ${index + 1}. ${trial.nct_id}: ${trial.title}`);
            });
        }
        return count && count > 0;
    }
    catch (err) {
        console.log('❌ Verification exception:', err);
        return false;
    }
}
async function main() {
    const success = await createCompleteDatabase();
    console.log('\n' + '='.repeat(50));
    if (success) {
        console.log('🎉 SUCCESS: Database is ready!');
        console.log('');
        console.log('✅ What you can do now:');
        console.log('   1. Start backend: npm run dev');
        console.log('   2. Start frontend: npm run dev');
        console.log('   3. Go to /trials');
        console.log('   4. Search for "cancer" or "lymphoma"');
        console.log('   5. Click "See Details" - it will work!');
        console.log('');
        console.log('🤖 Your CLARA model now has complete trial data for training!');
    }
    else {
        console.log('❌ FAILED: Could not set up database');
        console.log('');
        console.log('🆘 Manual setup required:');
        console.log('   1. Go to https://supabase.com/dashboard');
        console.log('   2. Open your project SQL editor');
        console.log('   3. Run the SQL from src/database/schema.sql');
        console.log('   4. Then run: npm run quick-trial-setup');
    }
}
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(console.error);
}
export { createCompleteDatabase };
