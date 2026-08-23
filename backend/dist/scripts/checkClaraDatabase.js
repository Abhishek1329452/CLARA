#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function checkDatabase() {
    try {
        console.log('🔍 Checking CLARA database status...');
        // Check if table exists and get count
        const { data, error, count } = await supabaseAdmin
            .from('clinical_trials')
            .select('*', { count: 'exact', head: true });
        if (error) {
            console.error('❌ Database error:', error.message);
            return;
        }
        console.log(`📊 Total trials in database: ${count || 0}`);
        if (count && count > 0) {
            // Get breakdown by category
            const { data: oncologyData, error: oncologyError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .eq('category', 'oncology');
            const { data: neurologyData, error: neurologyError } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id', { count: 'exact', head: true })
                .eq('category', 'neurology');
            console.log(`🎗️  Oncology trials: ${oncologyData?.length || 0}`);
            console.log(`🧠 Neurology trials: ${neurologyData?.length || 0}`);
            // Get sample trials
            const { data: sampleTrials } = await supabaseAdmin
                .from('clinical_trials')
                .select('nct_id, title, category, status')
                .limit(5);
            console.log('\n📋 Sample trials:');
            sampleTrials?.forEach(trial => {
                console.log(`  ${trial.nct_id}: ${trial.title.substring(0, 60)}... [${trial.category}]`);
            });
            console.log('\n✅ CLARA database is ready!');
        }
        else {
            console.log('⚠️  Database is empty. Run the import script.');
        }
    }
    catch (error) {
        console.error('❌ Check failed:', error);
    }
}
checkDatabase();
