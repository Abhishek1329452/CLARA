-- Migration: Enhance clinical_trials table with comprehensive data
-- This adds all the detailed fields needed for complete local trial information

-- Add new columns to clinical_trials table
ALTER TABLE clinical_trials
ADD COLUMN IF NOT EXISTS official_title TEXT,
ADD COLUMN IF NOT EXISTS keywords JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS study_arms JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS enrollment_type VARCHAR(20) DEFAULT 'Estimated',
ADD COLUMN IF NOT EXISTS design_info JSONB,
ADD COLUMN IF NOT EXISTS primary_outcomes JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS secondary_outcomes JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS brief_summary TEXT,
ADD COLUMN IF NOT EXISTS detailed_description TEXT,
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS completion_date DATE,
ADD COLUMN IF NOT EXISTS last_update_posted DATE,
ADD COLUMN IF NOT EXISTS first_posted DATE,
ADD COLUMN IF NOT EXISTS results_first_posted DATE,
ADD COLUMN IF NOT EXISTS disposition_first_posted DATE,
ADD COLUMN IF NOT EXISTS references JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS study_docs JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS external_url TEXT;

-- Update existing url column to external_url for clarity (if data exists)
UPDATE clinical_trials
SET external_url = url
WHERE external_url IS NULL AND url IS NOT NULL;

-- Add indexes for the new searchable fields
CREATE INDEX IF NOT EXISTS idx_trials_keywords ON clinical_trials USING GIN(keywords);
CREATE INDEX IF NOT EXISTS idx_trials_brief_summary ON clinical_trials USING GIN(to_tsvector('english', brief_summary));
CREATE INDEX IF NOT EXISTS idx_trials_detailed_description ON clinical_trials USING GIN(to_tsvector('english', detailed_description));
CREATE INDEX IF NOT EXISTS idx_trials_start_date ON clinical_trials(start_date);
CREATE INDEX IF NOT EXISTS idx_trials_completion_date ON clinical_trials(completion_date);
CREATE INDEX IF NOT EXISTS idx_trials_primary_outcomes ON clinical_trials USING GIN(primary_outcomes);
CREATE INDEX IF NOT EXISTS idx_trials_secondary_outcomes ON clinical_trials USING GIN(secondary_outcomes);
CREATE INDEX IF NOT EXISTS idx_trials_study_arms ON clinical_trials USING GIN(study_arms);
CREATE INDEX IF NOT EXISTS idx_trials_design_info ON clinical_trials USING GIN(design_info);

-- Add comments for the new fields
COMMENT ON COLUMN clinical_trials.official_title IS 'Full official title of the study';
COMMENT ON COLUMN clinical_trials.keywords IS 'Array of study keywords for searchability';
COMMENT ON COLUMN clinical_trials.study_arms IS 'Detailed information about study arms and groups';
COMMENT ON COLUMN clinical_trials.design_info IS 'Study design details (allocation, masking, etc.)';
COMMENT ON COLUMN clinical_trials.primary_outcomes IS 'Primary outcome measures and endpoints';
COMMENT ON COLUMN clinical_trials.secondary_outcomes IS 'Secondary outcome measures and endpoints';
COMMENT ON COLUMN clinical_trials.brief_summary IS 'Brief study summary/abstract';
COMMENT ON COLUMN clinical_trials.detailed_description IS 'Detailed study description and methodology';
COMMENT ON COLUMN clinical_trials.start_date IS 'Study start date';
COMMENT ON COLUMN clinical_trials.completion_date IS 'Study completion date';
COMMENT ON COLUMN clinical_trials.references IS 'Related publications and references';
COMMENT ON COLUMN clinical_trials.study_docs IS 'Study documents and protocols';
COMMENT ON COLUMN clinical_trials.external_url IS 'External ClinicalTrials.gov URL for reference';

-- Create a view for comprehensive trial details
CREATE OR REPLACE VIEW trial_details_complete AS
SELECT
    t.*,
    EXTRACT(EPOCH FROM (NOW() - t.last_updated)) / 86400 as days_since_update,
    CASE
        WHEN t.status IN ('RECRUITING', 'ACTIVE_NOT_RECRUITING', 'ENROLLING_BY_INVITATION') THEN 'Active'
        WHEN t.status IN ('COMPLETED', 'TERMINATED') THEN 'Completed'
        ELSE 'Other'
    END as status_category,
    jsonb_array_length(COALESCE(t.conditions, '[]'::jsonb)) as condition_count,
    jsonb_array_length(COALESCE(t.interventions, '[]'::jsonb)) as intervention_count,
    jsonb_array_length(COALESCE(t.locations, '[]'::jsonb)) as location_count,
    jsonb_array_length(COALESCE(t.primary_outcomes, '[]'::jsonb)) as primary_outcome_count,
    jsonb_array_length(COALESCE(t.secondary_outcomes, '[]'::jsonb)) as secondary_outcome_count,
    CASE
        WHEN t.brief_summary IS NOT NULL AND length(trim(t.brief_summary)) > 0 THEN true
        ELSE false
    END as has_summary,
    CASE
        WHEN t.detailed_description IS NOT NULL AND length(trim(t.detailed_description)) > 0 THEN true
        ELSE false
    END as has_detailed_description
FROM clinical_trials t;

-- Create function to get full trial details by NCT ID
CREATE OR REPLACE FUNCTION get_trial_complete_details(trial_nct_id VARCHAR(50))
RETURNS TABLE(
    id UUID,
    nct_id VARCHAR(50),
    title TEXT,
    official_title TEXT,
    brief_summary TEXT,
    detailed_description TEXT,
    status VARCHAR(50),
    conditions JSONB,
    keywords JSONB,
    interventions JSONB,
    study_arms JSONB,
    eligibility_criteria TEXT,
    structured_criteria JSONB,
    locations JSONB,
    sponsors JSONB,
    study_type VARCHAR(50),
    phase VARCHAR(20),
    enrollment INTEGER,
    enrollment_type VARCHAR(20),
    design_info JSONB,
    primary_outcomes JSONB,
    secondary_outcomes JSONB,
    start_date DATE,
    completion_date DATE,
    last_updated TIMESTAMP WITH TIME ZONE,
    external_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        t.id,
        t.nct_id,
        t.title,
        t.official_title,
        t.brief_summary,
        t.detailed_description,
        t.status,
        t.conditions,
        t.keywords,
        t.interventions,
        t.study_arms,
        t.eligibility_criteria,
        t.structured_criteria,
        t.locations,
        t.sponsors,
        t.study_type,
        t.phase,
        t.enrollment,
        t.enrollment_type,
        t.design_info,
        t.primary_outcomes,
        t.secondary_outcomes,
        t.start_date,
        t.completion_date,
        t.last_updated,
        t.external_url,
        t.created_at
    FROM clinical_trials t
    WHERE t.nct_id = trial_nct_id;
END;
$$ LANGUAGE plpgsql;

-- Grant permissions for the new view and function
GRANT SELECT ON trial_details_complete TO authenticated;
GRANT EXECUTE ON FUNCTION get_trial_complete_details(VARCHAR) TO authenticated;

-- Update schema migrations table
INSERT INTO schema_migrations (version) VALUES ('001_enhance_clinical_trials')
ON CONFLICT (version) DO NOTHING;