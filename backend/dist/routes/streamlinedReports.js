import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import CleanPDFExtractor from '../services/cleanPDFExtractor.js';
import MedicalConditionParser from '../services/medicalConditionParser.js';
import ClinicalTrialMatcher from '../services/clinicalTrialMatcher.js';
import StreamlinedClaraReportGenerator from '../services/streamlinedClaraReport.js';
const router = express.Router();
// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = './uploads';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `medical_files-${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});
const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.pdf', '.txt'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        }
        else {
            cb(new Error('Only PDF and TXT files are allowed'));
        }
    }
});
// Store generated reports in memory (in production, use database)
const generatedReports = new Map();
/**
 * Upload PDFs and Generate Clara Report - Main Endpoint
 */
router.post('/upload-and-generate', upload.array('files', 5), async (req, res) => {
    console.log('\n🚀 === STREAMLINED CLARA REPORT GENERATION STARTED ===');
    const startTime = Date.now();
    try {
        // Validate uploaded files
        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded. Please upload PDF or text files.'
            });
        }
        console.log(`📁 Processing ${files.length} uploaded file(s):`);
        files.forEach((file, i) => {
            console.log(`   ${i + 1}. ${file.originalname} (${(file.size / 1024).toFixed(2)} KB)`);
        });
        const filePaths = files.map(file => file.path);
        const filenames = files.map(file => file.originalname);
        // STEP 1: Extract Medical Data from PDFs
        console.log('\n📄 STEP 1: EXTRACTING MEDICAL DATA FROM FILES');
        console.log('='.repeat(50));
        const extractedData = await CleanPDFExtractor.extractFromPDFs(filePaths);
        console.log('✅ Medical data extraction completed');
        console.log(`   Primary Diagnosis: ${extractedData.medicalConditions.primaryDiagnosis}`);
        console.log(`   Biomarkers Found: ${extractedData.biomarkers.length}`);
        console.log(`   Lab Results: ${extractedData.labResults.length}`);
        console.log(`   Extraction Confidence: ${extractedData.extractionMetadata.confidence}%`);
        // STEP 2: Parse Medical Conditions for Trial Matching
        console.log('\n🧠 STEP 2: PARSING MEDICAL CONDITIONS');
        console.log('='.repeat(50));
        const parsedCondition = MedicalConditionParser.parseMedicalConditions(extractedData);
        console.log('✅ Medical condition parsing completed');
        console.log(`   Cancer Type: ${parsedCondition.cancerType || 'Not specified'}`);
        console.log(`   Search Terms: ${parsedCondition.searchTerms.slice(0, 3).join(', ')}...`);
        console.log(`   Biomarker Requirements: ${parsedCondition.trialEligibilityFactors.biomarkerRequirements.length}`);
        // STEP 3: Find Matching Clinical Trials
        console.log('\n🔍 STEP 3: SEARCHING FOR MATCHING CLINICAL TRIALS');
        console.log('='.repeat(50));
        const trialResults = await ClinicalTrialMatcher.findMatchingTrials(parsedCondition, extractedData, 10 // Get top 10 trials
        );
        console.log('✅ Clinical trial search completed');
        console.log(`   Total Matches: ${trialResults.totalMatches}`);
        console.log(`   Search Confidence: ${trialResults.searchMetadata.confidence}%`);
        console.log(`   Processing Time: ${trialResults.searchMetadata.processingTime}ms`);
        if (trialResults.trials.length > 0) {
            console.log('\n   Top Matching Trials:');
            trialResults.trials.slice(0, 3).forEach((trial, i) => {
                console.log(`     ${i + 1}. ${trial.title} (${trial.nctId})`);
                console.log(`        Match Score: ${trial.matchScore}% | Phase: ${trial.phase} | Status: ${trial.eligibilityStatus}`);
            });
        }
        // STEP 4: Generate Comprehensive Clara Report
        console.log('\n📊 STEP 4: GENERATING COMPREHENSIVE CLARA REPORT');
        console.log('='.repeat(50));
        const claraReport = await StreamlinedClaraReportGenerator.generateReport(extractedData, parsedCondition, trialResults, filenames);
        console.log('✅ Clara report generation completed');
        console.log(`   Report ID: ${claraReport.id}`);
        console.log(`   Data Completeness: ${claraReport.metadata.dataCompleteness}%`);
        console.log(`   High Priority Trials: ${claraReport.clinicalTrialRecommendations.highPriorityTrials.length}`);
        // Store the report for later retrieval
        generatedReports.set(claraReport.id, claraReport);
        // Clean up uploaded files
        try {
            for (const filePath of filePaths) {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            }
            console.log('🧹 Temporary files cleaned up');
        }
        catch (cleanupError) {
            console.warn('⚠️ Failed to clean up temporary files:', cleanupError.message);
        }
        const totalTime = Date.now() - startTime;
        console.log(`\n🎉 === CLARA REPORT GENERATION COMPLETED IN ${totalTime}ms ===\n`);
        // Return success response with report summary
        res.json({
            success: true,
            reportId: claraReport.id,
            summary: {
                patientInfo: {
                    diagnosis: claraReport.patientSummary.primaryDiagnosis,
                    age: claraReport.patientSummary.demographics.age,
                    gender: claraReport.patientSummary.demographics.gender,
                    stage: claraReport.patientSummary.cancerStage
                },
                biomarkers: claraReport.biomarkerAnalysis.keyBiomarkers.length,
                clinicalTrials: {
                    totalMatches: claraReport.clinicalTrialRecommendations.totalMatches,
                    highPriority: claraReport.clinicalTrialRecommendations.highPriorityTrials.length
                },
                metadata: {
                    confidence: claraReport.metadata.extractionConfidence,
                    completeness: claraReport.metadata.dataCompleteness,
                    processingTime: totalTime
                }
            },
            message: 'Clara report generated successfully. Use the reportId to view detailed report.'
        });
    }
    catch (error) {
        console.error('❌ Clara report generation failed:', error);
        // Clean up files on error
        if (req.files) {
            const files = req.files;
            for (const file of files) {
                try {
                    if (fs.existsSync(file.path)) {
                        fs.unlinkSync(file.path);
                    }
                }
                catch (cleanupError) {
                    console.warn('Failed to clean up file:', file.path);
                }
            }
        }
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to generate Clara report',
            details: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});
