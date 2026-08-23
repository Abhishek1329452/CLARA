import fs from 'fs';
import path from 'path';
import { GoogleGenerativeAI } from '@google/generative-ai';
export class CleanPDFExtractor {
    static gemini = null;
    static isInitialized = false;
    static async initialize() {
        if (this.isInitialized)
            return;
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            console.warn('⚠️ Gemini API key not found. PDF extraction will use text fallback only.');
            this.isInitialized = true;
            return;
        }
        try {
            this.gemini = new GoogleGenerativeAI(apiKey);
            // Test the connection
            const model = this.gemini.getGenerativeModel({ model: 'gemini-1.5-flash' });
            await model.generateContent('Test');
            console.log('✅ Gemini AI initialized successfully');
            this.isInitialized = true;
        }
        catch (error) {
            console.warn('⚠️ Gemini AI initialization failed:', error.message);
            this.gemini = null;
            this.isInitialized = true;
        }
    }
    /**
     * Extract medical data from PDF files
     */
    static async extractFromPDFs(filePaths) {
        await this.initialize();
        console.log(`📄 Processing ${filePaths.length} PDF file(s)...`);
        let allText = '';
        let totalCharacters = 0;
        const processedFiles = [];
        // Extract text from all PDFs
        for (const filePath of filePaths) {
            try {
                console.log(`🔍 Extracting from: ${path.basename(filePath)}`);
                const extractedText = await this.extractTextFromFile(filePath);
                allText += extractedText + '\n\n';
                totalCharacters += extractedText.length;
                processedFiles.push({
                    filename: path.basename(filePath),
                    characters: extractedText.length,
                    success: extractedText.length > 0
                });
                console.log(`✅ Extracted ${extractedText.length} characters from ${path.basename(filePath)}`);
            }
            catch (error) {
                console.error(`❌ Failed to process ${path.basename(filePath)}:`, error.message);
                processedFiles.push({
                    filename: path.basename(filePath),
                    characters: 0,
                    success: false,
                    error: error.message
                });
            }
        }
        if (totalCharacters === 0) {
            throw new Error('No text could be extracted from any PDF files');
        }
        console.log(`📊 Total extracted: ${totalCharacters} characters from ${processedFiles.length} files`);
        // Parse medical data using AI
        console.log('🧠 Parsing medical data...');
        const extractedData = await this.parseMedicalData(allText);
        extractedData.extractionMetadata = {
            confidence: this.calculateConfidence(extractedData, totalCharacters),
            processingMethod: this.gemini ? 'AI-Enhanced' : 'Text-Based',
            timestamp: new Date().toISOString(),
            charactersExtracted: totalCharacters
        };
        console.log(`✅ Medical data extraction completed with ${extractedData.extractionMetadata.confidence}% confidence`);
        return extractedData;
    }
    /**
     * Extract text from a single file (PDF or text)
     */
    static async extractTextFromFile(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        if (ext === '.txt') {
            return fs.readFileSync(filePath, 'utf-8');
        }
        if (ext === '.pdf') {
            return await this.extractFromPDF(filePath);
        }
        throw new Error(`Unsupported file type: ${ext}`);
    }
    /**
     * Extract text from PDF using available methods
     */
    static async extractFromPDF(filePath) {
        try {
            // Try direct PDF text extraction first
            const directText = await this.directPDFExtraction(filePath);
            if (directText && directText.length > 50) {
                console.log('📖 Used direct PDF text extraction');
                return directText;
            }
        }
        catch (error) {
            console.log('⚠️ Direct PDF extraction failed, trying OCR...');
        }
        // If direct extraction fails, try OCR or other methods
        try {
            return await this.ocrExtraction(filePath);
        }
        catch (error) {
            console.error('❌ All PDF extraction methods failed:', error.message);
            return '';
        }
    }
    /**
     * Direct PDF text extraction
     */
    static async directPDFExtraction(filePath) {
        try {
            const pdf = await import('pdf-parse');
            const dataBuffer = fs.readFileSync(filePath);
            const data = await pdf.default(dataBuffer);
            return data.text || '';
        }
        catch (error) {
            console.error('PDF direct extraction failed:', error.message);
            return '';
        }
    }
    /**
     * OCR extraction (placeholder - can be enhanced with actual OCR)
     */
    static async ocrExtraction(filePath) {
        // For now, return empty string. This can be enhanced with actual OCR libraries
        console.log('⚠️ OCR extraction not implemented yet');
        return '';
    }
    /**
     * Parse medical data using AI
     */
    static async parseMedicalData(text) {
        if (!this.gemini) {
            console.log('🔧 Using rule-based parsing (Gemini not available)');
            return this.ruleBasedParsing(text);
        }
        try {
            const model = this.gemini.getGenerativeModel({
                model: 'gemini-1.5-flash',
                generationConfig: {
                    temperature: 0.1,
                    maxOutputTokens: 4096,
                }
            });
            const prompt = `
You are a medical data extraction expert. Extract structured medical information from this medical report text.

MEDICAL REPORT TEXT:
${text}

Extract the following information and return ONLY a JSON object with this exact structure:

{
  "patientInfo": {
    "name": "patient name or null",
    "age": number or null,
    "gender": "male" or "female" or null,
    "dob": "date of birth or null",
    "mrn": "medical record number or null"
  },
  "medicalConditions": {
    "primaryDiagnosis": "main diagnosis (REQUIRED)",
    "stage": "cancer stage or null",
    "histology": "histology type or null",
    "grade": "tumor grade or null"
  },
  "biomarkers": [
    {
      "name": "biomarker name (HER2, ER, PR, Ki-67, etc.)",
      "result": "result with percentage if available",
      "status": "positive" or "negative" or "unknown",
      "percentage": number or null
    }
  ],
  "labResults": [
    {
      "test": "test name",
      "value": "numeric value",
      "unit": "unit of measurement",
      "status": "normal" or "abnormal" or "high" or "low" or "critical",
      "referenceRange": "normal range if provided"
    }
  ],
  "medications": [
    {
      "name": "medication name",
      "dosage": "dosage with unit",
      "frequency": "how often taken"
    }
  ],
  "performanceStatus": {
    "ecog": number or null,
    "karnofsky": number or null,
    "description": "performance status description"
  }
}

IMPORTANT:
- Extract ACTUAL values from the text, not examples
- If information is missing, use null
- primaryDiagnosis is REQUIRED - if not found, use "Unknown condition"
- Focus on cancer-related information if present
`;
            const result = await model.generateContent(prompt);
            const response = result.response.text();
            // Clean and parse JSON
            const cleanedText = response.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
            const parsedData = JSON.parse(cleanedText);
            console.log('✅ AI parsing successful');
            return parsedData;
        }
        catch (error) {
            console.warn('⚠️ AI parsing failed, using rule-based fallback:', error.message);
            return this.ruleBasedParsing(text);
        }
    }
    /**
     * Rule-based parsing fallback - ENHANCED VERSION
     */
    static ruleBasedParsing(text) {
        console.log('🔧 Enhanced rule-based parsing...');
        // Extract patient information
        const patientInfo = this.extractPatientInfo(text);
        // Extract medical conditions
        const medicalConditions = this.extractMedicalConditions(text);
        // Extract biomarkers
        const biomarkers = this.extractBiomarkers(text);
        // Extract lab results
        const labResults = this.extractLabResults(text);
        // Extract medications
        const medications = this.extractMedications(text);
        // Extract performance status
        const performanceStatus = this.extractPerformanceStatus(text);
        console.log(`✅ Rule-based extraction completed:`);
        console.log(`   Patient age: ${patientInfo.age}`);
        console.log(`   Primary diagnosis: ${medicalConditions.primaryDiagnosis}`);
        console.log(`   Biomarkers found: ${biomarkers.length}`);
        console.log(`   Lab results found: ${labResults.length}`);
        return {
            patientInfo,
            medicalConditions,
            biomarkers,
            labResults,
            medications,
            performanceStatus,
            extractionMetadata: {
                confidence: this.calculateRuleBasedConfidence(patientInfo, medicalConditions, biomarkers, labResults),
                processingMethod: 'Enhanced-Rule-Based',
                timestamp: new Date().toISOString(),
                charactersExtracted: text.length
            }
        };
    }
    static extractPatientInfo(text) {
        const nameMatch = text.match(/(?:name|patient)[:\s]+([a-zA-Z\s]+)(?:\n|age|gender|$)/i);
        const ageMatch = text.match(/age[:\s]+(\d+)/i);
        const genderMatch = text.match(/gender[:\s]+(male|female)/i);
        const dobMatch = text.match(/(?:dob|date\s*of\s*birth)[:\s]+([^\n\r]+)/i);
        const mrnMatch = text.match(/(?:mrn|medical\s*record|patient\s*id)[:\s]+([^\n\r]+)/i);
        return {
            name: nameMatch ? nameMatch[1].trim() : null,
            age: ageMatch ? parseInt(ageMatch[1]) : null,
            gender: genderMatch ? genderMatch[1].toLowerCase() : null,
            dob: dobMatch ? dobMatch[1].trim() : null,
            mrn: mrnMatch ? mrnMatch[1].trim() : null
        };
    }
    static extractMedicalConditions(text) {
        let primaryDiagnosis = 'Unknown condition';
        const diagnosisPatterns = [
            /primary\s*diagnosis[:\s]+([^\n\r]+)/i,
            /diagnosis[:\s]+([^\n\r]+)/i,
            /(invasive\s*ductal\s*carcinoma[^\n\r]*)/i,
            /(invasive\s*lobular\s*carcinoma[^\n\r]*)/i,
            /(breast\s*cancer[^\n\r]*)/i,
            /(lung\s*cancer[^\n\r]*)/i,
            /(adenocarcinoma[^\n\r]*)/i,
            /(carcinoma[^\n\r]*)/i
        ];
        for (const pattern of diagnosisPatterns) {
            const match = text.match(pattern);
            if (match && match[1]) {
                primaryDiagnosis = match[1].trim();
                break;
            }
        }
        // Extract stage
        const stageMatch = text.match(/stage[:\s]+((?:i{1,3}[abc]?|iv|[1-4][abc]?|\w+)(?:\s*\([^)]+\))?)/i);
        // Extract histology
        const histologyMatch = text.match(/histolog(?:y|ic)\s*type[:\s]+([^\n\r]+)/i);
        // Extract grade
        const gradeMatch = text.match(/grade[:\s]+([^\n\r]+)/i);
        return {
            primaryDiagnosis,
            stage: stageMatch ? stageMatch[1].trim() : null,
            histology: histologyMatch ? histologyMatch[1].trim() : null,
            grade: gradeMatch ? gradeMatch[1].trim() : null
        };
    }
    static extractBiomarkers(text) {
        const biomarkers = [];
        const biomarkerPatterns = [
            { name: 'ER', patterns: [
                    /(?:estrogen\s*receptor|er)[:\s]+([^,\n\r]+)/i,
                    /er[:\s]+(positive|negative)[^\n\r]*(?:\((\d+)%\))?/i
                ] },
            { name: 'PR', patterns: [
                    /(?:progesterone\s*receptor|pr)[:\s]+([^,\n\r]+)/i,
                    /pr[:\s]+(positive|negative)[^\n\r]*(?:\((\d+)%\))?/i
                ] },
            { name: 'HER2', patterns: [
                    /her2(?:\/neu)?[:\s]+([^,\n\r]+)/i,
                    /her2[:\s]+(positive|negative)[^\n\r]*(?:\((\d+)\+?\))?/i
                ] },
            { name: 'Ki-67', patterns: [
                    /ki-?67[:\s]+([^,\n\r]+)/i,
                    /ki-?67[^\n\r]*?(\d+)%/i
                ] },
            { name: 'BRCA1', patterns: [
                    /brca1[:\s]+([^,\n\r]+)/i
                ] },
            { name: 'BRCA2', patterns: [
                    /brca2[:\s]+([^,\n\r]+)/i
                ] },
            { name: 'PIK3CA', patterns: [
                    /pik3ca[:\s]+([^,\n\r]+)/i
                ] }
        ];
        for (const bio of biomarkerPatterns) {
            for (const pattern of bio.patterns) {
                const match = text.match(pattern);
                if (match && match[1]) {
                    const result = match[1].trim();
                    const percentage = match[2] ? parseInt(match[2]) : null;
                    const status = result.toLowerCase().includes('positive') ? 'positive' :
                        result.toLowerCase().includes('negative') ? 'negative' : 'unknown';
                    biomarkers.push({
                        name: bio.name,
                        result: result,
                        status: status,
                        percentage: percentage || (result.includes('%') ? parseInt(result) : null)
                    });
                    break; // Found one, move to next biomarker
                }
            }
        }
        return biomarkers;
    }
    static extractLabResults(text) {
        const labResults = [];
        const labPatterns = [
            { test: 'Hemoglobin', patterns: [
                    /hemoglobin[:\s]+([0-9.]+)\s*(g\/dl|mg\/dl)?[^\n\r]*(?:\(([^)]+)\))?[^\n\r]*(?:\[([^\]]+)\])?/i
                ] },
            { test: 'White Blood Cell Count', patterns: [
                    /white\s*blood\s*cell\s*count[:\s]+([0-9,]+)(?:\/μl|\/ul)?[^\n\r]*(?:\[([^\]]+)\])?/i,
                    /wbc[:\s]+([0-9,]+)(?:\/μl|\/ul)?[^\n\r]*(?:\[([^\]]+)\])?/i
                ] },
            { test: 'Platelet Count', patterns: [
                    /platelet\s*count[:\s]+([0-9,]+)(?:\/μl|\/ul)?[^\n\r]*(?:\[([^\]]+)\])?/i
                ] },
            { test: 'CEA', patterns: [
                    /cea[:\s]+([0-9.]+)\s*ng\/ml[^\n\r]*(?:\(([^)]+)\))?[^\n\r]*(?:\[([^\]]+)\])?/i
                ] },
            { test: 'CA 15-3', patterns: [
                    /ca\s*15-3[:\s]+([0-9.]+)\s*u\/ml[^\n\r]*(?:\(([^)]+)\))?[^\n\r]*(?:\[([^\]]+)\])?/i
                ] },
            { test: 'CA 27.29', patterns: [
                    /ca\s*27\.29[:\s]+([0-9.]+)\s*u\/ml[^\n\r]*(?:\(([^)]+)\))?[^\n\r]*(?:\[([^\]]+)\])?/i
                ] }
        ];
        for (const lab of labPatterns) {
            for (const pattern of lab.patterns) {
                const match = text.match(pattern);
                if (match && match[1]) {
                    const value = match[1].replace(/,/g, '');
                    const status = match[2] ? match[2].toLowerCase() : 'normal';
                    const referenceRange = match[3] || null;
                    // Determine status if not explicitly provided
                    let finalStatus = 'normal';
                    if (status.includes('high') || status.includes('elevated')) {
                        finalStatus = 'high';
                    }
                    else if (status.includes('low')) {
                        finalStatus = 'low';
                    }
                    else if (status.includes('critical')) {
                        finalStatus = 'critical';
                    }
                    else if (status.includes('abnormal')) {
                        finalStatus = 'abnormal';
                    }
                    labResults.push({
                        test: lab.test,
                        value: value,
                        unit: this.getLabUnit(lab.test),
                        status: finalStatus,
                        referenceRange: referenceRange
                    });
                    break;
                }
            }
        }
        return labResults;
    }
    static extractMedications(text) {
        const medications = [];
        const medicationPatterns = [
            /(?:chemotherapy|treatment)[:\s]+([^\n\r]+)/i,
            /(?:current\s*treatment|medications?)[:\s]+([^\n\r]+)/i,
            /(ac-t\s*protocol|ac-t)/i,
            /(trastuzumab|herceptin)[^\n\r]*?(\d+\s*mg\/kg)?/i,
            /(tamoxifen)[^\n\r]*?(\d+\s*mg)?/i,
            /(anastrozole|letrozole)[^\n\r]*?(\d+\s*mg)?/i
        ];
        for (const pattern of medicationPatterns) {
            const match = text.match(pattern);
            if (match && match[1]) {
                medications.push({
                    name: match[1].trim(),
                    dosage: match[2] ? match[2].trim() : null,
                    frequency: null
                });
            }
        }
        return medications;
    }
    static extractPerformanceStatus(text) {
        const ecogMatch = text.match(/ecog[^\n\r]*?(\d+)/i);
        const karnofMatch = text.match(/karnofsky[^\n\r]*?(\d+)/i);
        const performanceMatch = text.match(/performance\s*status[:\s]+([^\n\r]+)/i);
        return {
            ecog: ecogMatch ? parseInt(ecogMatch[1]) : null,
            karnofsky: karnofMatch ? parseInt(karnofMatch[1]) : null,
            description: performanceMatch ? performanceMatch[1].trim() : null
        };
    }
    static getLabUnit(testName) {
        const unitMap = {
            'Hemoglobin': 'g/dL',
            'White Blood Cell Count': '/μL',
            'Platelet Count': '/μL',
            'CEA': 'ng/mL',
            'CA 15-3': 'U/mL',
            'CA 27.29': 'U/mL'
        };
        return unitMap[testName] || '';
    }
    static calculateRuleBasedConfidence(patientInfo, medicalConditions, biomarkers, labResults) {
        let score = 0;
        let maxScore = 100;
        // Patient info (20 points)
        if (patientInfo.age)
            score += 8;
        if (patientInfo.gender)
            score += 6;
        if (patientInfo.name)
            score += 6;
        // Medical conditions (30 points)
        if (medicalConditions.primaryDiagnosis && medicalConditions.primaryDiagnosis !== 'Unknown condition') {
            score += 20;
        }
        if (medicalConditions.stage)
            score += 10;
        // Biomarkers (30 points)
        score += Math.min(biomarkers.length * 5, 30);
        // Lab results (20 points)
        score += Math.min(labResults.length * 4, 20);
        return Math.round(score);
    }
    /**
     * Calculate extraction confidence
     */
    static calculateConfidence(data, textLength) {
        let score = 0;
        let maxScore = 0;
        // Primary diagnosis (most important)
        maxScore += 30;
        if (data.medicalConditions.primaryDiagnosis &&
            data.medicalConditions.primaryDiagnosis !== 'Unknown condition') {
            score += 30;
        }
        // Patient info
        maxScore += 20;
        if (data.patientInfo.age)
            score += 5;
        if (data.patientInfo.gender)
            score += 5;
        if (data.patientInfo.name)
            score += 10;
        // Biomarkers
        maxScore += 25;
        score += Math.min(data.biomarkers.length * 5, 25);
        // Lab results
        maxScore += 15;
        score += Math.min(data.labResults.length * 3, 15);
        // Performance status
        maxScore += 10;
        if (data.performanceStatus.ecog !== null || data.performanceStatus.karnofsky !== null) {
            score += 10;
        }
        // Text length factor
        if (textLength > 1000)
            score += 5;
        maxScore += 5;
        return Math.round((score / maxScore) * 100);
    }
}
export default CleanPDFExtractor;
