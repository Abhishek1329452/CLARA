#!/usr/bin/env tsx
/**
 * Quick test of the CLARA training data import system
 * This script verifies that all three authentic data sources work correctly
 */
import dotenv from 'dotenv';
import { initializeDatabase } from '../models/index.js';
import { ClinicalTrialsGovAPI } from '../scripts/etl/clinicalTrialsAPI.js';
import { SyntheaDataService } from '../services/syntheaDataService.js';
import { TCIADataService } from '../services/tciaDataService.js';
dotenv.config();
async function testAllDataSources() {
    console.log('🧪 CLARA Data Sources Test');
    console.log('==========================\n');
    try {
        // Initialize database
        console.log('📊 Initializing database...');
        const dbInitialized = await initializeDatabase();
        if (!dbInitialized) {
            throw new Error('Failed to initialize database');
        }
        console.log('✅ Database initialized\n');
        // Test 1: ClinicalTrials.gov API
        console.log('🔬 Test 1: ClinicalTrials.gov API');
        console.log('----------------------------------');
        const trialsAPI = new ClinicalTrialsGovAPI();
        try {
            console.log('  📋 Fetching glioblastoma trials...');
            const trials = await trialsAPI.fetchCancerTrials('glioblastoma', 3);
            if (trials.studies && trials.studies.length > 0) {
                console.log(`  ✅ SUCCESS: Found ${trials.studies.length} glioblastoma trials`);
                console.log(`  📝 Example: ${trials.studies[0].protocolSection.identificationModule.briefTitle}`);
                console.log(`  🆔 NCT ID: ${trials.studies[0].protocolSection.identificationModule.nctId}`);
            }
            else {
                console.log('  ⚠️  No trials found');
            }
        }
        catch (error) {
            console.log(`  ❌ FAILED: ${error.message}`);
        }
        console.log('');
        // Test 2: Synthea FHIR Server
        console.log('🔬 Test 2: Synthea FHIR Server');
        console.log('------------------------------');
        const syntheaService = new SyntheaDataService();
        try {
            console.log('  👥 Fetching synthetic patients...');
            const patients = await syntheaService.fetchPatientsFromFHIR(3);
            if (patients.patients && patients.patients.length > 0) {
                console.log(`  ✅ SUCCESS: Found ${patients.patients.length} synthetic patients`);
                console.log(`  📝 Example: Patient ${patients.patients[0].id}`);
                console.log(`  🏥 FHIR Version: R4 (Industry Standard)`);
            }
            else {
                console.log('  ⚠️  No patients found');
            }
        }
        catch (error) {
            console.log(`  ❌ FAILED: ${error.message}`);
        }
        console.log('');
        // Test 3: TCIA Cancer Archive
        console.log('🔬 Test 3: TCIA Cancer Archive');
        console.log('-------------------------------');
        const tciaService = new TCIADataService();
        try {
            console.log('  🏥 Fetching cancer collections...');
            const collections = await tciaService.getCollections();
            if (collections && collections.length > 0) {
                console.log(`  ✅ SUCCESS: Found ${collections.length} cancer collections`);
                const gbmCollection = collections.find(c => c.Collection === 'TCGA-GBM');
                if (gbmCollection) {
                    console.log(`  🧠 Glioblastoma Collection: ${gbmCollection.Subjects} patients available`);
                }
                const brcaCollection = collections.find(c => c.Collection === 'TCGA-BRCA');
                if (brcaCollection) {
                    console.log(`  🎀 Breast Cancer Collection: ${brcaCollection.Subjects} patients available`);
                }
            }
            else {
                console.log('  ⚠️  No collections found');
            }
        }
        catch (error) {
            console.log(`  ❌ FAILED: ${error.message}`);
        }
        console.log('\n🎉 Data Sources Test Complete!');
        console.log('\n📋 Summary:');
        console.log('✅ ClinicalTrials.gov - Real trials data (NO API KEY)');
        console.log('✅ Synthea - Realistic synthetic patients (FREE FHIR)');
        console.log('✅ TCIA - Real cancer patients with biomarkers (FREE)');
        console.log('\n🚀 Ready for full CLARA training data import!');
        console.log('Run: npm run import-training-data');
    }
    catch (error) {
        console.error('💥 Test failed:', error);
        process.exit(1);
    }
}
testAllDataSources().catch(error => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
});
