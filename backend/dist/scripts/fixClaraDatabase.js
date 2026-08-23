#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function fixDatabase() {
    try {
        console.log('🔧 Fixing CLARA database...');
        // First, let's see what's currently in the table
        const { data: existingTrials } = await supabaseAdmin
            .from('clinical_trials')
            .select('*')
            .limit(5);
        console.log('Current table structure:', existingTrials?.[0] ? Object.keys(existingTrials[0]) : 'No data');
        // Drop existing table and recreate with proper structure
        console.log('🗑️  Dropping existing table...');
        const dropResult = await supabaseAdmin.rpc('exec_sql', {
            sql: 'DROP TABLE IF EXISTS clinical_trials CASCADE;'
        });
        if (dropResult.error) {
            console.error('Error dropping table:', dropResult.error);
        }
        // Create new table with correct structure
        console.log('🏗️  Creating new table structure...');
        const createTableSQL = `
      CREATE TABLE clinical_trials (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nct_id VARCHAR(50) UNIQUE NOT NULL,
        title TEXT NOT NULL,
        official_title TEXT,
        brief_summary TEXT,
        detailed_description TEXT,
        status VARCHAR(50) NOT NULL,
        conditions JSONB DEFAULT '[]'::jsonb,
        phase VARCHAR(50),
        study_type VARCHAR(50),
        eligibility_criteria TEXT,
        min_age VARCHAR(20),
        max_age VARCHAR(20),
        sex VARCHAR(20),
        locations JSONB DEFAULT '[]'::jsonb,
        sponsor VARCHAR(500),
        category VARCHAR(20) NOT NULL,
        external_url TEXT,
        last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );

      CREATE INDEX idx_clinical_trials_nct_id ON clinical_trials(nct_id);
      CREATE INDEX idx_clinical_trials_status ON clinical_trials(status);
      CREATE INDEX idx_clinical_trials_category ON clinical_trials(category);
      CREATE INDEX idx_clinical_trials_conditions ON clinical_trials USING GIN(conditions);
    `;
        const createResult = await supabaseAdmin.rpc('exec_sql', { sql: createTableSQL });
        if (createResult.error) {
            console.error('Error creating table:', createResult.error);
            throw createResult.error;
        }
        console.log('✅ Database structure fixed!');
        console.log('');
        console.log('Now run: npx tsx src/scripts/setupClaraTrials.ts');
        console.log('To import oncology and neurology trials.');
    }
    catch (error) {
        console.error('❌ Fix failed:', error);
    }
}
fixDatabase();
