import { GoogleGenerativeAI } from '@google/generative-ai';
import { z } from 'zod';
const FHIRExtractedDataSchema = z.object({
    patient: z.object({
        id: z.string().optional(),
        identifier: z.array(z.object({
            system: z.string().optional(),
            value: z.string()
        })).optional(),
        name: z.array(z.object({
            given: z.array(z.string()).optional(),
            family: z.string().optional(),
            text: z.string().optional()
        })).optional(),
        gender: z.enum(['male', 'female', 'other', 'unknown']).optional(),
        birthDate: z.string().optional(),
        address: z.array(z.object({
            text: z.string().optional(),
            city: z.string().optional(),
            state: z.string().optional(),
            postalCode: z.string().optional(),
            country: z.string().optional()
        })).optional(),
        telecom: z.array(z.object({
            system: z.string().optional(),
            value: z.string().optional(),
            use: z.string().optional()
        })).optional()
    }).optional(),
    conditions: z.array(z.object({
        id: z.string().optional(),
        code: z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional(),
            text: z.string().optional()
        }).optional(),
        subject: z.object({
            reference: z.string().optional()
        }).optional(),
        onsetDateTime: z.string().optional(),
        recordedDate: z.string().optional(),
        clinicalStatus: z.object({
            coding: z.array(z.object({
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        }).optional(),
        verificationStatus: z.object({
            coding: z.array(z.object({
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        }).optional(),
        category: z.array(z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        })).optional(),
        severity: z.object({
            coding: z.array(z.object({
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        }).optional(),
        stage: z.array(z.object({
            summary: z.object({
                coding: z.array(z.object({
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional(),
                text: z.string().optional()
            }).optional(),
            type: z.object({
                coding: z.array(z.object({
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional()
            }).optional()
        })).optional()
    })),
    observations: z.array(z.object({
        id: z.string().optional(),
        status: z.string().optional(),
        category: z.array(z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        })).optional(),
        code: z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional(),
            text: z.string().optional()
        }).optional(),
        subject: z.object({
            reference: z.string().optional()
        }).optional(),
        effectiveDateTime: z.string().optional(),
        valueQuantity: z.object({
            value: z.number().optional(),
            unit: z.string().optional(),
            system: z.string().optional(),
            code: z.string().optional()
        }).optional(),
        valueCodeableConcept: z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional(),
            text: z.string().optional()
        }).optional(),
        valueString: z.string().optional(),
        interpretation: z.array(z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        })).optional(),
        referenceRange: z.array(z.object({
            low: z.object({
                value: z.number().optional(),
                unit: z.string().optional()
            }).optional(),
            high: z.object({
                value: z.number().optional(),
                unit: z.string().optional()
            }).optional(),
            text: z.string().optional()
        })).optional(),
        component: z.array(z.object({
            code: z.object({
                coding: z.array(z.object({
                    system: z.string().optional(),
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional()
            }).optional(),
            valueQuantity: z.object({
                value: z.number().optional(),
                unit: z.string().optional()
            }).optional(),
            valueCodeableConcept: z.object({
                coding: z.array(z.object({
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional()
            }).optional()
        })).optional()
    })),
    medications: z.array(z.object({
        id: z.string().optional(),
        status: z.string().optional(),
        medicationCodeableConcept: z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional(),
            text: z.string().optional()
        }).optional(),
        subject: z.object({
            reference: z.string().optional()
        }).optional(),
        effectiveDateTime: z.string().optional(),
        effectivePeriod: z.object({
            start: z.string().optional(),
            end: z.string().optional()
        }).optional(),
        dosage: z.array(z.object({
            text: z.string().optional(),
            timing: z.object({
                repeat: z.object({
                    frequency: z.number().optional(),
                    period: z.number().optional(),
                    periodUnit: z.string().optional()
                }).optional()
            }).optional(),
            route: z.object({
                coding: z.array(z.object({
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional()
            }).optional(),
            doseAndRate: z.array(z.object({
                doseQuantity: z.object({
                    value: z.number().optional(),
                    unit: z.string().optional()
                }).optional()
            })).optional()
        })).optional()
    })),
    procedures: z.array(z.object({
        id: z.string().optional(),
        status: z.string().optional(),
        code: z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional(),
            text: z.string().optional()
        }).optional(),
        subject: z.object({
            reference: z.string().optional()
        }).optional(),
        performedDateTime: z.string().optional(),
        performedPeriod: z.object({
            start: z.string().optional(),
            end: z.string().optional()
        }).optional(),
        bodySite: z.array(z.object({
            coding: z.array(z.object({
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        })).optional(),
        outcome: z.object({
            coding: z.array(z.object({
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        }).optional()
    })),
    allergies: z.array(z.object({
        id: z.string().optional(),
        clinicalStatus: z.object({
            coding: z.array(z.object({
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        }).optional(),
        verificationStatus: z.object({
            coding: z.array(z.object({
                code: z.string().optional(),
                display: z.string().optional()
            })).optional()
        }).optional(),
        type: z.string().optional(),
        category: z.array(z.string()).optional(),
        code: z.object({
            coding: z.array(z.object({
                system: z.string().optional(),
                code: z.string().optional(),
                display: z.string().optional()
            })).optional(),
            text: z.string().optional()
        }).optional(),
        patient: z.object({
            reference: z.string().optional()
        }).optional(),
        reaction: z.array(z.object({
            substance: z.object({
                coding: z.array(z.object({
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional()
            }).optional(),
            manifestation: z.array(z.object({
                coding: z.array(z.object({
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional()
            })).optional(),
            severity: z.string().optional()
        })).optional()
    })),
    careTeam: z.array(z.object({
        id: z.string().optional(),
        status: z.string().optional(),
        subject: z.object({
            reference: z.string().optional()
        }).optional(),
        participant: z.array(z.object({
            role: z.array(z.object({
                coding: z.array(z.object({
                    code: z.string().optional(),
                    display: z.string().optional()
                })).optional()
            })).optional(),
            member: z.object({
                reference: z.string().optional(),
                display: z.string().optional()
            }).optional()
        })).optional()
    }))
});
export class FHIRDataExtractor {
    gemini;
    model;
    constructor() {
        this.gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.model = this.gemini.getGenerativeModel({
            model: 'gemini-1.5-flash',
            generationConfig: {
                temperature: 0.1,
                topK: 1,
                topP: 0.8,
                maxOutputTokens: 8192,
            }
        });
    }
    async extractFromFHIRJson(fhirData) {
        try {
            console.log('🔍 Processing FHIR JSON data...');
            let processedData;
            const errors = [];
            let confidenceScores = {};
            if (fhirData.resourceType === 'Bundle') {
                processedData = await this.processFHIRBundle(fhirData);
                confidenceScores.bundle_processing = 0.9;
            }
            else if (fhirData.resourceType) {
                processedData = await this.processFHIRResource(fhirData);
                confidenceScores.resource_processing = 0.8;
            }
            else {
                processedData = await this.processRawFHIRData(fhirData);
                confidenceScores.raw_processing = 0.6;
            }
            // Enhanced extraction using AI for complex nested data
            const enhancedData = await this.enhanceWithAI(processedData);
            confidenceScores.ai_enhancement = enhancedData.confidence;
            // Validate and structure the data
            const validationResult = this.validateFHIRData(enhancedData.data);
            return {
                extracted_data: validationResult.data,
                confidence_score: validationResult.confidence,
                extraction_errors: [...errors, ...validationResult.errors],
                processing_result: {
                    structured_data: enhancedData.data,
                    confidence_scores: confidenceScores,
                    detected_format: fhirData.resourceType || 'unknown'
                }
            };
        }
        catch (error) {
            console.error('Error extracting FHIR data:', error);
            throw new Error(`Failed to extract FHIR data: ${error.message}`);
        }
    }
    async processFHIRBundle(bundle) {
        console.log(`📦 Processing FHIR Bundle with ${bundle.entry?.length || 0} entries`);
        const extracted = {
            patient: null,
            conditions: [],
            observations: [],
            medications: [],
            procedures: [],
            allergies: [],
            careTeam: []
        };
        if (bundle.entry) {
            for (const entry of bundle.entry) {
                const resource = entry.resource;
                if (!resource || !resource.resourceType)
                    continue;
                switch (resource.resourceType) {
                    case 'Patient':
                        extracted.patient = this.extractPatientData(resource);
                        break;
                    case 'Condition':
                        extracted.conditions.push(this.extractConditionData(resource));
                        break;
                    case 'Observation':
                        extracted.observations.push(this.extractObservationData(resource));
                        break;
                    case 'MedicationStatement':
                    case 'MedicationRequest':
                        extracted.medications.push(this.extractMedicationData(resource));
                        break;
                    case 'Procedure':
                        extracted.procedures.push(this.extractProcedureData(resource));
                        break;
                    case 'AllergyIntolerance':
                        extracted.allergies.push(this.extractAllergyData(resource));
                        break;
                    case 'CareTeam':
                        extracted.careTeam.push(this.extractCareTeamData(resource));
                        break;
                }
            }
        }
        return extracted;
    }
    async processFHIRResource(resource) {
        console.log(`🔍 Processing single FHIR resource: ${resource.resourceType}`);
        const extracted = {
            patient: null,
            conditions: [],
            observations: [],
            medications: [],
            procedures: [],
            allergies: [],
            careTeam: []
        };
        switch (resource.resourceType) {
            case 'Patient':
                extracted.patient = this.extractPatientData(resource);
                break;
            case 'Condition':
                extracted.conditions.push(this.extractConditionData(resource));
                break;
            case 'Observation':
                extracted.observations.push(this.extractObservationData(resource));
                break;
            case 'MedicationStatement':
            case 'MedicationRequest':
                extracted.medications.push(this.extractMedicationData(resource));
                break;
            case 'Procedure':
                extracted.procedures.push(this.extractProcedureData(resource));
                break;
            case 'AllergyIntolerance':
                extracted.allergies.push(this.extractAllergyData(resource));
                break;
            case 'CareTeam':
                extracted.careTeam.push(this.extractCareTeamData(resource));
                break;
        }
        return extracted;
    }
    async processRawFHIRData(data) {
        console.log('🔧 Processing raw FHIR-like data structure');
        const extracted = {
            patient: data.patient || null,
            conditions: Array.isArray(data.conditions) ? data.conditions : [],
            observations: Array.isArray(data.observations) ? data.observations : [],
            medications: Array.isArray(data.medications) ? data.medications : [],
            procedures: Array.isArray(data.procedures) ? data.procedures : [],
            allergies: Array.isArray(data.allergies) ? data.allergies : [],
            careTeam: Array.isArray(data.careTeam) ? data.careTeam : []
        };
        return extracted;
    }
    extractPatientData(patient) {
        return {
            id: patient.id,
            identifier: patient.identifier || [],
            name: patient.name || [],
            gender: patient.gender,
            birthDate: patient.birthDate,
            address: patient.address || [],
            telecom: patient.telecom || []
        };
    }
    extractConditionData(condition) {
        return {
            id: condition.id,
            code: condition.code,
            subject: condition.subject,
            onsetDateTime: condition.onsetDateTime,
            recordedDate: condition.recordedDate,
            clinicalStatus: condition.clinicalStatus,
            verificationStatus: condition.verificationStatus,
            category: condition.category || [],
            severity: condition.severity,
            stage: condition.stage || []
        };
    }
    extractObservationData(observation) {
        return {
            id: observation.id,
            status: observation.status,
            category: observation.category || [],
            code: observation.code,
            subject: observation.subject,
            effectiveDateTime: observation.effectiveDateTime,
            valueQuantity: observation.valueQuantity,
            valueCodeableConcept: observation.valueCodeableConcept,
            valueString: observation.valueString,
            interpretation: observation.interpretation || [],
            referenceRange: observation.referenceRange || [],
            component: observation.component || []
        };
    }
    extractMedicationData(medication) {
        return {
            id: medication.id,
            status: medication.status,
            medicationCodeableConcept: medication.medicationCodeableConcept || medication.medication,
            subject: medication.subject,
            effectiveDateTime: medication.effectiveDateTime,
            effectivePeriod: medication.effectivePeriod,
            dosage: medication.dosage || []
        };
    }
    extractProcedureData(procedure) {
        return {
            id: procedure.id,
            status: procedure.status,
            code: procedure.code,
            subject: procedure.subject,
            performedDateTime: procedure.performedDateTime,
            performedPeriod: procedure.performedPeriod,
            bodySite: procedure.bodySite || [],
            outcome: procedure.outcome
        };
    }
    extractAllergyData(allergy) {
        return {
            id: allergy.id,
            clinicalStatus: allergy.clinicalStatus,
            verificationStatus: allergy.verificationStatus,
            type: allergy.type,
            category: allergy.category || [],
            code: allergy.code,
            patient: allergy.patient,
            reaction: allergy.reaction || []
        };
    }
    extractCareTeamData(careTeam) {
        return {
            id: careTeam.id,
            status: careTeam.status,
            subject: careTeam.subject,
            participant: careTeam.participant || []
        };
    }
    async enhanceWithAI(fhirData) {
        try {
            const prompt = `
You are a medical AI assistant specializing in FHIR (Fast Healthcare Interoperability Resources) data analysis.
Analyze the following FHIR data and enhance it with clinical insights and structured medical information.

IMPORTANT:
1. Return ONLY valid JSON, no additional text
2. Focus on extracting clinically relevant information
3. Identify cancer-related biomarkers, staging, and treatment information
4. Extract performance status indicators (ECOG, Karnofsky)
5. Identify medication regimens and their purposes
6. Extract lab values and their clinical significance

FHIR Data to analyze:
${JSON.stringify(fhirData, null, 2)}

Return enhanced data in this JSON format:
{
  "enhanced_patient": {
    "demographics": {
      "age": number or null,
      "gender": "string or null",
      "name": "string or null"
    },
    "clinical_summary": {
      "primary_diagnoses": ["string"],
      "cancer_type": "string or null",
      "cancer_stage": "string or null",
      "ecog_score": number or null,
      "karnofsky_score": number or null
    }
  },
  "clinical_data": {
    "conditions": [
      {
        "name": "string",
        "code": "string or null",
        "stage": "string or null",
        "status": "string or null",
        "oncology_related": boolean
      }
    ],
    "key_observations": [
      {
        "test_name": "string",
        "value": "string",
        "unit": "string or null",
        "abnormal": boolean,
        "clinical_significance": "string or null"
      }
    ],
    "biomarkers": [
      {
        "name": "string",
        "result": "string",
        "positive": boolean or null,
        "percentage": number or null
      }
    ],
    "medications": [
      {
        "name": "string",
        "purpose": "string or null",
        "oncology_related": boolean
      }
    ]
  },
  "trial_matching_data": {
    "inclusion_factors": ["string"],
    "exclusion_factors": ["string"],
    "performance_status": "string or null",
    "prior_treatments": ["string"]
  }
}`;
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const enhancedText = response.text();
            const cleanedText = enhancedText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            const enhancedData = JSON.parse(cleanedText);
            return {
                data: { ...fhirData, ...enhancedData },
                confidence: 0.85
            };
        }
        catch (error) {
            console.error('AI enhancement failed:', error);
            return {
                data: fhirData,
                confidence: 0.6
            };
        }
    }
    validateFHIRData(data) {
        const errors = [];
        let confidence = 1.0;
        try {
            const validatedData = FHIRExtractedDataSchema.parse(data);
            // Calculate confidence based on data completeness
            const completeness = this.calculateFHIRDataCompleteness(validatedData);
            confidence = Math.max(0.4, completeness);
            return {
                data: validatedData,
                confidence,
                errors
            };
        }
        catch (error) {
            if (error instanceof z.ZodError) {
                error.errors.forEach(err => {
                    errors.push(`${err.path.join('.')}: ${err.message}`);
                });
                confidence = 0.3;
            }
            // Return default structure for invalid data
            const defaultData = {
                patient: undefined,
                conditions: [],
                observations: [],
                medications: [],
                procedures: [],
                allergies: [],
                careTeam: []
            };
            return {
                data: defaultData,
                confidence,
                errors
            };
        }
    }
    calculateFHIRDataCompleteness(data) {
        let totalSections = 7;
        let filledSections = 0;
        if (data.patient)
            filledSections++;
        if (data.conditions.length > 0)
            filledSections++;
        if (data.observations.length > 0)
            filledSections++;
        if (data.medications.length > 0)
            filledSections++;
        if (data.procedures.length > 0)
            filledSections++;
        if (data.allergies.length > 0)
            filledSections++;
        if (data.careTeam.length > 0)
            filledSections++;
        return filledSections / totalSections;
    }
    async extractFromFHIRXml(xmlContent) {
        // For XML FHIR, we would need an XML parser
        // For now, return a basic structure indicating XML format detected
        return {
            extracted_data: {
                patient: undefined,
                conditions: [],
                observations: [],
                medications: [],
                procedures: [],
                allergies: [],
                careTeam: []
            },
            confidence_score: 0.2,
            extraction_errors: ['XML FHIR parsing not yet implemented'],
            processing_result: {
                structured_data: null,
                confidence_scores: { xml_processing: 0.2 },
                detected_format: 'fhir_xml'
            }
        };
    }
}
export const fhirDataExtractor = new FHIRDataExtractor();
