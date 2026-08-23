import pdf from 'pdf-parse';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { promises as fs } from 'fs';
import path from 'path';
import { z } from 'zod';
const PathologyDataSchema = z.object({
    specimen_info: z.object({
        specimen_id: z.string().optional(),
        collection_date: z.string().optional(),
        specimen_type: z.string().optional(),
        anatomic_site: z.string().optional(),
        procedure_type: z.string().optional(),
        specimen_size: z.string().optional()
    }),
    diagnosis: z.object({
        primary_diagnosis: z.string().optional(),
        histologic_type: z.string().optional(),
        grade: z.string().optional(),
        differentiation: z.string().optional(),
        tumor_size: z.string().optional(),
        invasion_depth: z.string().optional(),
        margins: z.object({
            status: z.string().optional(),
            distance: z.string().optional(),
            involved_margins: z.array(z.string()).optional()
        }).optional()
    }),
    staging: z.object({
        tnm_staging: z.object({
            t_stage: z.string().optional(),
            n_stage: z.string().optional(),
            m_stage: z.string().optional(),
            overall_stage: z.string().optional()
        }).optional(),
        ajcc_stage: z.string().optional(),
        stage_group: z.string().optional(),
        pathologic_stage: z.string().optional()
    }),
    lymph_nodes: z.object({
        nodes_examined: z.number().optional(),
        nodes_positive: z.number().optional(),
        largest_metastasis: z.string().optional(),
        extranodal_extension: z.boolean().optional(),
        sentinel_node_status: z.string().optional()
    }).optional(),
    biomarkers: z.array(z.object({
        name: z.string(),
        result: z.string(),
        methodology: z.string().optional(),
        percentage: z.number().optional(),
        intensity: z.string().optional(),
        interpretation: z.string().optional(),
        prognostic_significance: z.string().optional(),
        therapeutic_implications: z.string().optional()
    })),
    molecular_testing: z.object({
        msi_status: z.string().optional(),
        mmr_proteins: z.array(z.object({
            protein: z.string(),
            status: z.string()
        })).optional(),
        her2_testing: z.object({
            ihc_score: z.string().optional(),
            fish_ratio: z.number().optional(),
            interpretation: z.string().optional()
        }).optional(),
        hormone_receptors: z.object({
            er_status: z.string().optional(),
            er_percentage: z.number().optional(),
            pr_status: z.string().optional(),
            pr_percentage: z.number().optional()
        }).optional(),
        other_markers: z.array(z.object({
            marker: z.string(),
            result: z.string(),
            method: z.string().optional()
        })).optional()
    }).optional(),
    special_studies: z.array(z.object({
        study_type: z.string(),
        methodology: z.string().optional(),
        results: z.string(),
        interpretation: z.string().optional()
    })),
    microscopic_description: z.object({
        tumor_architecture: z.string().optional(),
        cellular_features: z.string().optional(),
        mitotic_rate: z.string().optional(),
        necrosis: z.string().optional(),
        inflammation: z.string().optional(),
        vascular_invasion: z.boolean().optional(),
        perineural_invasion: z.boolean().optional(),
        background_tissue: z.string().optional()
    }).optional(),
    synoptic_report: z.object({
        protocol_used: z.string().optional(),
        required_elements: z.array(z.object({
            element: z.string(),
            value: z.string()
        })).optional(),
        additional_findings: z.string().optional()
    }).optional(),
    pathologist_info: z.object({
        pathologist_name: z.string().optional(),
        institution: z.string().optional(),
        report_date: z.string().optional(),
        accession_number: z.string().optional()
    }),
    clinical_correlation: z.object({
        clinical_history: z.string().optional(),
        relevant_findings: z.string().optional(),
        recommendations: z.array(z.string()).optional(),
        follow_up_suggested: z.array(z.string()).optional(),
        additional_testing: z.array(z.string()).optional()
    }).optional(),
    quality_indicators: z.object({
        adequacy: z.string().optional(),
        fixation_quality: z.string().optional(),
        tissue_integrity: z.string().optional(),
        diagnostic_confidence: z.string().optional()
    }).optional()
});
export class PathologyReportExtractor {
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
    async extractFromPDF(filePath) {
        try {
            console.log(`🔬 Extracting pathology data from: ${path.basename(filePath)}`);
            // Extract text from PDF
            const pdfBuffer = await fs.readFile(filePath);
            const pdfData = await pdf(pdfBuffer);
            const rawText = pdfData.text;
            console.log(`📝 Extracted ${rawText.length} characters from pathology report`);
            // Detect cancer type and pathology report type
            const cancerType = this.detectCancerType(rawText);
            const reportType = this.detectReportType(rawText);
            console.log(`🎯 Detected cancer type: ${cancerType || 'unknown'}`);
            console.log(`📋 Detected report type: ${reportType}`);
            // Extract structured pathology data using AI
            const extractionResult = await this.extractStructuredPathologyData(rawText, cancerType, reportType);
            // Validate and enhance the data
            const validationResult = this.validatePathologyData(extractionResult.data);
            // Calculate confidence scores for different aspects
            const confidenceScores = {
                text_extraction: 0.95,
                ai_processing: extractionResult.confidence,
                staging_extraction: this.calculateStagingConfidence(validationResult.data),
                biomarker_extraction: this.calculateBiomarkerConfidence(validationResult.data),
                overall_structure: validationResult.confidence
            };
            return {
                raw_text: rawText,
                structured_data: validationResult.data,
                confidence_score: validationResult.confidence,
                extraction_errors: validationResult.errors,
                processing_result: {
                    extracted_text: rawText,
                    structured_data: validationResult.data,
                    confidence_scores: confidenceScores,
                    detected_cancer_type: cancerType,
                    staging_confidence: confidenceScores.staging_extraction,
                    biomarker_confidence: confidenceScores.biomarker_extraction
                }
            };
        }
        catch (error) {
            console.error('Error extracting pathology data:', error);
            throw new Error(`Failed to extract pathology data: ${error.message}`);
        }
    }
    detectCancerType(text) {
        const cancerTypes = {
            'breast': ['breast', 'mammary', 'ductal carcinoma', 'lobular carcinoma', 'invasive ductal'],
            'lung': ['lung', 'pulmonary', 'adenocarcinoma of lung', 'squamous cell carcinoma of lung', 'nsclc', 'sclc'],
            'prostate': ['prostate', 'prostatic', 'adenocarcinoma of prostate'],
            'colorectal': ['colon', 'rectal', 'colorectal', 'adenocarcinoma of colon'],
            'glioblastoma': ['glioblastoma', 'gbm', 'astrocytoma', 'brain tumor', 'glioma'],
            'melanoma': ['melanoma', 'malignant melanoma', 'cutaneous melanoma'],
            'ovarian': ['ovarian', 'ovary', 'serous carcinoma', 'mucinous carcinoma'],
            'pancreatic': ['pancreatic', 'pancreas', 'ductal adenocarcinoma']
        };
        const lowerText = text.toLowerCase();
        for (const [type, keywords] of Object.entries(cancerTypes)) {
            if (keywords.some(keyword => lowerText.includes(keyword))) {
                return type;
            }
        }
        return null;
    }
    detectReportType(text) {
        const reportTypes = {
            'surgical': ['surgical pathology', 'excision', 'resection', 'mastectomy', 'lumpectomy'],
            'biopsy': ['biopsy', 'core needle', 'fine needle', 'needle biopsy'],
            'cytology': ['cytology', 'cytologic', 'pap smear', 'fluid cytology'],
            'frozen': ['frozen section', 'intraoperative', 'rapid diagnosis'],
            'autopsy': ['autopsy', 'post-mortem', 'necropsy']
        };
        const lowerText = text.toLowerCase();
        for (const [type, keywords] of Object.entries(reportTypes)) {
            if (keywords.some(keyword => lowerText.includes(keyword))) {
                return type;
            }
        }
        return 'surgical';
    }
    async extractStructuredPathologyData(text, cancerType, reportType) {
        const prompt = `
You are an expert pathologist and medical AI assistant specializing in pathology report analysis.
Extract comprehensive structured data from the following pathology report.

IMPORTANT INSTRUCTIONS:
1. Return ONLY valid JSON, no additional text or markdown
2. Extract ALL relevant pathological findings, staging, and biomarker information
3. Pay special attention to TNM staging, grade, margins, and molecular markers
4. Include prognostic and therapeutic implications when mentioned
5. Focus on cancer-specific biomarkers for ${cancerType || 'the detected cancer type'}
6. Extract numerical values with proper units

Cancer Type Context: ${cancerType || 'Unknown'}
Report Type: ${reportType}

REQUIRED JSON SCHEMA:
{
  "specimen_info": {
    "specimen_id": "string or null",
    "collection_date": "YYYY-MM-DD or null",
    "specimen_type": "string or null",
    "anatomic_site": "string or null",
    "procedure_type": "string or null",
    "specimen_size": "string or null"
  },
  "diagnosis": {
    "primary_diagnosis": "string or null",
    "histologic_type": "string or null",
    "grade": "string or null",
    "differentiation": "string or null",
    "tumor_size": "string or null",
    "invasion_depth": "string or null",
    "margins": {
      "status": "negative|positive|close|indeterminate or null",
      "distance": "string or null",
      "involved_margins": ["string"]
    }
  },
  "staging": {
    "tnm_staging": {
      "t_stage": "string or null",
      "n_stage": "string or null",
      "m_stage": "string or null",
      "overall_stage": "string or null"
    },
    "ajcc_stage": "string or null",
    "stage_group": "string or null",
    "pathologic_stage": "string or null"
  },
  "lymph_nodes": {
    "nodes_examined": "number or null",
    "nodes_positive": "number or null",
    "largest_metastasis": "string or null",
    "extranodal_extension": "boolean or null",
    "sentinel_node_status": "string or null"
  },
  "biomarkers": [
    {
      "name": "string",
      "result": "string",
      "methodology": "string or null",
      "percentage": "number or null",
      "intensity": "weak|moderate|strong or null",
      "interpretation": "string or null",
      "prognostic_significance": "string or null",
      "therapeutic_implications": "string or null"
    }
  ],
  "molecular_testing": {
    "msi_status": "MSI-H|MSS|unknown or null",
    "mmr_proteins": [
      {
        "protein": "MLH1|MSH2|MSH6|PMS2",
        "status": "retained|lost|indeterminate"
      }
    ],
    "her2_testing": {
      "ihc_score": "0|1+|2+|3+ or null",
      "fish_ratio": "number or null",
      "interpretation": "positive|negative|equivocal or null"
    },
    "hormone_receptors": {
      "er_status": "positive|negative or null",
      "er_percentage": "number or null",
      "pr_status": "positive|negative or null",
      "pr_percentage": "number or null"
    },
    "other_markers": [
      {
        "marker": "string",
        "result": "string",
        "method": "string or null"
      }
    ]
  },
  "special_studies": [
    {
      "study_type": "string",
      "methodology": "string or null",
      "results": "string",
      "interpretation": "string or null"
    }
  ],
  "microscopic_description": {
    "tumor_architecture": "string or null",
    "cellular_features": "string or null",
    "mitotic_rate": "string or null",
    "necrosis": "string or null",
    "inflammation": "string or null",
    "vascular_invasion": "boolean or null",
    "perineural_invasion": "boolean or null",
    "background_tissue": "string or null"
  },
  "synoptic_report": {
    "protocol_used": "string or null",
    "required_elements": [
      {
        "element": "string",
        "value": "string"
      }
    ],
    "additional_findings": "string or null"
  },
  "pathologist_info": {
    "pathologist_name": "string or null",
    "institution": "string or null",
    "report_date": "YYYY-MM-DD or null",
    "accession_number": "string or null"
  },
  "clinical_correlation": {
    "clinical_history": "string or null",
    "relevant_findings": "string or null",
    "recommendations": ["string"],
    "follow_up_suggested": ["string"],
    "additional_testing": ["string"]
  },
  "quality_indicators": {
    "adequacy": "adequate|inadequate|suboptimal or null",
    "fixation_quality": "optimal|suboptimal|poor or null",
    "tissue_integrity": "good|fair|poor or null",
    "diagnostic_confidence": "high|moderate|low or null"
  }
}

PATHOLOGY REPORT TEXT:
${text}

Extract the information and return ONLY the JSON response:`;
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const extractedText = response.text();
            const cleanedText = extractedText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();
            const parsedData = JSON.parse(cleanedText);
            return {
                data: parsedData,
                confidence: 0.9
            };
        }
        catch (error) {
            console.error('Error in AI extraction:', error);
            return {
                data: this.createFallbackPathologyData(text),
                confidence: 0.4
            };
        }
    }
    createFallbackPathologyData(text) {
        console.warn('Using fallback pathology extraction');
        return {
            specimen_info: {
                specimen_id: this.extractSpecimenId(text),
                collection_date: null,
                specimen_type: this.extractSpecimenType(text),
                anatomic_site: null,
                procedure_type: null,
                specimen_size: null
            },
            diagnosis: {
                primary_diagnosis: this.extractPrimaryDiagnosis(text),
                histologic_type: null,
                grade: this.extractGrade(text),
                differentiation: null,
                tumor_size: this.extractTumorSize(text),
                invasion_depth: null,
                margins: null
            },
            staging: {
                tnm_staging: {
                    t_stage: this.extractTStage(text),
                    n_stage: this.extractNStage(text),
                    m_stage: null,
                    overall_stage: null
                },
                ajcc_stage: null,
                stage_group: null,
                pathologic_stage: null
            },
            lymph_nodes: null,
            biomarkers: [],
            molecular_testing: null,
            special_studies: [],
            microscopic_description: null,
            synoptic_report: null,
            pathologist_info: {
                pathologist_name: null,
                institution: null,
                report_date: null,
                accession_number: this.extractAccessionNumber(text)
            },
            clinical_correlation: null,
            quality_indicators: null
        };
    }
    // Fallback extraction methods
    extractSpecimenId(text) {
        const regex = /(?:specimen|sample)\s*(?:id|number)[\s:]*([A-Z0-9-]+)/i;
        const match = text.match(regex);
        return match ? match[1] : null;
    }
    extractSpecimenType(text) {
        const types = ['biopsy', 'excision', 'resection', 'mastectomy', 'lumpectomy'];
        for (const type of types) {
            if (text.toLowerCase().includes(type)) {
                return type;
            }
        }
        return null;
    }
    extractPrimaryDiagnosis(text) {
        const regex = /(?:diagnosis|impression)[\s:]*([^\n.]+(?:carcinoma|adenocarcinoma|sarcoma|lymphoma|melanoma)[^\n.]*)/i;
        const match = text.match(regex);
        return match ? match[1].trim() : null;
    }
    extractGrade(text) {
        const regex = /grade[\s:]*([1-4]|I{1,3}V?|low|intermediate|high)/i;
        const match = text.match(regex);
        return match ? match[1] : null;
    }
    extractTumorSize(text) {
        const regex = /(?:tumor|mass)\s+(?:size|measures?)[\s:]*([0-9.]+\s*(?:cm|mm))/i;
        const match = text.match(regex);
        return match ? match[1] : null;
    }
    extractTStage(text) {
        const regex = /T([0-4][a-c]?)/i;
        const match = text.match(regex);
        return match ? `T${match[1]}` : null;
    }
    extractNStage(text) {
        const regex = /N([0-3][a-c]?)/i;
        const match = text.match(regex);
        return match ? `N${match[1]}` : null;
    }
    extractAccessionNumber(text) {
        const regex = /(?:accession|acc)\s*(?:number|#)[\s:]*([A-Z0-9-]+)/i;
        const match = text.match(regex);
        return match ? match[1] : null;
    }
    validatePathologyData(data) {
        const errors = [];
        let confidence = 1.0;
        try {
            const validatedData = PathologyDataSchema.parse(data);
            // Calculate confidence based on data completeness and quality
            const completeness = this.calculatePathologyDataCompleteness(validatedData);
            confidence = Math.max(0.3, completeness);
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
                confidence = 0.2;
            }
            // Return minimal structure for invalid data
            const defaultData = {
                specimen_info: {
                    specimen_id: null,
                    collection_date: null,
                    specimen_type: null,
                    anatomic_site: null,
                    procedure_type: null,
                    specimen_size: null
                },
                diagnosis: {
                    primary_diagnosis: null,
                    histologic_type: null,
                    grade: null,
                    differentiation: null,
                    tumor_size: null,
                    invasion_depth: null,
                    margins: null
                },
                staging: {
                    tnm_staging: null,
                    ajcc_stage: null,
                    stage_group: null,
                    pathologic_stage: null
                },
                lymph_nodes: null,
                biomarkers: [],
                molecular_testing: null,
                special_studies: [],
                microscopic_description: null,
                synoptic_report: null,
                pathologist_info: {
                    pathologist_name: null,
                    institution: null,
                    report_date: null,
                    accession_number: null
                },
                clinical_correlation: null,
                quality_indicators: null
            };
            return {
                data: defaultData,
                confidence,
                errors
            };
        }
    }
    calculatePathologyDataCompleteness(data) {
        let totalSections = 0;
        let filledSections = 0;
        // Check main sections
        const sections = [
            data.specimen_info,
            data.diagnosis,
            data.staging,
            data.pathologist_info
        ];
        sections.forEach(section => {
            totalSections++;
            if (section && Object.values(section).some(v => v !== null && v !== undefined)) {
                filledSections++;
            }
        });
        // Check arrays
        totalSections += 2;
        if (data.biomarkers.length > 0)
            filledSections++;
        if (data.special_studies.length > 0)
            filledSections++;
        // Check optional sections
        const optionalSections = [
            data.lymph_nodes,
            data.molecular_testing,
            data.microscopic_description,
            data.synoptic_report,
            data.clinical_correlation,
            data.quality_indicators
        ];
        optionalSections.forEach(section => {
            if (section) {
                totalSections++;
                filledSections++;
            }
        });
        return totalSections > 0 ? filledSections / totalSections : 0;
    }
    calculateStagingConfidence(data) {
        let stagingElements = 0;
        let filledElements = 0;
        if (data.staging.tnm_staging) {
            const tnm = data.staging.tnm_staging;
            stagingElements += 4;
            if (tnm.t_stage)
                filledElements++;
            if (tnm.n_stage)
                filledElements++;
            if (tnm.m_stage)
                filledElements++;
            if (tnm.overall_stage)
                filledElements++;
        }
        stagingElements += 3;
        if (data.staging.ajcc_stage)
            filledElements++;
        if (data.staging.stage_group)
            filledElements++;
        if (data.staging.pathologic_stage)
            filledElements++;
        return stagingElements > 0 ? filledElements / stagingElements : 0;
    }
    calculateBiomarkerConfidence(data) {
        if (data.biomarkers.length === 0)
            return 0;
        let totalFields = 0;
        let filledFields = 0;
        data.biomarkers.forEach(biomarker => {
            totalFields += 3; // name, result, interpretation are key fields
            if (biomarker.name)
                filledFields++;
            if (biomarker.result)
                filledFields++;
            if (biomarker.interpretation)
                filledFields++;
        });
        return totalFields > 0 ? filledFields / totalFields : 0;
    }
}
export const pathologyReportExtractor = new PathologyReportExtractor();
