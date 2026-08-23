import { z } from 'zod';
// Validation schemas for clinical trial data
export const ClinicalTrialValidationSchema = z.object({
    nct_id: z.string().regex(/^NCT\d{8}$/, 'NCT ID must follow format NCT12345678'),
    title: z.string().min(10, 'Title must be at least 10 characters').max(500, 'Title too long'),
    brief_summary: z.string().min(50, 'Brief summary must be at least 50 characters'),
    detailed_description: z.string().optional(),
    status: z.enum(['NOT_YET_RECRUITING', 'RECRUITING', 'ACTIVE_NOT_RECRUITING', 'COMPLETED', 'SUSPENDED', 'TERMINATED', 'WITHDRAWN']),
    phase: z.string().optional(),
    study_type: z.string().min(1, 'Study type is required'),
    conditions: z.array(z.string()).min(1, 'At least one condition must be specified'),
    eligibility_criteria: z.object({
        inclusion_criteria: z.array(z.string()),
        exclusion_criteria: z.array(z.string()),
        minimum_age: z.string().optional(),
        maximum_age: z.string().optional(),
        gender: z.enum(['All', 'Male', 'Female']),
        healthy_volunteers: z.boolean()
    }),
    locations: z.array(z.object({
        facility: z.string(),
        city: z.string(),
        state: z.string().optional(),
        country: z.string(),
        status: z.string()
    })).min(1, 'At least one location must be specified'),
    sponsors: z.array(z.object({
        name: z.string(),
        type: z.enum(['Lead Sponsor', 'Collaborator'])
    })).min(1, 'At least one sponsor must be specified'),
    primary_outcomes: z.array(z.object({
        measure: z.string(),
        time_frame: z.string(),
        description: z.string().optional()
    })).min(1, 'At least one primary outcome must be specified'),
    enrollment: z.number().min(1, 'Enrollment must be greater than 0'),
    url: z.string().url('Invalid URL format'),
    source: z.enum(['clinicaltrials.gov', 'manual', 'other']),
    keywords: z.array(z.string()),
    last_update_date: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Date must be in YYYY-MM-DD format')
});
export const PatientValidationSchema = z.object({
    id: z.string().uuid().optional(),
    user_id: z.string().uuid(),
    name: z.string().min(1, 'Patient name is required'),
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format'),
    gender: z.enum(['male', 'female', 'other']),
    medical_conditions: z.array(z.string()),
    medications: z.array(z.string()),
    allergies: z.array(z.string()),
    medical_history: z.string().optional(),
    biomarkers: z.record(z.string(), z.any()).optional(),
    performance_status: z.object({
        ecog: z.number().min(0).max(4).optional(),
        karnofsky: z.number().min(0).max(100).optional()
    }).optional(),
    lab_values: z.record(z.string(), z.object({
        value: z.number(),
        unit: z.string(),
        date: z.string(),
        normal_range: z.string().optional()
    })).optional()
});
export class DataValidator {
    validateClinicalTrial(data) {
        const result = {
            isValid: true,
            errors: [],
            warnings: [],
            suggestions: [],
            statistics: {
                total_records: 1,
                valid_records: 0,
                invalid_records: 0,
                completion_rate: 0
            }
        };
        try {
            // Basic schema validation
            const validation = ClinicalTrialValidationSchema.safeParse(data);
            if (!validation.success) {
                result.isValid = false;
                result.errors = validation.error.errors.map(err => `${err.path.join('.')}: ${err.message}`);
                result.statistics.invalid_records = 1;
                return result;
            }
            result.statistics.valid_records = 1;
            // Additional quality checks
            this.performQualityChecks(data, result);
            this.calculateCompletionRate(data, result);
        }
        catch (error) {
            result.isValid = false;
            result.errors.push(`Validation error: ${error}`);
            result.statistics.invalid_records = 1;
        }
        return result;
    }
    validatePatient(data) {
        const result = {
            isValid: true,
            errors: [],
            warnings: [],
            suggestions: [],
            statistics: {
                total_records: 1,
                valid_records: 0,
                invalid_records: 0,
                completion_rate: 0
            }
        };
        try {
            const validation = PatientValidationSchema.safeParse(data);
            if (!validation.success) {
                result.isValid = false;
                result.errors = validation.error.errors.map(err => `${err.path.join('.')}: ${err.message}`);
                result.statistics.invalid_records = 1;
                return result;
            }
            result.statistics.valid_records = 1;
            this.performPatientQualityChecks(data, result);
        }
        catch (error) {
            result.isValid = false;
            result.errors.push(`Patient validation error: ${error}`);
            result.statistics.invalid_records = 1;
        }
        return result;
    }
    validateBatch(dataArray, type) {
        const batchResult = {
            isValid: true,
            errors: [],
            warnings: [],
            suggestions: [],
            statistics: {
                total_records: dataArray.length,
                valid_records: 0,
                invalid_records: 0,
                completion_rate: 0
            }
        };
        const validateFunction = type === 'clinical_trial' ?
            this.validateClinicalTrial.bind(this) :
            this.validatePatient.bind(this);
        for (let i = 0; i < dataArray.length; i++) {
            const item = dataArray[i];
            const itemResult = validateFunction(item);
            if (itemResult.isValid) {
                batchResult.statistics.valid_records++;
            }
            else {
                batchResult.statistics.invalid_records++;
                batchResult.isValid = false;
                // Add record index to errors
                itemResult.errors.forEach(error => {
                    batchResult.errors.push(`Record ${i + 1}: ${error}`);
                });
            }
            // Aggregate warnings and suggestions
            batchResult.warnings.push(...itemResult.warnings.map(w => `Record ${i + 1}: ${w}`));
            batchResult.suggestions.push(...itemResult.suggestions.map(s => `Record ${i + 1}: ${s}`));
        }
        // Calculate overall completion rate
        const totalCompletionRate = dataArray.reduce((sum, _, index) => {
            const itemResult = validateFunction(dataArray[index]);
            return sum + itemResult.statistics.completion_rate;
        }, 0);
        batchResult.statistics.completion_rate = totalCompletionRate / dataArray.length;
        return batchResult;
    }
    performQualityChecks(data, result) {
        // Check for suspicious enrollment numbers
        if (data.enrollment > 10000) {
            result.warnings.push('Unusually high enrollment number - please verify');
        }
        if (data.enrollment < 10) {
            result.warnings.push('Very small enrollment number - may not be statistically significant');
        }
        // Check for missing important fields
        if (!data.detailed_description || data.detailed_description.length < 100) {
            result.suggestions.push('Consider adding more detailed description for better trial understanding');
        }
        if (!data.structured_criteria) {
            result.suggestions.push('Consider parsing eligibility criteria into structured format');
        }
        // Check for location completeness
        const incompleteLocations = data.locations.filter((loc) => !loc.facility || !loc.city || !loc.country);
        if (incompleteLocations.length > 0) {
            result.warnings.push(`${incompleteLocations.length} locations have incomplete address information`);
        }
        // Check for keyword optimization
        if (data.keywords.length < 3) {
            result.suggestions.push('Consider adding more keywords for better searchability');
        }
        // Validate dates
        if (data.start_date && data.completion_date) {
            const startDate = new Date(data.start_date);
            const completionDate = new Date(data.completion_date);
            if (completionDate < startDate) {
                result.errors.push('Completion date cannot be before start date');
            }
        }
        // Check for data freshness
        const lastUpdate = new Date(data.last_update_date);
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        if (lastUpdate < sixMonthsAgo) {
            result.warnings.push('Trial data is more than 6 months old - consider updating');
        }
    }
    performPatientQualityChecks(data, result) {
        // Age validation
        const birthDate = new Date(data.date_of_birth);
        const today = new Date();
        const age = today.getFullYear() - birthDate.getFullYear();
        if (age < 0 || age > 120) {
            result.errors.push('Invalid age calculated from date of birth');
        }
        if (age < 18) {
            result.warnings.push('Patient is under 18 - ensure appropriate consent procedures');
        }
        // Medical conditions check
        if (data.medical_conditions.length === 0) {
            result.warnings.push('No medical conditions specified - this may limit trial matching');
        }
        // Biomarker data completeness
        if (!data.biomarkers || Object.keys(data.biomarkers).length === 0) {
            result.suggestions.push('Consider adding biomarker data for better trial matching');
        }
        // Performance status check
        if (!data.performance_status) {
            result.suggestions.push('Consider adding performance status (ECOG/Karnofsky) for trial eligibility');
        }
        // Lab values freshness
        if (data.lab_values) {
            const oldLabValues = Object.values(data.lab_values).filter((lab) => {
                const labDate = new Date(lab.date);
                const threeMonthsAgo = new Date();
                threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
                return labDate < threeMonthsAgo;
            });
            if (oldLabValues.length > 0) {
                result.warnings.push(`${oldLabValues.length} lab values are more than 3 months old`);
            }
        }
    }
    calculateCompletionRate(data, result) {
        const requiredFields = [
            'nct_id', 'title', 'brief_summary', 'status', 'study_type',
            'conditions', 'eligibility_criteria', 'locations', 'sponsors',
            'primary_outcomes', 'enrollment', 'url', 'source', 'last_update_date'
        ];
        const optionalFields = [
            'detailed_description', 'phase', 'secondary_outcomes', 'keywords',
            'structured_criteria', 'cancer_specific', 'start_date', 'completion_date'
        ];
        let completedFields = 0;
        const totalFields = requiredFields.length + optionalFields.length;
        // Check required fields
        requiredFields.forEach(field => {
            if (data[field] !== undefined && data[field] !== null && data[field] !== '') {
                completedFields++;
            }
        });
        // Check optional fields
        optionalFields.forEach(field => {
            if (data[field] !== undefined && data[field] !== null && data[field] !== '') {
                completedFields++;
            }
        });
        result.statistics.completion_rate = Math.round((completedFields / totalFields) * 100);
        if (result.statistics.completion_rate < 70) {
            result.suggestions.push('Data completeness is below 70% - consider adding more information');
        }
    }
}
export class DataQualityMonitor {
    statistics = {
        total_processed: 0,
        validation_errors: 0,
        warnings: 0,
        completion_rates: [],
        processing_times: []
    };
    recordValidation(result, processingTime) {
        this.statistics.total_processed++;
        if (!result.isValid) {
            this.statistics.validation_errors++;
        }
        this.statistics.warnings += result.warnings.length;
        this.statistics.completion_rates.push(result.statistics.completion_rate);
        this.statistics.processing_times.push(processingTime);
    }
    getQualityReport() {
        const avgCompletionRate = this.statistics.completion_rates.length > 0 ?
            this.statistics.completion_rates.reduce((a, b) => a + b, 0) / this.statistics.completion_rates.length : 0;
        const avgProcessingTime = this.statistics.processing_times.length > 0 ?
            this.statistics.processing_times.reduce((a, b) => a + b, 0) / this.statistics.processing_times.length : 0;
        return {
            summary: {
                total_records_processed: this.statistics.total_processed,
                validation_error_rate: this.statistics.total_processed > 0 ?
                    (this.statistics.validation_errors / this.statistics.total_processed * 100).toFixed(2) + '%' : '0%',
                average_completion_rate: avgCompletionRate.toFixed(1) + '%',
                average_processing_time: avgProcessingTime.toFixed(2) + 'ms',
                warning_count: this.statistics.warnings
            },
            recommendations: this.generateRecommendations()
        };
    }
    generateRecommendations() {
        const recommendations = [];
        const errorRate = this.statistics.total_processed > 0 ?
            (this.statistics.validation_errors / this.statistics.total_processed) : 0;
        if (errorRate > 0.1) {
            recommendations.push('High validation error rate detected - review data sources and extraction logic');
        }
        const avgCompletionRate = this.statistics.completion_rates.length > 0 ?
            this.statistics.completion_rates.reduce((a, b) => a + b, 0) / this.statistics.completion_rates.length : 0;
        if (avgCompletionRate < 70) {
            recommendations.push('Low data completion rate - consider enhancing data extraction or requiring more fields');
        }
        const avgProcessingTime = this.statistics.processing_times.length > 0 ?
            this.statistics.processing_times.reduce((a, b) => a + b, 0) / this.statistics.processing_times.length : 0;
        if (avgProcessingTime > 5000) {
            recommendations.push('High processing time detected - consider optimizing validation logic or adding caching');
        }
        if (this.statistics.warnings > this.statistics.total_processed * 2) {
            recommendations.push('High warning count - review data quality and validation criteria');
        }
        return recommendations;
    }
    reset() {
        this.statistics = {
            total_processed: 0,
            validation_errors: 0,
            warnings: 0,
            completion_rates: [],
            processing_times: []
        };
    }
}
