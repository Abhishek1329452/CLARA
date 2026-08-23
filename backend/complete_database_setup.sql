-- Complete Database Setup for CLARA Clinical Trials
-- This script will create the clinical_trials table with ALL required columns
-- and insert sample data that matches the table structure exactly

-- Drop existing table if it exists (to start fresh)
DROP TABLE IF EXISTS clinical_trials CASCADE;

-- Create the complete clinical_trials table with all required columns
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

-- Create index on nct_id for faster queries
CREATE INDEX idx_clinical_trials_nct_id ON clinical_trials(nct_id);
CREATE INDEX idx_clinical_trials_status ON clinical_trials(status);
CREATE INDEX idx_clinical_trials_conditions ON clinical_trials USING GIN(conditions);

-- Insert comprehensive sample data with ALL columns properly structured
INSERT INTO clinical_trials (
  nct_id,
  title,
  official_title,
  brief_summary,
  detailed_description,
  status,
  conditions,
  keywords,
  interventions,
  study_arms,
  eligibility_criteria,
  structured_criteria,
  locations,
  sponsors,
  study_type,
  phase,
  enrollment,
  enrollment_type,
  design_info,
  primary_outcomes,
  secondary_outcomes,
  start_date,
  completion_date,
  url,
  external_url
) VALUES
-- Trial 1: Comprehensive Cancer Immunotherapy Study
(
  'NCT12345678',
  'Phase 2 Study of Immunotherapy in Advanced Cancer',
  'A Phase 2, Open-Label Study of Pembrolizumab in Patients with Advanced Solid Tumors',
  'This study evaluates pembrolizumab in patients with advanced cancer.',
  'This is a phase 2, open-label, single-arm study to evaluate the safety and efficacy of pembrolizumab in patients with advanced solid tumors who have progressed on standard therapy. The primary endpoint is overall response rate.',
  'RECRUITING',
  '["Cancer", "Advanced Cancer", "Solid Tumors", "Carcinoma", "Neoplasms"]',
  '["immunotherapy", "cancer", "pembrolizumab", "PD-1", "checkpoint inhibitor"]',
  '[{
    "type": "Drug",
    "name": "Pembrolizumab",
    "description": "Pembrolizumab 200mg IV every 3 weeks",
    "armGroupLabel": "Treatment Arm",
    "interventionType": "Drug"
  }]',
  '[{
    "label": "Treatment Arm",
    "type": "Experimental",
    "description": "Pembrolizumab treatment",
    "interventionNames": ["Pembrolizumab"]
  }]',
  'Inclusion Criteria: Age 18 years or older; Histologically confirmed advanced solid tumor; ECOG performance status 0-1; Adequate organ function. Exclusion Criteria: Prior immunotherapy; Active autoimmune disease; Pregnancy.',
  '{
    "minimumAge": "18 Years",
    "maximumAge": "N/A",
    "sex": "All",
    "healthyVolunteers": "No",
    "studyPopulation": "Adults with advanced solid tumors"
  }',
  '[{
    "facility": "Memorial Sloan Kettering Cancer Center",
    "city": "New York",
    "state": "NY",
    "country": "United States",
    "status": "RECRUITING",
    "contacts": [{
      "name": "Dr. Sarah Johnson, MD",
      "role": "Principal Investigator",
      "phone": "(212) 639-2000",
      "email": "research@mskcc.org"
    }]
  }, {
    "facility": "MD Anderson Cancer Center",
    "city": "Houston",
    "state": "TX",
    "country": "United States",
    "status": "RECRUITING",
    "contacts": [{
      "name": "Dr. Michael Chen, MD",
      "role": "Principal Investigator",
      "phone": "(713) 792-2121",
      "email": "trials@mdanderson.org"
    }]
  }]',
  '[{
    "name": "Memorial Sloan Kettering Cancer Center",
    "type": "lead",
    "class": "Other"
  }, {
    "name": "Merck Sharp & Dohme LLC",
    "type": "collaborator",
    "class": "Industry"
  }]',
  'INTERVENTIONAL',
  'Phase 2',
  150,
  'Estimated',
  '{
    "allocation": "N/A",
    "interventionModel": "Single Group Assignment",
    "primaryPurpose": "Treatment",
    "masking": "None (Open Label)"
  }',
  '[{
    "measure": "Overall Response Rate",
    "description": "Percentage of participants with complete or partial response per RECIST 1.1",
    "timeFrame": "24 months"
  }]',
  '[{
    "measure": "Progression-Free Survival",
    "description": "Time from treatment initiation to disease progression or death",
    "timeFrame": "36 months"
  }, {
    "measure": "Overall Survival",
    "description": "Time from treatment initiation to death from any cause",
    "timeFrame": "60 months"
  }]',
  '2024-01-15',
  '2026-12-31',
  'https://clinicaltrials.gov/study/NCT12345678',
  'https://clinicaltrials.gov/study/NCT12345678'
),

