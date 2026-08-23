import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token (currently disabled for development)
api.interceptors.request.use(
  async (config) => {
    // Auth token functionality disabled until Clerk is properly configured
    // This prevents context errors when Clerk is not available
    
    // Uncomment and configure when authentication is needed:
    // const token = await getAuthToken();
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized - just log for now
      console.warn('Unauthorized request - authentication may be required');
    }
    return Promise.reject(error);
  }
);

// Helper function to get auth token (placeholder for future implementation)
async function getAuthToken(): Promise<string | null> {
  // This function is currently disabled to prevent context errors
  // Will be implemented when Clerk authentication is properly configured
  return null;
}

// API Types
export interface ClinicalTrial {
  id: string;
  nct_id: string;
  title: string;
  status: string;
  conditions: string[];
  interventions: string[];
  eligibility_criteria: string;
  structured_criteria?: any;
  locations: any[];
  sponsors: any[];
  study_type: string;
  phase?: string;
  enrollment: number;
  last_updated: string;
  url: string;
}

export interface Patient {
  id: string;
  user_id: string;
  patient_id: string;
  demographics: {
    age: number;
    gender: 'male' | 'female' | 'other';
    race?: string;
    ethnicity?: string;
    height?: number;
    weight?: number;
    bmi?: number;
  };
  medical_history: {
    conditions: Array<{
      name: string;
      icd_code?: string;
      diagnosis_date: string;
      status: 'active' | 'resolved' | 'chronic';
      severity?: 'mild' | 'moderate' | 'severe';
    }>;
    surgeries?: Array<{
      procedure: string;
      date: string;
      outcome: string;
    }>;
    allergies?: string[];
    family_history?: Array<{
      relation: string;
      condition: string;
      age_at_diagnosis?: number;
    }>;
    performance_status?: {
      ecog_score?: number;
      karnofsky_score?: number;
      assessment_date: string;
    };
  };
  lab_results?: Array<{
    test_name: string;
    value: number | string;
    unit?: string;
    reference_range?: string;
    status: 'normal' | 'high' | 'low' | 'critical';
    test_date: string;
  }>;
  imaging_data?: any[];
  medications?: any[];
  created_at: string;
  updated_at?: string;
}

export interface MatchingResult {
  id: string;
  patient_id: string;
  trial_id: string;
  confidence_score: number;
  matching_criteria: Array<{
    criterion: string;
    patient_value: string | number;
    match_type: 'exact' | 'range' | 'semantic' | 'inferred';
    confidence: number;
  }>;
  excluded_criteria: Array<{
    criterion: string;
    reason: string;
    severity: 'minor' | 'major' | 'absolute';
  }>;
  ai_explanation: string;
  recommendation: 'highly_suitable' | 'suitable' | 'marginal' | 'not_suitable';
  created_at: string;
}

export interface SearchFilters {
  condition?: string;
  phase?: string;
  status?: string;
  location?: string;
  limit?: number;
  offset?: number;
}

export interface SystemStats {
  total_trials: number;
  total_patients: number;
  total_matches: number;
  successful_matches: number;
  avg_confidence_score: number;
  popular_conditions: Array<{ condition: string; count: number; growth?: string }>;
  recent_activity: Array<{ type: string; timestamp: string; details: any }>;
  platform_metrics?: any;
  growth_metrics?: any;
}

// Clinical Trials API
export const trialsApi = {
  search: async (query: string, filters?: SearchFilters) => {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (filters?.condition) params.append('condition', filters.condition);
    if (filters?.phase) params.append('phase', filters.phase);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.location) params.append('location', filters.location);
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());
    
    const response = await api.get(`/api/trials/search?${params.toString()}`);
    return response.data;
  },

  getById: async (nctId: string) => {
    const response = await api.get(`/api/trials/${nctId}`);
    return response.data;
  },

  getSimilar: async (nctId: string, limit = 5) => {
    const response = await api.get(`/api/trials/${nctId}/similar?limit=${limit}`);
    return response.data;
  },

  getPopularCategories: async () => {
    const response = await api.get('/api/trials/categories/popular');
    return response.data;
  },

  extractCriteria: async (nctId: string) => {
    const response = await api.post('/api/trials/extract-criteria', { nct_id: nctId });
    return response.data;
  },
};

// Patients API
export const patientsApi = {
  create: async (patientData: Omit<Patient, 'id' | 'user_id' | 'created_at'>) => {
    const response = await api.post('/api/patients', patientData);
    return response.data;
  },

  getAll: async () => {
    const response = await api.get('/api/patients');
    return response.data;
  },

  getById: async (patientId: string) => {
    const response = await api.get(`/api/patients/${patientId}`);
    return response.data;
  },

  update: async (patientId: string, patientData: Partial<Patient>) => {
    const response = await api.put(`/api/patients/${patientId}`, patientData);
    return response.data;
  },

  delete: async (patientId: string) => {
    const response = await api.delete(`/api/patients/${patientId}`);
    return response.data;
  },

  getSummary: async (patientId: string) => {
    const response = await api.get(`/api/patients/${patientId}/summary`);
    return response.data;
  },

  uploadData: async (fileData: any, fileType: string, patientId?: string) => {
    const response = await api.post('/api/patients/upload', {
      file_data: fileData,
      file_type: fileType,
      patient_id: patientId,
    });
    return response.data;
  },
};

