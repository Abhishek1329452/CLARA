export interface ClinicalTrial {
  id?: string;
  nct_id: string;
  title: string;
  status: string;
  conditions: string[];
  interventions: string[];
  eligibility_criteria: string;
  structured_criteria?: any;
  locations: Location[];
  sponsors: Sponsor[];
  study_type: string;
  phase?: string;
  enrollment: number;
  last_updated?: string;
  created_at?: string;
  url: string;
  brief_summary?: string;
  detailed_description?: string;
}

export interface Location {
  facility: string;
  city: string;
  state: string;
  country: string;
  status: string;
  contact?: ContactInfo;
}

export interface ContactInfo {
  name: string;
  phone?: string;
  email?: string;
}

export interface Sponsor {
  name: string;
  type: 'lead' | 'collaborator';
}

export interface Patient {
  id: string;
  user_id: string;
  patient_id: string;
  demographics: PatientDemographics;
  medical_history: MedicalHistory;
  lab_results?: LabResult[];
  imaging_data?: ImagingData[];
  medications?: Medication[];
  created_at: string;
}

export interface PatientDemographics {
  age: number;
  gender: 'male' | 'female' | 'other';
  race?: string;
  ethnicity?: string;
  height?: number;
  weight?: number;
  bmi?: number;
}

export interface MedicalHistory {
  conditions: Condition[];
  surgeries?: Surgery[];
  allergies?: string[];
  family_history?: FamilyHistory[];
  performance_status?: PerformanceStatus;
}

export interface Condition {
  name: string;
  icd_code?: string;
  diagnosis_date: string;
  status: 'active' | 'resolved' | 'chronic';
  severity?: 'mild' | 'moderate' | 'severe';
}

export interface Surgery {
  procedure: string;
  date: string;
  outcome: string;
}

export interface FamilyHistory {
  relation: string;
  condition: string;
  age_at_diagnosis?: number;
}

export interface PerformanceStatus {
  ecog_score?: number;
  karnofsky_score?: number;
  assessment_date: string;
}

export interface LabResult {
  test_name: string;
  value: number | string;
  unit?: string;
  reference_range?: string;
  status: 'normal' | 'high' | 'low' | 'critical';
  test_date: string;
}

export interface ImagingData {
  study_type: string;
  study_date: string;
  findings: string;
  impression: string;
  follow_up_required: boolean;
}

export interface Medication {
  name: string;
  dosage: string;
  frequency: string;
  start_date: string;
  end_date?: string;
  status: 'active' | 'discontinued' | 'completed';
}

export interface MatchingResult {
  id: string;
  patient_id: string;
  trial_id: string;
  confidence_score: number;
  matching_criteria: MatchingCriterion[];
  excluded_criteria: ExcludedCriterion[];
  ai_explanation: string;
  recommendation: 'highly_suitable' | 'suitable' | 'marginal' | 'not_suitable';
  created_at: string;
}

export interface MatchingCriterion {
  criterion: string;
  patient_value: string | number;
  match_type: 'exact' | 'range' | 'semantic' | 'inferred';
  confidence: number;
}

export interface ExcludedCriterion {
  criterion: string;
  reason: string;
  severity: 'minor' | 'major' | 'absolute';
}

export interface KnowledgeNode {
  id: string;
  node_type: 'trial' | 'criterion' | 'biomarker' | 'condition' | 'treatment';
  label: string;
  properties: Record<string, any>;
  position?: { x: number; y: number; z: number };
  connections?: string[];
}

export interface KnowledgeEdge {
  id: string;
  source_id: string;
  target_id: string;
  relationship_type: string;
  weight: number;
  properties?: Record<string, any>;
}

export interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
}

export interface SearchQuery {
  query: string;
  filters?: {
    condition?: string;
    phase?: string;
    status?: string;
    location?: string;
    age_range?: [number, number];
    gender?: string;
  };
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  trials: ClinicalTrial[];
  total_count: number;
  query_time: number;
  suggestions?: string[];
  source?: string;
}

export interface AIProcessingRequest {
  text: string;
  task: 'extract_criteria' | 'analyze_patient' | 'match_analysis' | 'generate_explanation';
  context?: any;
}

export interface AIProcessingResponse {
  result: any;
  confidence: number;
  processing_time: number;
  tokens_used: number;
}

export interface SystemStats {
  total_trials: number;
  total_patients: number;
  total_matches: number;
  successful_matches: number;
  avg_confidence_score: number;
  popular_conditions: Array<{ condition: string; count: number }>;
  recent_activity: Array<{ type: string; timestamp: string; details: any }>;
}