-- Trial 2: CAR-T Cell Therapy Study
(
  'NCT87654321',
  'CAR-T Cell Therapy for Relapsed Lymphoma',
  'Phase 1/2 Study of CD19-Directed CAR-T Cell Therapy in Relapsed/Refractory B-Cell Lymphoma',
  'This study evaluates CAR-T cell therapy in lymphoma patients.',
  'This is a phase 1/2 study of autologous CD19-directed CAR-T cells in patients with relapsed or refractory B-cell lymphoma. The study will evaluate safety, efficacy, and optimal dosing.',
  'RECRUITING',
  '["Lymphoma", "B-Cell Lymphoma", "Non-Hodgkin Lymphoma", "Relapsed Lymphoma"]',
  '["CAR-T", "lymphoma", "immunotherapy", "cell therapy", "CD19"]',
  '[{
    "type": "Biological",
    "name": "CD19 CAR-T Cells",
    "description": "Autologous CD19-directed CAR-T cells administered intravenously",
    "armGroupLabel": "CAR-T Treatment",
    "interventionType": "Biological"
  }]',
  '[{
    "label": "CAR-T Treatment",
    "type": "Experimental",
    "description": "CD19 CAR-T cell therapy",
    "interventionNames": ["CD19 CAR-T Cells"]
  }]',
  'Inclusion Criteria: Age 18-70 years; Relapsed/refractory B-cell lymphoma; Adequate organ function. Exclusion Criteria: Active infection; Prior CAR-T therapy; Severe cardiac dysfunction.',
  '{
    "minimumAge": "18 Years",
    "maximumAge": "70 Years",
    "sex": "All",
    "healthyVolunteers": "No",
    "studyPopulation": "Adults with relapsed/refractory B-cell lymphoma"
  }',
  '[{
    "facility": "Fred Hutchinson Cancer Research Center",
    "city": "Seattle",
    "state": "WA",
    "country": "United States",
    "status": "RECRUITING",
    "contacts": [{
      "name": "Dr. Jennifer Lee, MD PhD",
      "role": "Principal Investigator",
      "phone": "(206) 667-5000",
      "email": "cart@fredhutch.org"
    }]
  }]',
  '[{
    "name": "Fred Hutchinson Cancer Research Center",
    "type": "lead",
    "class": "Other"
  }]',
  'INTERVENTIONAL',
  'Phase 1/Phase 2',
  100,
  'Estimated',
  '{
    "allocation": "N/A",
    "interventionModel": "Single Group Assignment",
    "primaryPurpose": "Treatment",
    "masking": "None (Open Label)"
  }',
  '[{
    "measure": "Safety and Tolerability",
    "description": "Incidence of dose-limiting toxicities and adverse events",
    "timeFrame": "12 months"
  }]',
  '[{
    "measure": "Complete Response Rate",
    "description": "Percentage of participants achieving complete response",
    "timeFrame": "12 months"
  }]',
  '2024-03-01',
  '2027-03-01',
  'https://clinicaltrials.gov/study/NCT87654321',
  'https://clinicaltrials.gov/study/NCT87654321'
),

