import { z } from 'zod';
export const validateRequest = (schema) => {
    return (req, res, next) => {
        try {
            const validatedData = schema.parse({
                body: req.body,
                query: req.query,
                params: req.params
            });
            req.body = validatedData.body || req.body;
            req.query = validatedData.query || req.query;
            req.params = validatedData.params || req.params;
            next();
        }
        catch (error) {
            if (error instanceof z.ZodError) {
                return res.status(400).json({
                    error: 'Validation Error',
                    message: 'Invalid request data',
                    details: error.errors.map(err => ({
                        field: err.path.join('.'),
                        message: err.message,
                        code: err.code
                    }))
                });
            }
            res.status(400).json({
                error: 'Validation Error',
                message: 'Invalid request format'
            });
        }
    };
};
// Common validation schemas
export const SearchTrialsSchema = z.object({
    query: z.object({
        q: z.string().optional(),
        condition: z.string().optional(),
        phase: z.enum(['EARLY_PHASE1', 'PHASE1', 'PHASE2', 'PHASE3', 'PHASE4', 'Phase 1', 'Phase 2', 'Phase 3', 'Phase 4']).optional(),
        status: z.enum(['RECRUITING', 'ACTIVE_NOT_RECRUITING', 'COMPLETED', 'SUSPENDED', 'TERMINATED', 'WITHDRAWN']).optional(),
        location: z.string().optional(),
        limit: z.string().transform(val => parseInt(val) || 50).optional(),
        offset: z.string().transform(val => parseInt(val) || 0).optional()
    })
});
export const PatientSchema = z.object({
    body: z.object({
        patient_id: z.string().min(1),
        demographics: z.object({
            age: z.number().min(0).max(150),
            gender: z.enum(['male', 'female', 'other']),
            race: z.string().optional(),
            ethnicity: z.string().optional(),
            height: z.number().positive().optional(),
            weight: z.number().positive().optional(),
            bmi: z.number().positive().optional()
        }),
        medical_history: z.object({
            conditions: z.array(z.object({
                name: z.string().min(1),
                icd_code: z.string().optional(),
                diagnosis_date: z.string(),
                status: z.enum(['active', 'resolved', 'chronic']),
                severity: z.enum(['mild', 'moderate', 'severe']).optional()
            })),
            surgeries: z.array(z.object({
                procedure: z.string(),
                date: z.string(),
                outcome: z.string()
            })).optional(),
            allergies: z.array(z.string()).optional(),
            family_history: z.array(z.object({
                relation: z.string(),
                condition: z.string(),
                age_at_diagnosis: z.number().optional()
            })).optional(),
            performance_status: z.object({
                ecog_score: z.number().min(0).max(5).optional(),
                karnofsky_score: z.number().min(0).max(100).optional(),
                assessment_date: z.string()
            }).optional()
        }),
        lab_results: z.array(z.object({
            test_name: z.string().min(1),
            value: z.union([z.number(), z.string()]),
            unit: z.string().optional(),
            reference_range: z.string().optional(),
            status: z.enum(['normal', 'high', 'low', 'critical']),
            test_date: z.string()
        })).optional(),
        imaging_data: z.array(z.object({
            study_type: z.string(),
            study_date: z.string(),
            findings: z.string(),
            impression: z.string(),
            follow_up_required: z.boolean()
        })).optional(),
        medications: z.array(z.object({
            name: z.string().min(1),
            dosage: z.string(),
            frequency: z.string(),
            start_date: z.string(),
            end_date: z.string().optional(),
            status: z.enum(['active', 'discontinued', 'completed'])
        })).optional()
    })
});
export const MatchingAnalysisSchema = z.object({
    body: z.object({
        patient_id: z.string().min(1),
        trial_id: z.string().min(1),
        include_explanation: z.boolean().optional()
    })
});
export const AIProcessingSchema = z.object({
    body: z.object({
        text: z.string().min(1),
        task: z.enum(['extract_criteria', 'analyze_patient', 'match_analysis', 'generate_explanation']),
        context: z.any().optional()
    })
});
export const NaturalLanguageQuerySchema = z.object({
    body: z.object({
        query: z.string().min(1),
        include_suggestions: z.boolean().optional()
    })
});
