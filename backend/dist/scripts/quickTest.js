#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function quickTest() {
    console.log('🔍 Quick Database Test');
    console.log('====================');
    try {
        // Test basic connectivity
        console.log('Testing connection...');
        const { data, error } = await supabaseAdmin
            .from('clinical_trials')
            .select('count')
            .limit(1);
        if (error) {
            console.log('Error:', error.message);
            console.log('Code:', error.code);
            if (error.code === '42P01') {
                console.log('❌ Table does not exist');
                // Try to create with a simple insert
                console.log('Attempting to create table...');
                const simpleData = {
                    nct_id: 'NCT12345678',
                    title: 'Test Trial',
                    brief_summary: 'Test summary',
                    status: 'RECRUITING'
                };
                const { data: insertData, error: insertError } = await supabaseAdmin
                    .from('clinical_trials')
                    .insert(simpleData);
                if (insertError) {
                    console.log('Insert failed:', insertError.message);
                }
                else {
                    console.log('✅ Table created and data inserted');
                }
            }
        }
        else {
            console.log('✅ Connection successful');
            console.log('Data:', data);
        }
    }
    catch (err) {
        console.log('Exception:', err);
    }
}
quickTest();
