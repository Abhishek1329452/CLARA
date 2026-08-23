#!/usr/bin/env tsx
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function checkTableSchema() {
    console.log('🔍 Checking clinical_trials table schema...');
    try {
        // First check if we can get any existing records to see the structure
        const { data: existingData, error } = await supabaseAdmin
            .from('clinical_trials')
            .select('*')
            .limit(1);
        if (error) {
            console.error('Error fetching data:', error);
            return;
        }
        if (existingData && existingData.length > 0) {
            console.log('📋 Current table columns:');
            Object.keys(existingData[0]).forEach(column => {
                console.log(`  - ${column}`);
            });
        }
        else {
            console.log('📋 Table is empty, checking by inserting a test record...');
            // Try inserting a minimal record to see what columns are required/available
            const testRecord = {
                nct_id: 'TEST_NCT_001',
                title: 'Test Trial',
                status: 'RECRUITING'
            };
            const { error: insertError } = await supabaseAdmin
                .from('clinical_trials')
                .insert(testRecord);
            if (insertError) {
                console.log('❌ Insert error reveals schema info:', insertError.message);
            }
            else {
                console.log('✅ Test record inserted successfully');
                // Get the record back to see what was saved
                const { data: testData } = await supabaseAdmin
                    .from('clinical_trials')
                    .select('*')
                    .eq('nct_id', 'TEST_NCT_001')
                    .single();
                if (testData) {
                    console.log('📋 Confirmed table columns:');
                    Object.keys(testData).forEach(column => {
                        console.log(`  - ${column}`);
                    });
                }
                // Clean up test record
                await supabaseAdmin
                    .from('clinical_trials')
                    .delete()
                    .eq('nct_id', 'TEST_NCT_001');
            }
        }
    }
    catch (error) {
        console.error('❌ Schema check failed:', error);
    }
}
checkTableSchema();