-- Trial 3: Breast Cancer Prevention Study
(
  'NCT11223344',
  'Breast Cancer Prevention Study',
  'Randomized Trial of Tamoxifen vs Placebo for Breast Cancer Prevention in High-Risk Women',
  'Prevention study for high-risk women.',
  'This is a randomized, double-blind, placebo-controlled trial evaluating tamoxifen for breast cancer prevention in women at high risk for developing breast cancer.',
  'RECRUITING',
  '["Breast Cancer", "Prevention", "High Risk"]',
  '["prevention", "breast cancer", "tamoxifen", "high risk"]',
  '[{
    "type": "Drug",
    "name": "Tamoxifen",
    "description": "Tamoxifen 20mg daily for 5 years",
    "armGroupLabel": "Tamoxifen Arm",
    "interventionType": "Drug"
  }, {
    "type": "Drug",
    "name": "Placebo",
    "description": "Matching placebo daily for 5 years",
    "armGroupLabel": "Placebo Arm",
    "interventionType": "Drug"
  }]',
  '[{
    "label": "Tamoxifen Arm",
    "type": "Experimental",
    "description": "Tamoxifen treatment",
    "interventionNames": ["Tamoxifen"]
  }, {
    "label": "Placebo Arm",
    "type": "Placebo Comparator",
    "description": "Placebo treatment",
    "interventionNames": ["Placebo"]
  }]',
  'Inclusion Criteria: Women age 35-70; High risk for breast cancer (Gail model >1.67%); No history of cancer. Exclusion Criteria: Prior breast cancer; Current use of hormones; Pregnancy.',
  '{
    "minimumAge": "35 Years",
    "maximumAge": "70 Years",
    "sex": "Female",
    "healthyVolunteers": "No",
    "studyPopulation": "High-risk women for breast cancer development"
  }',
  '[{
    "facility": "Johns Hopkins Sidney Kimmel Cancer Center",
    "city": "Baltimore",
    "state": "MD",
    "country": "United States",
    "status": "RECRUITING",
    "contacts": [{
      "name": "Dr. Susan Miller, MD",
      "role": "Principal Investigator",
      "phone": "(410) 955-8804",
      "email": "prevention@jhmi.edu"
    }]
  }]',
  '[{
    "name": "Johns Hopkins University",
    "type": "lead",
    "class": "Other"
  }, {
    "name": "National Cancer Institute",
    "type": "collaborator",
    "class": "NIH"
  }]',
  'INTERVENTIONAL',
  'Phase 3',
  2000,
  'Estimated',
  '{
    "allocation": "Randomized",
    "interventionModel": "Parallel Assignment",
    "primaryPurpose": "Prevention",
    "masking": "Quadruple (Participant, Care Provider, Investigator, Outcomes Assessor)"
  }',
  '[{
    "measure": "Breast Cancer Incidence",
    "description": "Number of participants who develop invasive breast cancer",
    "timeFrame": "10 years"
  }]',
  '[{
    "measure": "Quality of Life",
    "description": "Change in quality of life scores",
    "timeFrame": "5 years"
  }]',
  '2024-02-01',
  '2034-02-01',
  'https://clinicaltrials.gov/study/NCT11223344',
  'https://clinicaltrials.gov/study/NCT11223344'
);

-- Verify the data was inserted correctly
SELECT
  nct_id,
  title,
  status,
  phase,
  enrollment,
  array_length(conditions::json, 1) as num_conditions,
  array_length(locations::json, 1) as num_locations
FROM clinical_trials
ORDER BY nct_id;

-- Final verification query
SELECT
  COUNT(*) as total_trials,
  COUNT(DISTINCT status) as unique_statuses,
  COUNT(DISTINCT phase) as unique_phases
FROM clinical_trials;

-- Show table structure
\d clinical_trials;