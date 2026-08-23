import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config();
class PostgresService {
    pool;
    isConnected = false;
    constructor() {
        const config = {
            host: process.env.POSTGRES_HOST || 'localhost',
            port: parseInt(process.env.POSTGRES_PORT || '5432'),
            database: process.env.POSTGRES_DB || 'clara_db',
            user: process.env.POSTGRES_USER || 'postgres',
            password: process.env.POSTGRES_PASSWORD || 'postgres',
            ssl: process.env.NODE_ENV === 'production'
        };
        this.pool = new Pool(config);
        // Test connection on startup
        this.testConnection();
    }
    async testConnection() {
        try {
            const client = await this.pool.connect();
            await client.query('SELECT NOW()');
            client.release();
            this.isConnected = true;
            console.log('✅ PostgreSQL connected successfully');
        }
        catch (error) {
            this.isConnected = false;
            console.error('❌ PostgreSQL connection failed:', error.message);
            console.log('💡 Make sure PostgreSQL is running and credentials are correct');
        }
    }
    async getClient() {
        return await this.pool.connect();
    }
    async query(text, params) {
        try {
            const result = await this.pool.query(text, params);
            return result;
        }
        catch (error) {
            console.error('Database query error:', error);
            throw error;
        }
    }
    // Clinical Trials Operations
    async saveTrials(trials) {
        const client = await this.getClient();
        let savedCount = 0;
        try {
            await client.query('BEGIN');
            for (const trial of trials) {
                const query = `
          INSERT INTO clinical_trials (
            nct_id, title, status, conditions, phase, eligibility_criteria,
            enrollment, sponsor, cancer_category, url
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (nct_id) DO UPDATE SET
            title = EXCLUDED.title,
            status = EXCLUDED.status,
            conditions = EXCLUDED.conditions,
            phase = EXCLUDED.phase,
            eligibility_criteria = EXCLUDED.eligibility_criteria,
            enrollment = EXCLUDED.enrollment,
            sponsor = EXCLUDED.sponsor,
            cancer_category = EXCLUDED.cancer_category,
            url = EXCLUDED.url,
            updated_at = CURRENT_TIMESTAMP
        `;
                const values = [
                    trial.nct_id,
                    trial.title,
                    trial.status,
                    trial.conditions,
                    trial.phase,
                    trial.eligibility_criteria,
                    trial.enrollment,
                    trial.sponsor,
                    trial.cancer_category,
                    trial.url || `https://clinicaltrials.gov/study/${trial.nct_id}`
                ];
                await client.query(query, values);
                savedCount++;
            }
            await client.query('COMMIT');
            console.log(`✅ Saved ${savedCount} trials to PostgreSQL`);
            return savedCount;
        }
        catch (error) {
            await client.query('ROLLBACK');
            console.error('Error saving trials to PostgreSQL:', error);
            throw error;
        }
        finally {
            client.release();
        }
    }
    async searchTrials(searchQuery, filters = {}, limit = 50) {
        let query = `
      SELECT
        id,
        nct_id,
        title,
        status,
        conditions,
        phase,
        eligibility_criteria,
        enrollment,
        sponsor,
        cancer_category,
        url,
        study_type,
        last_updated
      FROM clinical_trials
      WHERE 1=1
    `;
        const params = [];
        let paramCount = 0;
        // Text search across multiple fields
        if (searchQuery && searchQuery.trim()) {
            paramCount++;
            query += ` AND (
        title ILIKE $${paramCount} OR
        $${paramCount} = ANY(conditions) OR
        eligibility_criteria ILIKE $${paramCount} OR
        nct_id ILIKE $${paramCount} OR
        sponsor ILIKE $${paramCount}
      )`;
            params.push(`%${searchQuery.trim()}%`);
        }
        // Apply filters
        if (filters.condition) {
            paramCount++;
            query += ` AND (
        cancer_category ILIKE $${paramCount} OR
        $${paramCount} = ANY(conditions)
      )`;
            params.push(`%${filters.condition}%`);
        }
        if (filters.phase) {
            paramCount++;
            query += ` AND phase ILIKE $${paramCount}`;
            params.push(`%${filters.phase}%`);
        }
        if (filters.status) {
            paramCount++;
            query += ` AND status = $${paramCount}`;
            params.push(filters.status);
        }
        // Add ordering and limit
        query += ` ORDER BY last_updated DESC LIMIT $${paramCount + 1}`;
        params.push(limit);
        try {
            const result = await this.query(query, params);
            // Format results to match expected structure
            const formattedTrials = result.rows.map((trial) => ({
                id: trial.nct_id,
                nct_id: trial.nct_id,
                title: trial.title,
                status: trial.status,
                conditions: trial.conditions,
                phase: trial.phase,
                enrollment: trial.enrollment,
                sponsors: [{ name: trial.sponsor }],
                url: trial.url,
                eligibility_criteria: trial.eligibility_criteria,
                study_type: trial.study_type || 'Interventional',
                last_updated: trial.last_updated,
                locations: [],
                interventions: []
            }));
            return {
                trials: formattedTrials,
                total_count: result.rows.length
            };
        }
        catch (error) {
            console.error('Error searching trials in PostgreSQL:', error);
            throw error;
        }
    }
    async getTrialByNctId(nctId) {
        const query = 'SELECT * FROM clinical_trials WHERE nct_id = $1';
        try {
            const result = await this.query(query, [nctId]);
            return result.rows[0] || null;
        }
        catch (error) {
            console.error('Error getting trial by NCT ID:', error);
            throw error;
        }
    }
    async getTrialStats() {
        const queries = [
            'SELECT COUNT(*) as total_trials FROM clinical_trials',
            'SELECT status, COUNT(*) as count FROM clinical_trials GROUP BY status',
            'SELECT phase, COUNT(*) as count FROM clinical_trials GROUP BY phase',
            'SELECT cancer_category, COUNT(*) as count FROM clinical_trials GROUP BY cancer_category'
        ];
        try {
            const [totalResult, statusResult, phaseResult, categoryResult] = await Promise.all(queries.map(q => this.query(q)));
            const byStatus = statusResult.rows.reduce((acc, row) => {
                acc[row.status] = parseInt(row.count);
                return acc;
            }, {});
            const byPhase = phaseResult.rows.reduce((acc, row) => {
                acc[row.phase] = parseInt(row.count);
                return acc;
            }, {});
            const byCategory = categoryResult.rows.reduce((acc, row) => {
                acc[row.cancer_category] = parseInt(row.count);
                return acc;
            }, {});
            return {
                total_trials: parseInt(totalResult.rows[0].total_trials),
                by_status: byStatus,
                by_phase: byPhase,
                by_cancer_type: byCategory,
                last_updated: new Date().toISOString()
            };
        }
        catch (error) {
            console.error('Error getting trial stats:', error);
            throw error;
        }
    }
    // Patient Operations
    async savePatient(patient) {
        const query = `
      INSERT INTO patients (
        user_id, patient_id, demographics, medical_history,
        lab_results, imaging_data, medications
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
        const values = [
            patient.user_id,
            patient.patient_id,
            JSON.stringify(patient.demographics),
            JSON.stringify(patient.medical_history),
            JSON.stringify(patient.lab_results || []),
            JSON.stringify(patient.imaging_data || []),
            JSON.stringify(patient.medications || [])
        ];
        try {
            const result = await this.query(query, values);
            return result.rows[0];
        }
        catch (error) {
            console.error('Error saving patient:', error);
            throw error;
        }
    }
    async getPatientsByUserId(userId) {
        const query = 'SELECT * FROM patients WHERE user_id = $1 ORDER BY created_at DESC';
        try {
            const result = await this.query(query, [userId]);
            return result.rows;
        }
        catch (error) {
            console.error('Error getting patients by user ID:', error);
            throw error;
        }
    }
    // File Upload Operations
    async saveUploadedFile(fileData) {
        const query = `
      INSERT INTO uploaded_files (
        filename, original_name, file_type, file_size, upload_path,
        user_id, patient_id, processing_status, extracted_data,
        fhir_data, pathology_data, prescription_data
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `;
        const values = [
            fileData.filename,
            fileData.original_name,
            fileData.file_type,
            fileData.file_size,
            fileData.upload_path,
            fileData.user_id,
            fileData.patient_id,
            fileData.processing_status || 'pending',
            JSON.stringify(fileData.extracted_data || {}),
            JSON.stringify(fileData.fhir_data || {}),
            JSON.stringify(fileData.pathology_data || {}),
            JSON.stringify(fileData.prescription_data || {})
        ];
        try {
            const result = await this.query(query, values);
            return result.rows[0];
        }
        catch (error) {
            console.error('Error saving uploaded file:', error);
            throw error;
        }
    }
    // Health check
    async healthCheck() {
        try {
            const result = await this.query('SELECT NOW() as timestamp, version() as version');
            return {
                status: 'healthy',
                details: {
                    connected: this.isConnected,
                    timestamp: result.rows[0].timestamp,
                    version: result.rows[0].version
                }
            };
        }
        catch (error) {
            return {
                status: 'unhealthy',
                details: {
                    connected: false,
                    error: error.message
                }
            };
        }
    }
    async close() {
        await this.pool.end();
        this.isConnected = false;
        console.log('PostgreSQL connection closed');
    }
}
// Export singleton instance
export const postgresService = new PostgresService();
export default postgresService;
