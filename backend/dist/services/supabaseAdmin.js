import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
dotenv.config();
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;
if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing required Supabase environment variables');
}
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});
// Clinical Trials operations
export async function saveTrial(trial) {
    const { data, error } = await supabaseAdmin
        .from('clinical_trials')
        .upsert(trial, { onConflict: 'nct_id' })
        .select()
        .single();
    if (error) {
        console.error('Error saving trial:', error);
        throw new Error(`Failed to save trial: ${error.message}`);
    }
    return data;
}
export async function getTrialByNctId(nctId) {
    const { data, error } = await supabaseAdmin
        .from('clinical_trials')
        .select('*')
        .eq('nct_id', nctId)
        .single();
    if (error && error.code !== 'PGRST116') {
        console.error('Error fetching trial:', error);
        throw new Error(`Failed to fetch trial: ${error.message}`);
    }
    return data;
}
export async function searchTrials(query, filters = {}, limit = 50) {
    try {
        // Start with base query
        let dbQuery = supabaseAdmin
            .from('clinical_trials')
            .select('*');
        // Apply text search across multiple fields
        if (query) {
            const searchTerm = query.toLowerCase();
            dbQuery = dbQuery.or(`title.ilike.%${searchTerm}%,` +
                `detailed_description.ilike.%${searchTerm}%,` +
                `official_title.ilike.%${searchTerm}%,` +
                `eligibility_criteria.ilike.%${searchTerm}%`);
        }
        // Apply status filter
        if (filters.status) {
            dbQuery = dbQuery.eq('status', filters.status);
        }
        // Apply phase filter
        if (filters.phase) {
            dbQuery = dbQuery.ilike('phase', `%${filters.phase}%`);
        }
        // Apply condition filter
        if (filters.condition) {
            const condition = filters.condition.toLowerCase();
            if (condition.includes('cancer') || condition.includes('tumor') || condition.includes('oncology')) {
                dbQuery = dbQuery.like('structured_criteria', '%"category":"oncology"%');
            }
            else if (condition.includes('alzheimer') || condition.includes('neuro') || condition.includes('brain') || condition.includes('parkinson')) {
                dbQuery = dbQuery.like('structured_criteria', '%"category":"neurology"%');
            }
        }
        // Apply limit
        dbQuery = dbQuery.limit(limit);
        const { data, error } = await dbQuery;
        if (error) {
            console.error('Error searching trials from database:', error);
            return {
                trials: [],
                total_count: 0
            };
        }
        // Transform to expected format
        const formattedTrials = (data || []).map((trial) => ({
            id: trial.id,
            nct_id: trial.nct_id,
            title: trial.title,
            status: trial.status,
            conditions: Array.isArray(trial.conditions) ? trial.conditions :
                (typeof trial.conditions === 'string' ? JSON.parse(trial.conditions || '[]') : []),
            phase: trial.phase,
            enrollment: trial.enrollment || 0,
            sponsors: Array.isArray(trial.sponsors) ? trial.sponsors :
                (typeof trial.sponsors === 'string' ? JSON.parse(trial.sponsors || '[]') : []),
            url: trial.external_url || trial.url || `https://clinicaltrials.gov/study/${trial.nct_id}`,
            eligibility_criteria: trial.eligibility_criteria || '',
            study_type: trial.study_type || 'INTERVENTIONAL',
            last_updated: trial.last_updated || new Date().toISOString(),
            locations: Array.isArray(trial.locations) ? trial.locations :
                (typeof trial.locations === 'string' ? JSON.parse(trial.locations || '[]') : []),
            interventions: Array.isArray(trial.interventions) ? trial.interventions :
                (typeof trial.interventions === 'string' ? JSON.parse(trial.interventions || '[]') : [])
        }));
        return {
            trials: formattedTrials,
            total_count: formattedTrials.length
        };
    }
    catch (error) {
        console.error('Error searching trials from database:', error);
        return {
            trials: [],
            total_count: 0
        };
    }
}
// Patient operations
export async function savePatient(patient) {
    const { data, error } = await supabaseAdmin
        .from('patients')
        .insert(patient)
        .select()
        .single();
    if (error) {
        console.error('Error saving patient:', error);
        throw new Error(`Failed to save patient: ${error.message}`);
    }
    return data;
}
export async function getPatientsByUserId(userId) {
    const { data, error } = await supabaseAdmin
        .from('patients')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
    if (error) {
        console.error('Error fetching patients:', error);
        throw new Error(`Failed to fetch patients: ${error.message}`);
    }
    return data || [];
}
// Matching operations
export async function saveMatchingResult(result) {
    const { data, error } = await supabaseAdmin
        .from('matching_results')
        .insert(result)
        .select()
        .single();
    if (error) {
        console.error('Error saving matching result:', error);
        throw new Error(`Failed to save matching result: ${error.message}`);
    }
    return data;
}
export async function getMatchingResults(patientId, limit = 10) {
    const { data, error } = await supabaseAdmin
        .from('matching_results')
        .select(`
      *,
      clinical_trials (
        nct_id,
        title,
        status,
        conditions,
        phase
      )
    `)
        .eq('patient_id', patientId)
        .order('confidence_score', { ascending: false })
        .limit(limit);
    if (error) {
        console.error('Error fetching matching results:', error);
        throw new Error(`Failed to fetch matching results: ${error.message}`);
    }
    return data || [];
}
// Knowledge Graph operations
export async function saveKnowledgeNode(node) {
    const { data, error } = await supabaseAdmin
        .from('knowledge_nodes')
        .upsert(node)
        .select()
        .single();
    if (error) {
        console.error('Error saving knowledge node:', error);
        throw new Error(`Failed to save knowledge node: ${error.message}`);
    }
    return data;
}
export async function saveKnowledgeEdge(edge) {
    const { data, error } = await supabaseAdmin
        .from('knowledge_edges')
        .upsert(edge)
        .select()
        .single();
    if (error) {
        console.error('Error saving knowledge edge:', error);
        throw new Error(`Failed to save knowledge edge: ${error.message}`);
    }
    return data;
}
export async function getKnowledgeGraph() {
    const [nodesResult, edgesResult] = await Promise.all([
        supabaseAdmin.from('knowledge_nodes').select('*'),
        supabaseAdmin.from('knowledge_edges').select('*')
    ]);
    if (nodesResult.error) {
        console.error('Error fetching knowledge nodes:', nodesResult.error);
        throw new Error(`Failed to fetch knowledge nodes: ${nodesResult.error.message}`);
    }
    if (edgesResult.error) {
        console.error('Error fetching knowledge edges:', edgesResult.error);
        throw new Error(`Failed to fetch knowledge edges: ${edgesResult.error.message}`);
    }
    return {
        nodes: nodesResult.data || [],
        edges: edgesResult.data || []
    };
}
// Statistics operations
export async function getSystemStats() {
    const [trialsCount, patientsCount, matchesCount, avgConfidence] = await Promise.all([
        supabaseAdmin.from('clinical_trials').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('patients').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('matching_results').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('matching_results').select('confidence_score')
    ]);
    const avgScore = avgConfidence.data?.length
        ? avgConfidence.data.reduce((sum, r) => sum + r.confidence_score, 0) / avgConfidence.data.length
        : 0;
    return {
        total_trials: trialsCount.count || 0,
        total_patients: patientsCount.count || 0,
        total_matches: matchesCount.count || 0,
        avg_confidence_score: Math.round(avgScore * 100) / 100
    };
}
// Search history operations
export async function saveSearchHistory(userId, query, searchType, resultsCount) {
    const { error } = await supabaseAdmin
        .from('search_history')
        .insert({
        user_id: userId,
        search_query: query,
        search_type: searchType,
        results_count: resultsCount
    });
    if (error) {
        console.error('Error saving search history:', error);
        // Don't throw error for search history - it's not critical
    }
}
