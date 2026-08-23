#!/usr/bin/env tsx
/**
 * Simple database check script
 */
import { supabaseAdmin } from '../services/supabaseAdmin.js';
async function checkDatabase() {
    console.log('🔍 Checking Database Status');
    console.log('===========================');
    console.log('');
    try {
        // Test basic connection
        console.log('1. Testing Supabase connection...');
        const { data: connectionTest, error: connectionError } = await supabaseAdmin
            .from('information_schema.tables')
            .select('table_name')
            .eq('table_schema', 'public')
            .limit(5);
        if (connectionError) {
            console.log('❌ Connection failed:', connectionError.message);
            return false;
        }
        else {
            console.log('✅ Connection successful');
            console.log(`   Found ${connectionTest?.length || 0} tables`);
        }
        // Check for clinical_trials table
        console.log('');
        console.log('2. Checking for clinical_trials table...');
        const { data: tableCheck, error: tableError } = await supabaseAdmin
            .from('clinical_trials')
            .select('*')
            .limit(1);
        if (tableError) {
            if (tableError.code === '42P01') {
                console.log('❌ clinical_trials table does NOT exist');
                console.log('   You need to create the database tables first');
                return false;
            }
            else {
                console.log('❌ Table check failed:', tableError.message);
                return false;
            }
        }
        else {
            console.log('✅ clinical_trials table exists');
        }
        // Check for data
        console.log('');
        console.log('3. Checking for trial data...');
        const { data: trials, error: dataError, count } = await supabaseAdmin
            .from('clinical_trials')
            .select('nct_id, title', { count: 'exact' })
            .limit(5);
        if (dataError) {
            console.log('❌ Data check failed:', dataError.message);
            return false;
        }
        console.log(`📊 Found ${count || 0} trials in database`);
        if (!count || count === 0) {
            console.log('⚠️  Database is empty - no trial data');
            return false;
        }
        else {
            console.log('✅ Database has trial data');
            console.log('   Sample trials:');
            trials?.forEach((trial, index) => {
                console.log(`   ${index + 1}. ${trial.nct_id}: ${trial.title.substring(0, 50)}...`);
            });
        }
        console.log('');
        console.log('🎉 Database status: GOOD');
        console.log('   Your database is properly set up and has data');
        return true;
    }
    catch (error) {
        console.log('💥 Unexpected error:', error);
        return false;
    }
}
async function main() {
    const isGood = await checkDatabase();
    console.log('');
    console.log('🔧 Next Steps:');
    if (!isGood) {
        console.log('❌ Your database needs setup. Run:');
        console.log('   npm run create-database');
    }
    else {
        console.log('✅ Your database is ready. You can:');
        console.log('   1. Start backend: npm run dev');
        console.log('   2. Start frontend: npm run dev');
        console.log('   3. Visit /trials and click "See Details"');
    }
}
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}
export { checkDatabase };
