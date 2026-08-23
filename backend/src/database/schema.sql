-- CLARA Database Schema for Supabase PostgreSQL
-- Clinical Language AI for Relevant Analytics

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Users table (managed by Clerk, reference only)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clerk_id VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255),
  first_name VARCHAR(255),
  last_name VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Clinical trials cache
CREATE TABLE IF NOT EXISTS clinical_trials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nct_id VARCHAR(50) UNIQUE NOT NULL,
  title TEXT NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'UNKNOWN',
  conditions JSONB DEFAULT '[]',
  interventions JSONB DEFAULT '[]',
  eligibility_criteria TEXT,
  structured_criteria JSONB,
  locations JSONB DEFAULT '[]',
  sponsors JSONB DEFAULT '[]',
  study_type VARCHAR(50) DEFAULT 'INTERVENTIONAL',
  phase VARCHAR(20),
  enrollment INTEGER DEFAULT 0,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Patient profiles
CREATE TABLE IF NOT EXISTS patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  patient_id VARCHAR(100) NOT NULL,
  demographics JSONB NOT NULL DEFAULT '{}',
  medical_history JSONB NOT NULL DEFAULT '{}',
  lab_results JSONB DEFAULT '[]',
  imaging_data JSONB DEFAULT '[]',
  medications JSONB DEFAULT '[]',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, patient_id)
);

-- Matching results
CREATE TABLE IF NOT EXISTS matching_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  trial_id UUID NOT NULL REFERENCES clinical_trials(id) ON DELETE CASCADE,
  confidence_score DECIMAL(3,2) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
  matching_criteria JSONB DEFAULT '[]',
  excluded_criteria JSONB DEFAULT '[]',
  ai_explanation TEXT,
  recommendation VARCHAR(20) CHECK (recommendation IN ('highly_suitable', 'suitable', 'marginal', 'not_suitable')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Knowledge graph nodes
CREATE TABLE IF NOT EXISTS knowledge_nodes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  node_type VARCHAR(50) NOT NULL CHECK (node_type IN ('trial', 'criterion', 'biomarker', 'condition', 'treatment')),
  label TEXT NOT NULL,
  properties JSONB DEFAULT '{}',
  embedding vector(1536), -- For semantic search with OpenAI embeddings
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Knowledge graph edges
CREATE TABLE IF NOT EXISTS knowledge_edges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_id UUID NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE,
  target_id UUID NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE,
  relationship_type VARCHAR(50) NOT NULL,
  weight DECIMAL(3,2) DEFAULT 1.0 CHECK (weight >= 0 AND weight <= 1),
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CHECK (source_id != target_id)
);

-- Search history and analytics
CREATE TABLE IF NOT EXISTS search_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  search_query TEXT NOT NULL,
  search_type VARCHAR(50) NOT NULL,
  results_count INTEGER DEFAULT 0,
  selected_result UUID,
  filters_applied JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- AI processing logs
CREATE TABLE IF NOT EXISTS ai_processing_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  task_type VARCHAR(50) NOT NULL,
  input_data JSONB,
  output_data JSONB,
  processing_time_ms INTEGER,
  tokens_used INTEGER,
  confidence_score DECIMAL(3,2),
  success BOOLEAN DEFAULT TRUE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- System audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50),
  resource_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
-- Clinical trials indexes
CREATE INDEX IF NOT EXISTS idx_trials_nct_id ON clinical_trials(nct_id);
CREATE INDEX IF NOT EXISTS idx_trials_status ON clinical_trials(status);
CREATE INDEX IF NOT EXISTS idx_trials_phase ON clinical_trials(phase);
CREATE INDEX IF NOT EXISTS idx_trials_conditions ON clinical_trials USING GIN(conditions);
CREATE INDEX IF NOT EXISTS idx_trials_updated ON clinical_trials(last_updated);

-- Patient indexes
CREATE INDEX IF NOT EXISTS idx_patients_user_id ON patients(user_id);
CREATE INDEX IF NOT EXISTS idx_patients_patient_id ON patients(patient_id);
CREATE INDEX IF NOT EXISTS idx_patients_created ON patients(created_at);

-- Matching results indexes
CREATE INDEX IF NOT EXISTS idx_matching_patient ON matching_results(patient_id);
CREATE INDEX IF NOT EXISTS idx_matching_trial ON matching_results(trial_id);
CREATE INDEX IF NOT EXISTS idx_matching_confidence ON matching_results(confidence_score DESC);
CREATE INDEX IF NOT EXISTS idx_matching_recommendation ON matching_results(recommendation);
CREATE INDEX IF NOT EXISTS idx_matching_created ON matching_results(created_at);