/**
 * Get Detailed Report by ID
 */
router.get('/detailed-report/:reportId', (req, res) => {
    try {
        const { reportId } = req.params;
        if (!reportId) {
            return res.status(400).json({
                success: false,
                error: 'Report ID is required'
            });
        }
        const report = generatedReports.get(reportId);
        if (!report) {
            return res.status(404).json({
                success: false,
                error: 'Report not found. The report may have expired or the ID is invalid.'
            });
        }
        console.log(`📋 Serving detailed report: ${reportId}`);
        res.json({
            success: true,
            report
        });
    }
    catch (error) {
        console.error('Error retrieving detailed report:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve detailed report'
        });
    }
});
/**
 * Download Report as PDF
 */
router.get('/download-pdf/:reportId', async (req, res) => {
    try {
        const { reportId } = req.params;
        if (!reportId) {
            return res.status(400).json({
                success: false,
                error: 'Report ID is required'
            });
        }
        const report = generatedReports.get(reportId);
        if (!report) {
            return res.status(404).json({
                success: false,
                error: 'Report not found'
            });
        }
        console.log(`📄 Generating PDF for report: ${reportId}`);
        // Generate PDF content
        const pdfContent = await generatePDFContent(report);
        // Set PDF headers
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=clara-report-${reportId}.pdf`);
        res.send(pdfContent);
    }
    catch (error) {
        console.error('Error generating PDF:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate PDF report'
        });
    }
});
/**
 * List All Generated Reports
 */
router.get('/reports', (req, res) => {
    try {
        const reports = Array.from(generatedReports.entries()).map(([id, report]) => ({
            id,
            timestamp: report.timestamp,
            patientDiagnosis: report.patientSummary.primaryDiagnosis,
            clinicalTrials: report.clinicalTrialRecommendations.totalMatches,
            confidence: report.metadata.extractionConfidence
        }));
        res.json({
            success: true,
            reports: reports.reverse() // Most recent first
        });
    }
    catch (error) {
        console.error('Error listing reports:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to list reports'
        });
    }
});
/**
 * Delete Report
 */
router.delete('/report/:reportId', (req, res) => {
    try {
        const { reportId } = req.params;
        if (!reportId) {
            return res.status(400).json({
                success: false,
                error: 'Report ID is required'
            });
        }
        const deleted = generatedReports.delete(reportId);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                error: 'Report not found'
            });
        }
        console.log(`🗑️ Deleted report: ${reportId}`);
        res.json({
            success: true,
            message: 'Report deleted successfully'
        });
    }
    catch (error) {
        console.error('Error deleting report:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete report'
        });
    }
});
/**
 * Generate PDF content from report
 */
async function generatePDFContent(report) {
    try {
        // For now, return a simple text-based PDF
        // In production, use a proper PDF library like puppeteer or pdfkit
        const content = `
CLARA MEDICAL REPORT
==================

Report ID: ${report.id}
Generated: ${new Date(report.timestamp).toLocaleString()}

PATIENT SUMMARY
---------------
Primary Diagnosis: ${report.patientSummary.primaryDiagnosis}
Age: ${report.patientSummary.demographics.age || 'Not specified'}
Gender: ${report.patientSummary.demographics.gender || 'Not specified'}
Cancer Stage: ${report.patientSummary.cancerStage || 'Not specified'}
Performance Status: ${report.patientSummary.performanceStatus || 'Not specified'}

BIOMARKER ANALYSIS
------------------
${report.biomarkerAnalysis.keyBiomarkers.map((bio) => `${bio.name}: ${bio.result} (${bio.status})\n  Clinical Significance: ${bio.clinicalSignificance}`).join('\n\n')}

Molecular Profile: ${report.biomarkerAnalysis.molecularProfile}

CLINICAL TRIAL RECOMMENDATIONS
------------------------------
Total Matches: ${report.clinicalTrialRecommendations.totalMatches}
High Priority Trials: ${report.clinicalTrialRecommendations.highPriorityTrials.length}

${report.clinicalTrialRecommendations.highPriorityTrials.map((trial, i) => `${i + 1}. ${trial.title} (${trial.nctId})
   Phase: ${trial.phase} | Status: ${trial.status}
   Match Score: ${trial.matchScore}%
   Location: ${trial.location}
   Why Recommended: ${trial.whyRecommended.join(', ')}`).join('\n\n')}

TREATMENT SUMMARY
-----------------
Current Medications: ${report.treatmentSummary.currentMedications.join(', ') || 'None documented'}

Recommended Next Steps:
${report.treatmentSummary.recommendedNextSteps.map((step) => `• ${step}`).join('\n')}

REPORT METADATA
---------------
Extraction Confidence: ${report.metadata.extractionConfidence}%
Data Completeness: ${report.metadata.dataCompleteness}%
Files Processed: ${report.metadata.filesProcessed.join(', ')}

Limitations:
${report.metadata.limitations.map((limitation) => `• ${limitation}`).join('\n')}

Generated by: ${report.metadata.generatedBy} v${report.metadata.version}
`;
        // Simple text to PDF conversion
        // In production, use a proper PDF library
        return Buffer.from(content, 'utf-8');
    }
    catch (error) {
        console.error('PDF generation error:', error);
        throw error;
    }
}
export default router;