// Matching API
export const matchingApi = {
  analyzeMatch: async (patientId: string, trialId: string, includeExplanation = true) => {
    const response = await api.post('/api/matching/analyze', {
      patient_id: patientId,
      trial_id: trialId,
      include_explanation: includeExplanation,
    });
    return response.data;
  },

  findTrials: async (patientId: string, maxResults = 10, minConfidence = 0.3) => {
    const response = await api.post('/api/matching/find-trials', {
      patient_id: patientId,
      max_results: maxResults,
      min_confidence: minConfidence,
    });
    return response.data;
  },

  getHistory: async (patientId: string, limit = 20) => {
    const response = await api.get(`/api/matching/history/${patientId}?limit=${limit}`);
    return response.data;
  },

  bulkAnalyze: async (patientId: string, trialIds: string[]) => {
    const response = await api.post('/api/matching/bulk-analyze', {
      patient_id: patientId,
      trial_ids: trialIds,
    });
    return response.data;
  },

  getStatistics: async (patientId: string) => {
    const response = await api.get(`/api/matching/statistics/${patientId}`);
    return response.data;
  },
};

// AI API
export const aiApi = {
  processNaturalLanguage: async (query: string, includeSuggestions = true) => {
    const response = await api.post('/api/ai/natural-language-query', {
      query,
      include_suggestions: includeSuggestions,
    });
    return response.data;
  },

  extractCriteria: async (text: string, trialId?: string) => {
    const response = await api.post('/api/ai/extract-criteria', {
      text,
      trial_id: trialId,
    });
    return response.data;
  },

  analyzeEligibility: async (patientData: any, trialCriteria: any) => {
    const response = await api.post('/api/ai/analyze-eligibility', {
      patient_data: patientData,
      trial_criteria: trialCriteria,
    });
    return response.data;
  },

  generateExplanation: async (matchingData: any) => {
    const response = await api.post('/api/ai/generate-explanation', {
      matching_data: matchingData,
    });
    return response.data;
  },

  summarizeTrial: async (trialData: any, patientContext?: any) => {
    const response = await api.post('/api/ai/summarize-trial', {
      trial_data: trialData,
      patient_context: patientContext,
    });
    return response.data;
  },

  getCapabilities: async () => {
    const response = await api.get('/api/ai/capabilities');
    return response.data;
  },
};

// Knowledge Graph API
export const knowledgeGraphApi = {
  getGraph: async (limit?: number, nodeType?: string, search?: string) => {
    const params = new URLSearchParams();
    if (limit) params.append('limit', limit.toString());
    if (nodeType) params.append('node_type', nodeType);
    if (search) params.append('search', search);
    
    const response = await api.get(`/api/knowledge-graph?${params.toString()}`);
    return response.data;
  },

  getNode: async (nodeId: string, includeNeighbors = true) => {
    const response = await api.get(`/api/knowledge-graph/nodes/${nodeId}?include_neighbors=${includeNeighbors}`);
    return response.data;
  },

  search: async (query: string, nodeType?: string, limit = 20) => {
    const params = new URLSearchParams();
    if (nodeType) params.append('node_type', nodeType);
    params.append('limit', limit.toString());
    
    const response = await api.get(`/api/knowledge-graph/search/${encodeURIComponent(query)}?${params.toString()}`);
    return response.data;
  },

  findPath: async (sourceId: string, targetId: string, maxDepth = 5) => {
    const response = await api.get(`/api/knowledge-graph/path/${sourceId}/${targetId}?max_depth=${maxDepth}`);
    return response.data;
  },

  getAnalytics: async () => {
    const response = await api.get('/api/knowledge-graph/analytics');
    return response.data;
  },
};

// Statistics API
export const statsApi = {
  getOverview: async () => {
    const response = await api.get('/api/stats');
    return response.data;
  },

  getTrends: async (period = '30d', metric = 'matches') => {
    const response = await api.get(`/api/stats/trends?period=${period}&metric=${metric}`);
    return response.data;
  },

  getPerformance: async () => {
    const response = await api.get('/api/stats/performance');
    return response.data;
  },

  getConditions: async () => {
    const response = await api.get('/api/stats/conditions');
    return response.data;
  },

  getLeaderboard: async (category = 'trials', limit = 10) => {
    const response = await api.get(`/api/stats/leaderboard?category=${category}&limit=${limit}`);
    return response.data;
  },
};

// Data Import API - for managing imported clinical data
export const dataImportApi = {
  getStats: async () => {
    const response = await api.get('/api/data-import/stats');
    return response.data;
  },

  getTrials: async (page = 1, limit = 20) => {
    const response = await api.get(`/api/data-import/trials?page=${page}&limit=${limit}`);
    return response.data;
  },

  getPatients: async (page = 1, limit = 20) => {
    const response = await api.get(`/api/data-import/patients?page=${page}&limit=${limit}`);
    return response.data;
  },

  matchPatient: async (patientId: string) => {
    const response = await api.post('/api/data-import/match', { patient_id: patientId });
    return response.data;
  },

  getBiomarkers: async (patientId: string) => {
    const response = await api.get(`/api/data-import/biomarkers/${patientId}`);
    return response.data;
  },

  runImport: async (type: 'quick' | 'full' = 'quick') => {
    const response = await api.post('/api/data-import/run', { type });
    return response.data;
  },
};

// Health check
export const healthApi = {
  check: async () => {
    const response = await api.get('/health');
    return response.data;
  },
};

// Export the axios instance for direct use if needed
export default api;