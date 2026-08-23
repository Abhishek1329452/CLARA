import express from 'express';
import { validateRequest, PatientSchema } from '../middleware/validation.js';
import { requireAuth, extractUserId } from '../middleware/auth.js';
import { savePatient, getPatientsByUserId } from '../services/supabaseAdmin.js';
import { v4 as uuidv4 } from 'uuid';
const router = express.Router();
// POST /api/patients - Create a new patient profile
router.post('/', requireAuth, validateRequest(PatientSchema), async (req, res) => {
    try {
        const userId = extractUserId(req);
        const patientData = req.body;
        const newPatient = {
            id: uuidv4(),
            user_id: userId,
            ...patientData,
            created_at: new Date().toISOString()
        };
        const savedPatient = await savePatient(newPatient);
        // Remove sensitive data from response
        const responsePatient = {
            ...savedPatient,
            // Remove any internal fields if needed
        };
        res.status(201).json({
            success: true,
            data: responsePatient,
            message: 'Patient profile created successfully'
        });
    }
    catch (error) {
        console.error('Error creating patient:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to create patient',
            message: error.message
        });
    }
});
// GET /api/patients - Get all patient profiles for the authenticated user
router.get('/', requireAuth, async (req, res) => {
    try {
        const userId = extractUserId(req);
        const patients = await getPatientsByUserId(userId);
        res.json({
            success: true,
            data: {
                patients: patients,
                total_count: patients.length
            }
        });
    }
    catch (error) {
        console.error('Error fetching patients:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch patients',
            message: error.message
        });
    }
});
// GET /api/patients/:patientId - Get specific patient details
router.get('/:patientId', requireAuth, async (req, res) => {
    try {
        const { patientId } = req.params;
        const userId = extractUserId(req);
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patientId);
        if (!patient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found',
                message: 'Patient not found or access denied'
            });
        }
        res.json({
            success: true,
            data: patient
        });
    }
    catch (error) {
        console.error('Error fetching patient:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch patient',
            message: error.message
        });
    }
});
// PUT /api/patients/:patientId - Update patient profile
router.put('/:patientId', requireAuth, validateRequest(PatientSchema), async (req, res) => {
    try {
        const { patientId } = req.params;
        const userId = extractUserId(req);
        const updateData = req.body;
        // Verify patient belongs to user
        const userPatients = await getPatientsByUserId(userId);
        const existingPatient = userPatients.find(p => p.id === patientId);
        if (!existingPatient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found',
                message: 'Patient not found or access denied'
            });
        }
        const updatedPatient = {
            ...existingPatient,
            ...updateData,
            id: patientId, // Ensure ID doesn't change
            user_id: userId, // Ensure user_id doesn't change
            updated_at: new Date().toISOString()
        };
        // Note: You'd need to implement updatePatient in supabaseAdmin.ts
        // For now, we'll use savePatient which should handle upserts
        const savedPatient = await savePatient(updatedPatient);
        res.json({
            success: true,
            data: savedPatient,
            message: 'Patient profile updated successfully'
        });
    }
    catch (error) {
        console.error('Error updating patient:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update patient',
            message: error.message
        });
    }
});
// DELETE /api/patients/:patientId - Delete patient profile
router.delete('/:patientId', requireAuth, async (req, res) => {
    try {
        const { patientId } = req.params;
        const userId = extractUserId(req);
        // Verify patient belongs to user
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patientId);
        if (!patient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found',
                message: 'Patient not found or access denied'
            });
        }
        // Note: You'd need to implement deletePatient in supabaseAdmin.ts
        // For now, we'll return a placeholder response
        res.json({
            success: true,
            message: 'Patient profile deletion requested (not implemented)',
            data: {
                patient_id: patientId,
                status: 'pending_deletion'
            }
        });
    }
    catch (error) {
        console.error('Error deleting patient:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete patient',
            message: error.message
        });
    }
});
// POST /api/patients/upload - Upload patient data from file
router.post('/upload', requireAuth, async (req, res) => {
    try {
        const { file_data, file_type, patient_id } = req.body;
        const userId = extractUserId(req);
        if (!file_data || !file_type) {
            return res.status(400).json({
                success: false,
                error: 'Missing file data',
                message: 'file_data and file_type are required'
            });
        }
        // Basic validation of file types
        const allowedTypes = ['json', 'csv', 'hl7', 'fhir'];
        if (!allowedTypes.includes(file_type.toLowerCase())) {
            return res.status(400).json({
                success: false,
                error: 'Unsupported file type',
                message: `Supported types: ${allowedTypes.join(', ')}`
            });
        }
        // This is a placeholder for file processing logic
        // In a real implementation, you would:
        // 1. Parse the file based on its type
        // 2. Extract patient data
        // 3. Validate the data
        // 4. Create or update patient records
        let parsedData;
        try {
            if (file_type.toLowerCase() === 'json') {
                parsedData = typeof file_data === 'string' ? JSON.parse(file_data) : file_data;
            }
            else {
                // For other file types, you'd implement specific parsers
                throw new Error(`File type ${file_type} parsing not implemented`);
            }
        }
        catch (parseError) {
            return res.status(400).json({
                success: false,
                error: 'File parsing failed',
                message: 'Unable to parse the provided file data'
            });
        }
        res.json({
            success: true,
            data: {
                upload_id: uuidv4(),
                file_type: file_type,
                parsed_records: Array.isArray(parsedData) ? parsedData.length : 1,
                status: 'processed',
                preview: parsedData
            },
            message: 'File upload processed successfully (demo mode)'
        });
    }
    catch (error) {
        console.error('Error processing file upload:', error);
        res.status(500).json({
            success: false,
            error: 'File upload failed',
            message: error.message
        });
    }
});
// GET /api/patients/:patientId/summary - Get patient summary for matching
router.get('/:patientId/summary', requireAuth, async (req, res) => {
    try {
        const { patientId } = req.params;
        const userId = extractUserId(req);
        const userPatients = await getPatientsByUserId(userId);
        const patient = userPatients.find(p => p.id === patientId);
        if (!patient) {
            return res.status(404).json({
                success: false,
                error: 'Patient not found',
                message: 'Patient not found or access denied'
            });
        }
        // Create a summary suitable for trial matching
        const summary = {
            basic_info: {
                age: patient.demographics.age,
                gender: patient.demographics.gender,
                bmi: patient.demographics.bmi
            },
            medical_conditions: {
                active_conditions: patient.medical_history.conditions.filter(c => c.status === 'active'),
                total_conditions: patient.medical_history.conditions.length,
                primary_condition: patient.medical_history.conditions[0]?.name || 'Not specified'
            },
            performance_status: patient.medical_history.performance_status || null,
            lab_data: {
                total_tests: patient.lab_results?.length || 0,
                recent_abnormal: patient.lab_results?.filter(lab => lab.status !== 'normal' &&
                    new Date(lab.test_date) > new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)).length || 0
            },
            medications: {
                active_medications: patient.medications?.filter(med => med.status === 'active').length || 0,
                total_medications: patient.medications?.length || 0
            },
            eligibility_factors: {
                age_eligible_for_most_trials: patient.demographics.age >= 18 && patient.demographics.age <= 75,
                has_performance_status: !!patient.medical_history.performance_status,
                has_recent_labs: (patient.lab_results?.length || 0) > 0,
                has_documented_diagnosis: patient.medical_history.conditions.length > 0
            }
        };
        res.json({
            success: true,
            data: {
                patient_id: patientId,
                patient_identifier: patient.patient_id,
                summary: summary,
                last_updated: patient.updated_at || patient.created_at,
                matching_readiness: {
                    score: calculateMatchingReadiness(summary),
                    missing_elements: getMissingElements(summary)
                }
            }
        });
    }
    catch (error) {
        console.error('Error generating patient summary:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate summary',
            message: error.message
        });
    }
});
// Helper functions (would typically be in a separate utility file)
function calculateMatchingReadiness(summary) {
    let score = 0;
    let maxScore = 0;
    // Basic demographics (required)
    maxScore += 2;
    if (summary.basic_info.age)
        score += 1;
    if (summary.basic_info.gender)
        score += 1;
    // Medical conditions (critical)
    maxScore += 3;
    if (summary.medical_conditions.active_conditions.length > 0)
        score += 2;
    if (summary.medical_conditions.primary_condition !== 'Not specified')
        score += 1;
    // Performance status (important for many trials)
    maxScore += 2;
    if (summary.performance_status)
        score += 2;
    // Lab data (valuable for eligibility)
    maxScore += 2;
    if (summary.lab_data.total_tests > 0)
        score += 1;
    if (summary.lab_data.recent_abnormal !== undefined)
        score += 1;
    // Medications (helpful context)
    maxScore += 1;
    if (summary.medications.active_medications > 0)
        score += 1;
    return Math.round((score / maxScore) * 100) / 100;
}
function getMissingElements(summary) {
    const missing = [];
    if (!summary.performance_status) {
        missing.push('Performance status (ECOG or Karnofsky score)');
    }
    if (summary.lab_data.total_tests === 0) {
        missing.push('Laboratory results');
    }
    if (summary.medical_conditions.active_conditions.length === 0) {
        missing.push('Active medical conditions');
    }
    if (!summary.basic_info.bmi) {
        missing.push('BMI or height/weight measurements');
    }
    return missing;
}
export default router;
