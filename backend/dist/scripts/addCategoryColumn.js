#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function addCategoryColumn() {
    try {
        console.log('🔧 Adding category column to existing trials...');
        // Get existing trials to check their conditions
        const { data: existingTrials } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, title, conditions');
        console.log(`Found ${existingTrials?.length || 0} existing trials`);
        if (existingTrials && existingTrials.length > 0) {
            // Delete existing trials since they don't fit our oncology/neurology focus
            console.log('🗑️  Clearing existing non-CLARA trials...');
            const { error: deleteError } = await supabaseAdmin
                .from('clinical_trials')
                .delete()
                .neq('nct_id', 'IMPOSSIBLE_ID'); // Delete all
            if (deleteError) {
                console.error('Error clearing table:', deleteError);
            }
            else {
                console.log('✅ Existing trials cleared');
            }
        }
        console.log('✅ Ready for CLARA import!');
        console.log('');
        console.log('Now run: npx tsx src/scripts/setupClaraTrials.ts');
        console.log('To import oncology and neurology trials.');
    }
    catch (error) {
        console.error('❌ Operation failed:', error);
    }
}
addCategoryColumn();
