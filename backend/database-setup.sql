-- CLARA PostgreSQL Database Setup
-- Run this after PostgreSQL installation

-- Create the CLARA database
CREATE DATABASE clara_db;

-- Connect to the database
\c clara_db;

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- For better text search

-- Create clinical_trials table
CREATE TABLE clinical_trials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nct_id VARCHAR(20) UNIQUE NOT NULL,
    title TEXT NOT NULL,
    status VARCHAR(50) NOT NULL,
    conditions TEXT[] NOT NULL DEFAULT '{}',
    phase VARCHAR(20),
    eligibility_criteria TEXT,
    enrollment INTEGER,
    sponsor VARCHAR(255),
    cancer_category VARCHAR(100),
    study_type VARCHAR(50) DEFAULT 'Interventional',
    locations JSONB DEFAULT '[]',
    interventions TEXT[] DEFAULT '{}',
    url TEXT,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for fast searching
CREATE INDEX idx_clinical_trials_nct_id ON clinical_trials(nct_id);
CREATE INDEX idx_clinical_trials_status ON clinical_trials(status);
CREATE INDEX idx_clinical_trials_phase ON clinical_trials(phase);
CREATE INDEX idx_clinical_trials_cancer_category ON clinical_trials(cancer_category);
CREATE INDEX idx_clinical_trials_title_gin ON clinical_trials USING gin(to_tsvector('english', title));
CREATE INDEX idx_clinical_trials_conditions_gin ON clinical_trials USING gin(conditions);
CREATE INDEX idx_clinical_trials_eligibility_gin ON clinical_trials USING gin(to_tsvector('english', eligibility_criteria));

-- Create patients table
CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id VARCHAR(255),
    patient_id VARCHAR(100) UNIQUE NOT NULL,
    demographics JSONB NOT NULL,
    medical_history JSONB NOT NULL,
    lab_results JSONB DEFAULT '[]',
    imaging_data JSONB DEFAULT '[]',
    medications JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for patients
CREATE INDEX idx_patients_user_id ON patients(user_id);
CREATE INDEX idx_patients_patient_id ON patients(patient_id);
CREATE INDEX idx_patients_demographics_gin ON patients USING gin(demographics);
CREATE INDEX idx_patients_medical_history_gin ON patients USING gin(medical_history);

-- Create matching_results table
CREATE TABLE matching_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES patients(id),
    trial_id UUID REFERENCES clinical_trials(id),
    confidence_score DECIMAL(3,2) NOT NULL,
    matching_criteria JSONB NOT NULL DEFAULT '[]',
    excluded_criteria JSONB DEFAULT '[]',
    ai_explanation TEXT,
    recommendation VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for matching results
CREATE INDEX idx_matching_results_patient_id ON matching_results(patient_id);
CREATE INDEX idx_matching_results_trial_id ON matching_results(trial_id);
CREATE INDEX idx_matching_results_confidence_score ON matching_results(confidence_score DESC);

-- Create uploaded_files table for document processing
CREATE TABLE uploaded_files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    filename VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50) NOT NULL,
    file_size INTEGER NOT NULL,
    upload_path TEXT NOT NULL,
    user_id VARCHAR(255),
    patient_id UUID REFERENCES patients(id),
    processing_status VARCHAR(50) DEFAULT 'pending',
    extracted_data JSONB DEFAULT '{}',
    fhir_data JSONB DEFAULT '{}',
    pathology_data JSONB DEFAULT '{}',
    prescription_data JSONB DEFAULT '{}',
    ai_analysis JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP
);

-- Create indexes for uploaded files
CREATE INDEX idx_uploaded_files_user_id ON uploaded_files(user_id);
CREATE INDEX idx_uploaded_files_patient_id ON uploaded_files(patient_id);
CREATE INDEX idx_uploaded_files_processing_status ON uploaded_files(processing_status);
CREATE INDEX idx_uploaded_files_file_type ON uploaded_files(file_type);

-- Create search_history table
CREATE TABLE search_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id VARCHAR(255),
    search_query TEXT NOT NULL,
    search_type VARCHAR(50) NOT NULL,
    results_count INTEGER DEFAULT 0,
    filters_used JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for search history
CREATE INDEX idx_search_history_user_id ON search_history(user_id);
CREATE INDEX idx_search_history_created_at ON search_history(created_at DESC);

-- Create knowledge_nodes table for knowledge graph
CREATE TABLE knowledge_nodes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    node_id VARCHAR(100) UNIQUE NOT NULL,
    node_type VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    properties JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create knowledge_edges table
CREATE TABLE knowledge_edges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    edge_id VARCHAR(100) UNIQUE NOT NULL,
    source_node_id VARCHAR(100) REFERENCES knowledge_nodes(node_id),
    target_node_id VARCHAR(100) REFERENCES knowledge_nodes(node_id),
    relationship_type VARCHAR(100) NOT NULL,
    properties JSONB DEFAULT '{}',
    weight DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for knowledge graph
CREATE INDEX idx_knowledge_nodes_node_id ON knowledge_nodes(node_id);
CREATE INDEX idx_knowledge_nodes_node_type ON knowledge_nodes(node_type);
CREATE INDEX idx_knowledge_edges_source ON knowledge_edges(source_node_id);
CREATE INDEX idx_knowledge_edges_target ON knowledge_edges(target_node_id);

-- Create functions for updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add triggers for updated_at
CREATE TRIGGER update_clinical_trials_updated_at BEFORE UPDATE ON clinical_trials FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_patients_updated_at BEFORE UPDATE ON patients FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Grant permissions (adjust as needed)
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_app_user;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_app_user;

-- Display setup completion
SELECT 'CLARA Database setup completed successfully!' as status;