-- Knowledge graph indexes
CREATE INDEX IF NOT EXISTS idx_knowledge_nodes_type ON knowledge_nodes(node_type);
CREATE INDEX IF NOT EXISTS idx_knowledge_nodes_label ON knowledge_nodes(label);
CREATE INDEX IF NOT EXISTS idx_knowledge_embedding ON knowledge_nodes USING ivfflat(embedding vector_l2_ops) WITH (lists = 100);

CREATE INDEX IF NOT EXISTS idx_knowledge_edges_source ON knowledge_edges(source_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_target ON knowledge_edges(target_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_type ON knowledge_edges(relationship_type);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_weight ON knowledge_edges(weight DESC);

-- Search history indexes
CREATE INDEX IF NOT EXISTS idx_search_user ON search_history(user_id);
CREATE INDEX IF NOT EXISTS idx_search_type ON search_history(search_type);
CREATE INDEX IF NOT EXISTS idx_search_created ON search_history(created_at);

-- AI processing logs indexes
CREATE INDEX IF NOT EXISTS idx_ai_logs_user ON ai_processing_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_task ON ai_processing_logs(task_type);
CREATE INDEX IF NOT EXISTS idx_ai_logs_created ON ai_processing_logs(created_at);

-- Audit logs indexes
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add updated_at triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_patients_updated_at BEFORE UPDATE ON patients 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_matching_results_updated_at BEFORE UPDATE ON matching_results 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_knowledge_nodes_updated_at BEFORE UPDATE ON knowledge_nodes 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_knowledge_edges_updated_at BEFORE UPDATE ON knowledge_edges 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create RLS (Row Level Security) policies
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE matching_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_processing_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS policy for patients (users can only see their own patients)
CREATE POLICY "Users can view their own patients" ON patients
    FOR SELECT USING (user_id IN (
        SELECT id FROM users WHERE clerk_id = auth.jwt() ->> 'sub'
    ));

CREATE POLICY "Users can insert their own patients" ON patients
    FOR INSERT WITH CHECK (user_id IN (
        SELECT id FROM users WHERE clerk_id = auth.jwt() ->> 'sub'
    ));

CREATE POLICY "Users can update their own patients" ON patients
    FOR UPDATE USING (user_id IN (
        SELECT id FROM users WHERE clerk_id = auth.jwt() ->> 'sub'
    ));

-- RLS policy for matching results (users can only see results for their patients)
CREATE POLICY "Users can view matching results for their patients" ON matching_results
    FOR SELECT USING (patient_id IN (
        SELECT p.id FROM patients p 
        JOIN users u ON p.user_id = u.id 
        WHERE u.clerk_id = auth.jwt() ->> 'sub'
    ));

-- RLS policy for search history
CREATE POLICY "Users can view their own search history" ON search_history
    FOR SELECT USING (user_id IN (
        SELECT id FROM users WHERE clerk_id = auth.jwt() ->> 'sub'
    ));

-- Create views for common queries
-- View for active trials with recent updates
CREATE OR REPLACE VIEW active_trials AS
SELECT 
    t.*,
    EXTRACT(EPOCH FROM (NOW() - t.last_updated)) / 86400 as days_since_update
FROM clinical_trials t
WHERE t.status IN ('RECRUITING', 'ACTIVE_NOT_RECRUITING', 'ENROLLING_BY_INVITATION')
ORDER BY t.last_updated DESC;

-- View for patient summary statistics
CREATE OR REPLACE VIEW patient_stats AS
SELECT 
    p.user_id,
    COUNT(*) as total_patients,
    COUNT(CASE WHEN p.demographics->>'age' IS NOT NULL THEN 1 END) as patients_with_age,
    COUNT(CASE WHEN jsonb_array_length(p.medical_history->'conditions') > 0 THEN 1 END) as patients_with_conditions,
    COUNT(CASE WHEN jsonb_array_length(COALESCE(p.lab_results, '[]'::jsonb)) > 0 THEN 1 END) as patients_with_labs,
    AVG(CASE 
        WHEN p.demographics->>'age' ~ '^[0-9]+$' 
        THEN (p.demographics->>'age')::integer 
        ELSE NULL 
    END) as avg_age
FROM patients p
GROUP BY p.user_id;

-- View for matching performance
CREATE OR REPLACE VIEW matching_performance AS
SELECT 
    DATE_TRUNC('day', m.created_at) as match_date,
    COUNT(*) as total_matches,
    AVG(m.confidence_score) as avg_confidence,
    COUNT(CASE WHEN m.recommendation = 'highly_suitable' THEN 1 END) as highly_suitable_count,
    COUNT(CASE WHEN m.recommendation = 'suitable' THEN 1 END) as suitable_count,
    COUNT(CASE WHEN m.recommendation = 'marginal' THEN 1 END) as marginal_count,
    COUNT(CASE WHEN m.recommendation = 'not_suitable' THEN 1 END) as not_suitable_count
FROM matching_results m
WHERE m.created_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE_TRUNC('day', m.created_at)
ORDER BY match_date DESC;

-- Create functions for common operations
-- Function to get trial statistics
CREATE OR REPLACE FUNCTION get_trial_stats()
RETURNS TABLE(
    total_trials BIGINT,
    active_trials BIGINT,
    recruiting_trials BIGINT,
    completed_trials BIGINT,
    avg_enrollment NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_trials,
        COUNT(CASE WHEN status IN ('RECRUITING', 'ACTIVE_NOT_RECRUITING') THEN 1 END) as active_trials,
        COUNT(CASE WHEN status = 'RECRUITING' THEN 1 END) as recruiting_trials,
        COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as completed_trials,
        AVG(enrollment) as avg_enrollment
    FROM clinical_trials;
END;
$$ LANGUAGE plpgsql;

-- Function to clean up old data
CREATE OR REPLACE FUNCTION cleanup_old_data()
RETURNS void AS $$
BEGIN
    -- Delete search history older than 1 year
    DELETE FROM search_history WHERE created_at < NOW() - INTERVAL '1 year';
    
    -- Delete AI processing logs older than 6 months
    DELETE FROM ai_processing_logs WHERE created_at < NOW() - INTERVAL '6 months';
    
    -- Delete audit logs older than 2 years
    DELETE FROM audit_logs WHERE created_at < NOW() - INTERVAL '2 years';
    
    -- Log the cleanup
    INSERT INTO audit_logs (action, resource_type, created_at)
    VALUES ('data_cleanup', 'system', NOW());
END;
$$ LANGUAGE plpgsql;

-- Grant permissions (adjust based on your Supabase setup)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Lab Results Table for detailed lab data
CREATE TABLE IF NOT EXISTS lab_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    test_date DATE NOT NULL,
    test_name VARCHAR(200) NOT NULL,
    test_code VARCHAR(50), -- LOINC code
    result_value VARCHAR(100),
    result_unit VARCHAR(50),
    reference_range VARCHAR(100),
    abnormal_flag VARCHAR(20),
    
    -- Common cancer markers
    psa DECIMAL(8,2), -- Prostate specific antigen
    cea DECIMAL(8,2), -- Carcinoembryonic antigen
    ca_125 DECIMAL(8,2), -- Cancer antigen 125
    ca_19_9 DECIMAL(8,2), -- Cancer antigen 19-9
    ca_15_3 DECIMAL(8,2), -- Cancer antigen 15-3
    
    -- Blood counts
    hemoglobin DECIMAL(4,1),
    hematocrit DECIMAL(4,1),
    white_blood_cell_count DECIMAL(6,1),
    platelet_count INTEGER,
    absolute_neutrophil_count DECIMAL(6,1),
    
    -- Chemistry panel
    creatinine DECIMAL(4,2),
    bun DECIMAL(4,1),
    glucose INTEGER,
    albumin DECIMAL(3,1),
    total_bilirubin DECIMAL(4,2),
    alt INTEGER,
    ast INTEGER,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Cancer Biomarkers Table for molecular data
CREATE TABLE IF NOT EXISTS cancer_biomarkers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    specimen_id VARCHAR(100),
    collection_date DATE,
    specimen_type VARCHAR(100), -- Tissue, blood, etc.
    
    -- Glioblastoma biomarkers
    mgmt_methylation_status VARCHAR(20), -- Methylated, Unmethylated, Unknown
    idh1_mutation_status VARCHAR(20), -- Wildtype, Mutant, Unknown
    idh2_mutation_status VARCHAR(20),
    egfr_amplification BOOLEAN,
    tp53_mutation_status VARCHAR(20),
    pten_loss BOOLEAN,
    
    -- Breast cancer biomarkers
    er_status VARCHAR(20), -- Positive, Negative, Unknown
    pr_status VARCHAR(20), -- Positive, Negative, Unknown
    her2_status VARCHAR(20), -- Positive, Negative, Equivocal
    ki67_percentage DECIMAL(5,2),
    brca1_mutation BOOLEAN,
    brca2_mutation BOOLEAN,
    
    -- Lung cancer biomarkers
    egfr_mutation VARCHAR(100), -- Specific mutation details
    alk_rearrangement BOOLEAN,
    ros1_rearrangement BOOLEAN,
    kras_mutation VARCHAR(100),
    pd_l1_expression DECIMAL(5,2), -- Percentage
    
    -- Melanoma biomarkers
    braf_mutation VARCHAR(100), -- V600E, V600K, etc.
    nras_mutation VARCHAR(100),
    c_kit_mutation BOOLEAN,
    
    -- Microsatellite instability
    msi_status VARCHAR(20), -- MSI-H, MSS, Unknown
    mmr_status VARCHAR(50), -- MMR-proficient, MMR-deficient
    
    -- Tumor mutational burden
    tmb_score DECIMAL(6,2), -- Mutations per megabase
    
    -- PD-L1 expression (various assays)
    pd_l1_22c3 DECIMAL(5,2), -- Percentage with 22C3 assay
    pd_l1_28_8 DECIMAL(5,2), -- Percentage with 28-8 assay
    pd_l1_sp142 DECIMAL(5,2), -- Percentage with SP142 assay
    
    -- Homologous recombination deficiency
    hrd_score DECIMAL(5,2),
    brca_like BOOLEAN,
    
    -- Other molecular markers
    ctdna_detected BOOLEAN, -- Circulating tumor DNA
    ctc_count INTEGER, -- Circulating tumor cells
    
    -- Genomic data
    gene_expression_data JSONB, -- RNA-seq or microarray data
    mutation_data JSONB, -- Somatic mutations
    copy_number_variations JSONB, -- CNV data
    
    -- Metadata
    assay_platform VARCHAR(100),
    reporting_laboratory VARCHAR(200),
    data_source VARCHAR(50) DEFAULT 'tcia',
    raw_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for new tables
CREATE INDEX IF NOT EXISTS idx_lab_results_patient_id ON lab_results(patient_id);
CREATE INDEX IF NOT EXISTS idx_lab_results_test_date ON lab_results(test_date);
CREATE INDEX IF NOT EXISTS idx_lab_results_test_name ON lab_results(test_name);

CREATE INDEX IF NOT EXISTS idx_biomarkers_patient_id ON cancer_biomarkers(patient_id);
CREATE INDEX IF NOT EXISTS idx_biomarkers_mgmt ON cancer_biomarkers(mgmt_methylation_status);
CREATE INDEX IF NOT EXISTS idx_biomarkers_idh1 ON cancer_biomarkers(idh1_mutation_status);
CREATE INDEX IF NOT EXISTS idx_biomarkers_her2 ON cancer_biomarkers(her2_status);
CREATE INDEX IF NOT EXISTS idx_biomarkers_pdl1 ON cancer_biomarkers(pd_l1_expression);
CREATE INDEX IF NOT EXISTS idx_biomarkers_data_source ON cancer_biomarkers(data_source);

-- Insert some initial system data
INSERT INTO users (clerk_id, email, first_name, last_name) VALUES
('system', 'system@clara.ai', 'CLARA', 'System')
ON CONFLICT (clerk_id) DO NOTHING;

-- Comments for documentation
COMMENT ON TABLE clinical_trials IS 'Cached clinical trial data from ClinicalTrials.gov';
COMMENT ON TABLE patients IS 'Patient profiles created by authenticated users';
COMMENT ON TABLE matching_results IS 'AI-powered matching results between patients and trials';
COMMENT ON TABLE knowledge_nodes IS 'Nodes in the medical knowledge graph';
COMMENT ON TABLE knowledge_edges IS 'Relationships in the medical knowledge graph';
COMMENT ON TABLE search_history IS 'User search queries and interactions';
COMMENT ON TABLE ai_processing_logs IS 'Logs of AI processing requests and results';
COMMENT ON TABLE audit_logs IS 'System audit trail for security and compliance';

COMMENT ON COLUMN clinical_trials.structured_criteria IS 'AI-extracted structured criteria from eligibility text';
COMMENT ON COLUMN patients.demographics IS 'Patient demographic information (age, gender, etc.)';
COMMENT ON COLUMN patients.medical_history IS 'Patient medical history, conditions, surgeries, etc.';
COMMENT ON COLUMN matching_results.confidence_score IS 'AI confidence score between 0 and 1';
COMMENT ON COLUMN knowledge_nodes.embedding IS 'Vector embedding for semantic search';
COMMENT ON COLUMN knowledge_edges.weight IS 'Relationship strength between 0 and 1';

-- Schema version for migrations
CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(50) PRIMARY KEY,
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO schema_migrations (version) VALUES ('001_initial_schema')
ON CONFLICT (version) DO NOTHING;