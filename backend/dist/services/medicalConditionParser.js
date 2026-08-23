export class MedicalConditionParser {
    /**
     * Parse extracted medical data to identify key conditions for trial matching
     */
    static parseMedicalConditions(extractedData) {
        console.log('🔍 Parsing medical conditions for trial matching...');
        const primaryDiagnosis = extractedData.medicalConditions.primaryDiagnosis;
        // Identify cancer type and keywords
        const cancerInfo = this.identifyCancerType(primaryDiagnosis);
        // Extract biomarker requirements
        const biomarkerRequirements = this.extractBiomarkerRequirements(extractedData.biomarkers);
        // Determine stage requirements
        const stageRequirements = this.determineStageRequirements(extractedData.medicalConditions);
        // Generate search terms for database queries
        const searchTerms = this.generateSearchTerms(cancerInfo, extractedData);
        // Assess performance status needs
        const performanceStatusNeeded = this.assessPerformanceStatusNeeds(extractedData.performanceStatus);
        // Age considerations
        const ageConsiderations = this.getAgeConsiderations(extractedData.patientInfo.age);
        const parsedCondition = {
            condition: primaryDiagnosis,
            cancerType: cancerInfo.type,
            stage: extractedData.medicalConditions.stage,
            histology: extractedData.medicalConditions.histology,
            grade: extractedData.medicalConditions.grade,
            keywords: cancerInfo.keywords,
            searchTerms: searchTerms,
            trialEligibilityFactors: {
                biomarkerRequirements,
                stageRequirements,
                performanceStatusNeeded,
                ageConsiderations
            }
        };
        console.log(`✅ Parsed condition: ${cancerInfo.type || 'Unknown'} cancer`);
        console.log(`🔎 Search terms: ${searchTerms.slice(0, 3).join(', ')}...`);
        console.log(`🧬 Biomarker requirements: ${biomarkerRequirements.length} identified`);
        return parsedCondition;
    }
    /**
     * Identify cancer type from diagnosis
     */
    static identifyCancerType(diagnosis) {
        const lowerDiagnosis = diagnosis.toLowerCase();
        const cancerTypes = [
            {
                type: 'breast',
                patterns: ['breast', 'mammary', 'ductal carcinoma', 'lobular carcinoma'],
                keywords: ['breast cancer', 'ductal carcinoma', 'lobular carcinoma', 'triple negative', 'her2 positive', 'hormone receptor']
            },
            {
                type: 'lung',
                patterns: ['lung', 'pulmonary', 'bronchogenic', 'non-small cell', 'small cell', 'nsclc', 'sclc'],
                keywords: ['lung cancer', 'non-small cell lung cancer', 'small cell lung cancer', 'adenocarcinoma', 'squamous cell']
            },
            {
                type: 'prostate',
                patterns: ['prostate', 'prostatic'],
                keywords: ['prostate cancer', 'prostatic adenocarcinoma', 'castration resistant', 'hormone sensitive']
            },
            {
                type: 'colon',
                patterns: ['colon', 'colorectal', 'rectal', 'sigmoid', 'cecal'],
                keywords: ['colorectal cancer', 'colon cancer', 'rectal cancer', 'adenocarcinoma', 'microsatellite']
            },
            {
                type: 'pancreatic',
                patterns: ['pancreatic', 'pancreas'],
                keywords: ['pancreatic cancer', 'pancreatic adenocarcinoma', 'ductal adenocarcinoma']
            },
            {
                type: 'ovarian',
                patterns: ['ovarian', 'ovary'],
                keywords: ['ovarian cancer', 'epithelial ovarian', 'serous carcinoma', 'mucinous carcinoma']
            },
            {
                type: 'kidney',
                patterns: ['kidney', 'renal', 'nephro'],
                keywords: ['renal cell carcinoma', 'kidney cancer', 'clear cell carcinoma']
            },
            {
                type: 'liver',
                patterns: ['liver', 'hepatic', 'hepatocellular'],
                keywords: ['hepatocellular carcinoma', 'liver cancer', 'hepatic carcinoma']
            },
            {
                type: 'stomach',
                patterns: ['stomach', 'gastric'],
                keywords: ['gastric cancer', 'stomach cancer', 'gastric adenocarcinoma']
            },
            {
                type: 'bladder',
                patterns: ['bladder', 'urothelial'],
                keywords: ['bladder cancer', 'urothelial carcinoma', 'transitional cell carcinoma']
            }
        ];
        for (const cancer of cancerTypes) {
            for (const pattern of cancer.patterns) {
                if (lowerDiagnosis.includes(pattern)) {
                    return { type: cancer.type, keywords: cancer.keywords };
                }
            }
        }
        // Generic cancer keywords if specific type not found
        return {
            type: undefined,
            keywords: ['cancer', 'carcinoma', 'adenocarcinoma', 'neoplasm', 'tumor', 'oncology']
        };
    }
    /**
     * Extract biomarker requirements for trial matching
     */
    static extractBiomarkerRequirements(biomarkers) {
        const requirements = [];
        for (const biomarker of biomarkers) {
            if (biomarker.status === 'positive') {
                requirements.push(`${biomarker.name}_positive`);
                // Add specific requirements based on biomarker
                switch (biomarker.name.toLowerCase()) {
                    case 'her2':
                        requirements.push('HER2_targeted_therapy');
                        requirements.push('anti_HER2');
                        break;
                    case 'er':
                        if (biomarker.percentage && biomarker.percentage > 1) {
                            requirements.push('hormone_receptor_positive');
                            requirements.push('endocrine_therapy');
                        }
                        break;
                    case 'pr':
                        if (biomarker.percentage && biomarker.percentage > 1) {
                            requirements.push('hormone_receptor_positive');
                        }
                        break;
                    case 'ki-67':
                        if (biomarker.percentage && biomarker.percentage > 20) {
                            requirements.push('high_proliferation');
                        }
                        break;
                }
            }
            else if (biomarker.status === 'negative') {
                requirements.push(`${biomarker.name}_negative`);
                // Triple negative specific requirements
                if (['her2', 'er', 'pr'].includes(biomarker.name.toLowerCase())) {
                    requirements.push('triple_negative_candidate');
                }
            }
        }
        // Add combination requirements
        const positiveMarkers = biomarkers.filter(b => b.status === 'positive').map(b => b.name.toLowerCase());
        const negativeMarkers = biomarkers.filter(b => b.status === 'negative').map(b => b.name.toLowerCase());
        // Triple negative breast cancer
        if (negativeMarkers.includes('her2') && negativeMarkers.includes('er') && negativeMarkers.includes('pr')) {
            requirements.push('triple_negative_breast_cancer');
            requirements.push('TNBC');
        }
        // HER2 positive breast cancer
        if (positiveMarkers.includes('her2')) {
            requirements.push('HER2_positive_breast_cancer');
        }
        return [...new Set(requirements)]; // Remove duplicates
    }
    /**
     * Determine stage requirements for trials
     */
    static determineStageRequirements(conditions) {
        const requirements = [];
        if (!conditions.stage) {
            requirements.push('stage_not_specified');
            return requirements;
        }
        const stage = conditions.stage.toLowerCase();
        // Early stage
        if (stage.includes('i') && !stage.includes('ii') && !stage.includes('iii') && !stage.includes('iv')) {
            requirements.push('early_stage');
            requirements.push('stage_I');
        }
        // Stage II
        if (stage.includes('ii') && !stage.includes('iii') && !stage.includes('iv')) {
            requirements.push('locally_advanced');
            requirements.push('stage_II');
        }
        // Stage III
        if (stage.includes('iii') && !stage.includes('iv')) {
            requirements.push('locally_advanced');
            requirements.push('stage_III');
            requirements.push('neoadjuvant_candidate');
        }
        // Stage IV / Metastatic
        if (stage.includes('iv') || stage.includes('metastatic')) {
            requirements.push('metastatic');
            requirements.push('stage_IV');
            requirements.push('advanced_disease');
            requirements.push('palliative_intent');
        }
        // TNM staging
        if (stage.includes('t') && stage.includes('n') && stage.includes('m')) {
            requirements.push('TNM_staged');
        }
        return requirements;
    }
    /**
     * Generate search terms for database queries
     */
    static generateSearchTerms(cancerInfo, extractedData) {
        const searchTerms = [];
        // Add cancer type terms
        if (cancerInfo.type) {
            searchTerms.push(cancerInfo.type);
            searchTerms.push(`${cancerInfo.type} cancer`);
            searchTerms.push(`${cancerInfo.type} carcinoma`);
        }
        // Add general cancer terms
        searchTerms.push(...cancerInfo.keywords);
        // Add biomarker-specific terms
        for (const biomarker of extractedData.biomarkers) {
            if (biomarker.status === 'positive') {
                searchTerms.push(`${biomarker.name} positive`);
                searchTerms.push(`${biomarker.name}+`);
            }
        }
        // Add histology terms
        if (extractedData.medicalConditions.histology) {
            searchTerms.push(extractedData.medicalConditions.histology);
        }
        // Add stage-specific terms
        if (extractedData.medicalConditions.stage) {
            searchTerms.push(`stage ${extractedData.medicalConditions.stage}`);
            const stage = extractedData.medicalConditions.stage.toLowerCase();
            if (stage.includes('iv') || stage.includes('metastatic')) {
                searchTerms.push('metastatic');
                searchTerms.push('advanced');
            }
            else if (stage.includes('iii')) {
                searchTerms.push('locally advanced');
            }
            else if (stage.includes('i') || stage.includes('ii')) {
                searchTerms.push('early stage');
            }
        }
        // Add treatment-related terms
        searchTerms.push('targeted therapy');
        searchTerms.push('immunotherapy');
        searchTerms.push('precision medicine');
        // Remove duplicates and return
        return [...new Set(searchTerms.filter(term => term && term.length > 2))];
    }
    /**
     * Assess if performance status is needed for trial eligibility
     */
    static assessPerformanceStatusNeeds(performanceStatus) {
        // Most clinical trials require performance status
        return true;
    }
    /**
     * Get age-related considerations for trials
     */
    static getAgeConsiderations(age) {
        const considerations = [];
        if (!age) {
            considerations.push('age_not_specified');
            return considerations;
        }
        if (age < 18) {
            considerations.push('pediatric');
            considerations.push('under_18');
        }
        else if (age >= 18 && age < 65) {
            considerations.push('adult');
            considerations.push('18_to_64');
        }
        else if (age >= 65 && age < 75) {
            considerations.push('elderly');
            considerations.push('65_to_74');
        }
        else if (age >= 75) {
            considerations.push('geriatric');
            considerations.push('75_and_older');
        }
        // Specific age group considerations
        if (age >= 18) {
            considerations.push('adult_eligible');
        }
        if (age <= 70) {
            considerations.push('standard_age_eligible');
        }
        return considerations;
    }
    /**
     * Get condition-specific trial inclusion criteria hints
     */
    static getTrialInclusionHints(parsedCondition) {
        const hints = [];
        // Cancer type specific hints
        switch (parsedCondition.cancerType) {
            case 'breast':
                hints.push('Histologically confirmed invasive breast carcinoma');
                hints.push('Measurable disease per RECIST 1.1');
                if (parsedCondition.trialEligibilityFactors.biomarkerRequirements.includes('HER2_positive')) {
                    hints.push('HER2-positive disease (IHC 3+ or FISH amplified)');
                }
                break;
            case 'lung':
                hints.push('Histologically or cytologically confirmed lung cancer');
                hints.push('ECOG performance status 0-1');
                hints.push('Adequate organ function');
                break;
            default:
                hints.push('Histologically confirmed diagnosis');
                hints.push('Measurable disease');
                hints.push('Adequate performance status');
        }
        // Stage-specific hints
        if (parsedCondition.trialEligibilityFactors.stageRequirements.includes('metastatic')) {
            hints.push('Metastatic or unresectable disease');
            hints.push('Prior systemic therapy allowed');
        }
        else if (parsedCondition.trialEligibilityFactors.stageRequirements.includes('early_stage')) {
            hints.push('Resectable disease');
            hints.push('Adjuvant/neoadjuvant setting');
        }
        return hints;
    }
}
export default MedicalConditionParser;
