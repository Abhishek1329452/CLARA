import { createWorker } from 'tesseract.js';
import pdf2pic from 'pdf2pic';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { GoogleGenerativeAI } from '@google/generative-ai';
export class EnhancedOCRService {
    static tesseractWorker = null;
    static gemini = null;
    static visionModel = null;
    static async initializeServices() {
        // Initialize Tesseract
        if (!this.tesseractWorker) {
            this.tesseractWorker = await createWorker('eng', 1, {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
                    }
                }
            });
            // Configure Tesseract for better medical document recognition
            await this.tesseractWorker.setParameters({
                tessedit_pageseg_mode: '1', // Automatic page segmentation with OSD
                tessedit_ocr_engine_mode: '1', // LSTM OCR Engine only
                preserve_interword_spaces: '1',
                tessjs_create_hocr: '1',
                tessjs_create_tsv: '1',
            });
            console.log('🔤 Enhanced Tesseract OCR initialized');
        }
        // Initialize Gemini Vision (if API key available)
        if (process.env.GEMINI_API_KEY && !this.gemini) {
            try {
                this.gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                this.visionModel = this.gemini.getGenerativeModel({
                    model: 'gemini-1.5-flash',
                    generationConfig: {
                        temperature: 0.1,
                        topK: 1,
                        topP: 0.8,
                        maxOutputTokens: 4096,
                    }
                });
                console.log('👁️ Gemini Vision API initialized');
            }
            catch (error) {
                console.warn('Gemini Vision not available:', error.message);
            }
        }
    }
    static async processFile(filePath, preferredMethod) {
        await this.initializeServices();
        const fileExtension = path.extname(filePath).toLowerCase();
        try {
            switch (fileExtension) {
                case '.pdf':
                    return this.processPDF(filePath, preferredMethod);
                case '.png':
                case '.jpg':
                case '.jpeg':
                case '.tiff':
                case '.tif':
                case '.bmp':
                case '.webp':
                    return this.processImage(filePath, preferredMethod);
                default:
                    throw new Error(`Unsupported file type: ${fileExtension}`);
            }
        }
        catch (error) {
            console.error(`Error processing file ${filePath}:`, error);
            throw new Error(`File processing failed: ${error.message}`);
        }
    }
    /**
     * Process file from buffer with filename and mime type
     */
    static async processFileFromBuffer(buffer, fileName, mimeType, preferredMethod) {
        await this.initializeServices();
        try {
            // Handle text files directly
            if (mimeType === 'text/plain') {
                const text = buffer.toString('utf-8');
                return {
                    text,
                    confidence: 100,
                    processing_method: 'tesseract',
                    extraction_quality: 'excellent',
                    character_count: text.length,
                    word_count: text.split(/\s+/).filter(word => word.length > 0).length,
                    detected_sections: this.detectMedicalSections(text),
                    medical_indicators: this.detectMedicalIndicators(text)
                };
            }
            // For other file types, create a temporary file and use existing logic
            const tempDir = path.join(process.cwd(), 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            const fileExtension = path.extname(fileName).toLowerCase() || this.getMimeTypeExtension(mimeType);
            const tempFilePath = path.join(tempDir, `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}${fileExtension}`);
            // Write buffer to temporary file
            fs.writeFileSync(tempFilePath, buffer);
            try {
                // Process using existing method
                const result = await this.processFile(tempFilePath, preferredMethod);
                return result;
            }
            finally {
                // Clean up temporary file
                if (fs.existsSync(tempFilePath)) {
                    fs.unlinkSync(tempFilePath);
                }
            }
        }
        catch (error) {
            console.error(`Error processing buffer for ${fileName}:`, error);
            throw new Error(`File processing failed: ${error.message}`);
        }
    }
    static getMimeTypeExtension(mimeType) {
        const mimeToExt = {
            'application/pdf': '.pdf',
            'image/png': '.png',
            'image/jpeg': '.jpg',
            'image/jpg': '.jpg',
            'image/tiff': '.tiff',
            'image/bmp': '.bmp',
            'image/webp': '.webp',
            'text/plain': '.txt'
        };
        return mimeToExt[mimeType] || '.txt';
    }
    static detectMedicalSections(text) {
        const sections = [];
        const lowerText = text.toLowerCase();
        if (lowerText.includes('diagnosis') || lowerText.includes('diagnostic'))
            sections.push('diagnosis');
        if (lowerText.includes('biomarker') || lowerText.includes('receptor'))
            sections.push('biomarkers');
        if (lowerText.includes('laboratory') || lowerText.includes('lab result'))
            sections.push('laboratory');
        if (lowerText.includes('medication') || lowerText.includes('treatment'))
            sections.push('medications');
        if (lowerText.includes('patient') || lowerText.includes('age') || lowerText.includes('gender'))
            sections.push('demographics');
        if (lowerText.includes('ecog') || lowerText.includes('karnofsky') || lowerText.includes('performance'))
            sections.push('performance_status');
        return sections;
    }
    static detectMedicalIndicators(text) {
        const indicators = [];
        const lowerText = text.toLowerCase();
        // Count medical terms
        const cancerTerms = (lowerText.match(/cancer|carcinoma|tumor|oncology|malignant/g) || []).length;
        const biomarkerTerms = (lowerText.match(/positive|negative|receptor|her2|estrogen|progesterone/g) || []).length;
        const labTerms = (lowerText.match(/hemoglobin|creatinine|glucose|cholesterol|\d+\s*(mg\/dl|g\/dl|μl)/g) || []).length;
        if (cancerTerms > 0)
            indicators.push(`cancer_terms: ${cancerTerms} instances`);
        if (biomarkerTerms > 0)
            indicators.push(`biomarker_terms: ${biomarkerTerms} instances`);
        if (labTerms > 0)
            indicators.push(`lab_values: ${labTerms} instances`);
        return indicators;
    }
    static async processPDF(filePath, method) {
        console.log(`📄 Processing PDF: ${path.basename(filePath)}`);
        // Convert PDF to high-quality images
        const images = await this.convertPDFToImages(filePath);
        if (images.length === 0) {
            throw new Error('No pages could be extracted from PDF');
        }
        // Process each page
        const pageResults = [];
        for (let i = 0; i < images.length; i++) {
            try {
                console.log(`Processing page ${i + 1}/${images.length}`);
                const result = await this.processImage(images[i], method);
                pageResults.push(result);
            }
            catch (error) {
                console.warn(`Failed to process page ${i + 1}:`, error.message);
            }
            finally {
                // Clean up temporary image
                if (fs.existsSync(images[i])) {
                    fs.unlinkSync(images[i]);
                }
            }
        }
        // Combine results
        return this.combinePageResults(pageResults);
    }
    static async processImage(imagePath, method) {
        // First, enhance the image for better OCR
        const enhancedImagePath = await this.enhanceImageForOCR(imagePath);
        let result;
        // Choose processing method
        if (method === 'gemini' && this.visionModel) {
            result = await this.processWithGeminiVision(enhancedImagePath);
        }
        else if (method === 'hybrid' && this.visionModel) {
            result = await this.processWithHybridMethod(enhancedImagePath);
        }
        else {
            result = await this.processWithTesseract(enhancedImagePath);
        }
        // Clean up enhanced image if it's different from original
        if (enhancedImagePath !== imagePath && fs.existsSync(enhancedImagePath)) {
            fs.unlinkSync(enhancedImagePath);
        }
        return result;
    }
    static async enhanceImageForOCR(imagePath) {
        try {
            const enhancedPath = imagePath.replace(/\.(jpg|jpeg|png|tiff|bmp)$/i, '_enhanced.png');
            // Use Sharp to enhance the image
            await sharp(imagePath)
                .resize(2000, 2000, {
                fit: 'inside',
                withoutEnlargement: false
            })
                .normalize() // Normalize contrast
                .sharpen() // Sharpen text
                .png({
                quality: 100,
                compressionLevel: 0
            })
                .toFile(enhancedPath);
            return enhancedPath;
        }
        catch (error) {
            console.warn('Image enhancement failed, using original:', error.message);
            return imagePath;
        }
    }
    static async processWithTesseract(imagePath) {
        try {
            const { data } = await this.tesseractWorker.recognize(imagePath);
            const result = {
                text: data.text.trim(),
                confidence: Math.round(data.confidence),
                processing_method: 'tesseract',
                extraction_quality: this.assessExtractionQuality(data.text, data.confidence),
                character_count: data.text.length,
                word_count: data.text.split(/\s+/).length,
                detected_sections: this.detectDocumentSections(data.text),
                medical_indicators: this.detectMedicalIndicators(data.text)
            };
            return result;
        }
        catch (error) {
            throw new Error(`Tesseract OCR failed: ${error.message}`);
        }
    }
    static async processWithGeminiVision(imagePath) {
        try {
            // Read image as base64
            const imageBuffer = fs.readFileSync(imagePath);
            const base64Image = imageBuffer.toString('base64');
            const mimeType = this.getMimeType(imagePath);
            const prompt = `
Extract ALL text from this medical document image with highest accuracy.

INSTRUCTIONS:
1. Extract every single word, number, and symbol visible in the image
2. Maintain the original formatting and line breaks where possible
3. Pay special attention to:
   - Medical terminology and drug names
   - Laboratory values and reference ranges
   - Dates and patient identifiers
   - Diagnostic codes (ICD, CPT)
   - Biomarker results and percentages

4. If text is unclear or partially obscured, use medical context to make best guess
5. Preserve table structures using spaces or tabs
6. Include section headers and labels

Return the extracted text exactly as it appears in the document:`;
            const result = await this.visionModel.generateContent([
                prompt,
                {
                    inlineData: {
                        data: base64Image,
                        mimeType: mimeType
                    }
                }
            ]);
            const response = await result.response;
            const extractedText = response.text().trim();
            // Estimate confidence based on text quality
            const confidence = this.estimateVisionConfidence(extractedText);
            return {
                text: extractedText,
                confidence: confidence,
                processing_method: 'gemini_vision',
                extraction_quality: this.assessExtractionQuality(extractedText, confidence),
                character_count: extractedText.length,
                word_count: extractedText.split(/\s+/).length,
                detected_sections: this.detectDocumentSections(extractedText),
                medical_indicators: this.detectMedicalIndicators(extractedText)
            };
        }
        catch (error) {
            throw new Error(`Gemini Vision OCR failed: ${error.message}`);
        }
    }
    static async processWithHybridMethod(imagePath) {
        console.log('🔬 Using hybrid OCR method (Tesseract + Gemini Vision)');
        try {
            // Run both methods in parallel
            const [tesseractResult, geminiResult] = await Promise.allSettled([
                this.processWithTesseract(imagePath),
                this.processWithGeminiVision(imagePath)
            ]);
            // Determine which result is better
            let primaryResult;
            let secondaryResult = null;
            if (tesseractResult.status === 'fulfilled' && geminiResult.status === 'fulfilled') {
                const tesseractQuality = this.getQualityScore(tesseractResult.value);
                const geminiQuality = this.getQualityScore(geminiResult.value);
                if (geminiQuality > tesseractQuality) {
                    primaryResult = geminiResult.value;
                    secondaryResult = tesseractResult.value;
                }
                else {
                    primaryResult = tesseractResult.value;
                    secondaryResult = geminiResult.value;
                }
                // Enhance with information from both
                primaryResult = this.enhanceWithSecondaryResult(primaryResult, secondaryResult);
                primaryResult.processing_method = 'hybrid';
            }
            else if (tesseractResult.status === 'fulfilled') {
                primaryResult = tesseractResult.value;
            }
            else if (geminiResult.status === 'fulfilled') {
                primaryResult = geminiResult.value;
            }
            else {
                throw new Error('Both OCR methods failed');
            }
            return primaryResult;
        }
        catch (error) {
            console.error('Hybrid method failed, falling back to Tesseract');
            return this.processWithTesseract(imagePath);
        }
    }
    static async convertPDFToImages(pdfPath) {
        const outputDir = path.dirname(pdfPath);
        const baseFilename = path.basename(pdfPath, '.pdf');
        const convert = pdf2pic.fromPath(pdfPath, {
            density: 300, // High DPI for better OCR
            saveFilename: `${baseFilename}_page`,
            savePath: outputDir,
            format: "png",
            width: 2480, // A4 at 300 DPI
            height: 3508
        });
        const imagePaths = [];
        // Convert up to 10 pages (limit for performance)
        for (let pageNum = 1; pageNum <= 10; pageNum++) {
            try {
                const result = await convert(pageNum, { responseType: "image" });
                if (result && result.path) {
                    imagePaths.push(result.path);
                }
            }
            catch (error) {
                // Page doesn't exist or conversion failed
                break;
            }
        }
        return imagePaths;
    }
    static combinePageResults(pageResults) {
        if (pageResults.length === 0) {
            throw new Error('No pages were successfully processed');
        }
        if (pageResults.length === 1) {
            return pageResults[0];
        }
        // Combine text from all pages
        const combinedText = pageResults
            .map((result, index) => `=== PAGE ${index + 1} ===\n${result.text}`)
            .join('\n\n');
        // Calculate average confidence
        const avgConfidence = Math.round(pageResults.reduce((sum, result) => sum + result.confidence, 0) / pageResults.length);
        // Combine detected sections and medical indicators
        const allSections = new Set();
        const allMedicalIndicators = new Set();
        pageResults.forEach(result => {
            result.detected_sections.forEach(section => allSections.add(section));
            result.medical_indicators.forEach(indicator => allMedicalIndicators.add(indicator));
        });
        return {
            text: combinedText,
            confidence: avgConfidence,
            pages: pageResults.map(r => r.text),
            processing_method: pageResults[0].processing_method,
            extraction_quality: this.assessExtractionQuality(combinedText, avgConfidence),
            character_count: combinedText.length,
            word_count: combinedText.split(/\s+/).length,
            detected_sections: Array.from(allSections),
            medical_indicators: Array.from(allMedicalIndicators)
        };
    }
    static assessExtractionQuality(text, confidence) {
        if (confidence >= 85 && text.length > 500)
            return 'excellent';
        if (confidence >= 75 && text.length > 200)
            return 'good';
        if (confidence >= 60 && text.length > 100)
            return 'fair';
        return 'poor';
    }
    static detectDocumentSections(text) {
        const sections = [];
        const lowerText = text.toLowerCase();
        const sectionKeywords = {
            'patient_info': ['patient', 'name', 'dob', 'date of birth', 'age', 'gender'],
            'diagnosis': ['diagnosis', 'impression', 'findings', 'condition'],
            'laboratory': ['lab', 'laboratory', 'results', 'values', 'blood', 'chemistry'],
            'pathology': ['pathology', 'biopsy', 'tissue', 'histology', 'grade'],
            'imaging': ['ct', 'mri', 'pet', 'scan', 'x-ray', 'ultrasound'],
            'medications': ['medications', 'drugs', 'prescriptions', 'therapy'],
            'vitals': ['vital signs', 'blood pressure', 'heart rate', 'temperature'],
            'biomarkers': ['biomarker', 'mutation', 'expression', 'receptor', 'her2', 'er', 'pr']
        };
        for (const [section, keywords] of Object.entries(sectionKeywords)) {
            if (keywords.some(keyword => lowerText.includes(keyword))) {
                sections.push(section);
            }
        }
        return sections;
    }
    static detectMedicalIndicators(text) {
        const indicators = [];
        const lowerText = text.toLowerCase();
        // Common medical patterns
        const patterns = {
            'cancer_terms': /\b(cancer|carcinoma|adenocarcinoma|tumor|neoplasm|malignancy)\b/gi,
            'lab_values': /\b\d+\.?\d*\s*(mg\/dl|mmol\/l|ng\/ml|u\/ml|%|g\/dl)\b/gi,
            'biomarkers': /\b(her2|er|pr|brca|egfr|kras|tp53|pd-l1)\b/gi,
            'staging': /\b(stage\s+[i-iv]+|t[0-4]n[0-3]m[0-1])\b/gi,
            'medications': /\b(chemotherapy|radiation|immunotherapy|targeted therapy)\b/gi
        };
        for (const [category, pattern] of Object.entries(patterns)) {
            const matches = text.match(pattern);
            if (matches && matches.length > 0) {
                indicators.push(`${category}: ${matches.length} instances`);
            }
        }
        return indicators;
    }
    static estimateVisionConfidence(text) {
        // Estimate confidence based on text characteristics
        let confidence = 70; // Base confidence for Gemini Vision
        // Boost confidence based on medical terminology presence
        const medicalTerms = ['patient', 'diagnosis', 'treatment', 'laboratory', 'results'];
        const foundTerms = medicalTerms.filter(term => text.toLowerCase().includes(term)).length;
        confidence += foundTerms * 5;
        // Boost if we see structured data (dates, numbers, etc.)
        if (/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(text))
            confidence += 5; // Dates
        if (/\d+\.?\d*\s*(mg|ml|%)/.test(text))
            confidence += 5; // Lab values
        if (text.length > 500)
            confidence += 10; // Substantial content
        return Math.min(95, confidence);
    }
    static getQualityScore(result) {
        let score = result.confidence;
        // Adjust based on extraction quality
        switch (result.extraction_quality) {
            case 'excellent':
                score += 20;
                break;
            case 'good':
                score += 10;
                break;
            case 'fair':
                score += 0;
                break;
            case 'poor':
                score -= 10;
                break;
        }
        // Adjust based on medical indicators
        score += result.medical_indicators.length * 2;
        score += result.detected_sections.length * 3;
        return Math.max(0, Math.min(100, score));
    }
    static enhanceWithSecondaryResult(primary, secondary) {
        // Combine medical indicators and sections
        const combinedSections = new Set([
            ...primary.detected_sections,
            ...secondary.detected_sections
        ]);
        const combinedIndicators = new Set([
            ...primary.medical_indicators,
            ...secondary.medical_indicators
        ]);
        return {
            ...primary,
            detected_sections: Array.from(combinedSections),
            medical_indicators: Array.from(combinedIndicators),
            confidence: Math.max(primary.confidence, secondary.confidence * 0.8)
        };
    }
    static getMimeType(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.tiff': 'image/tiff',
            '.tif': 'image/tiff',
            '.bmp': 'image/bmp',
            '.webp': 'image/webp'
        };
        return mimeTypes[ext] || 'image/png';
    }
    static async cleanup() {
        if (this.tesseractWorker) {
            await this.tesseractWorker.terminate();
            this.tesseractWorker = null;
            console.log('🔤 Enhanced OCR services terminated');
        }
    }
    // Batch processing for multiple files
    static async processMultipleFiles(filePaths, method) {
        console.log(`📄 Processing ${filePaths.length} files with ${method || 'auto'} method`);
        const results = [];
        for (let i = 0; i < filePaths.length; i++) {
            const filePath = filePaths[i];
            console.log(`Processing file ${i + 1}/${filePaths.length}: ${path.basename(filePath)}`);
            try {
                const result = await this.processFile(filePath, method);
                results.push(result);
            }
            catch (error) {
                console.error(`Failed to process ${filePath}:`, error.message);
                // Add placeholder result for failed files
                results.push({
                    text: '',
                    confidence: 0,
                    processing_method: 'tesseract',
                    extraction_quality: 'poor',
                    character_count: 0,
                    word_count: 0,
                    detected_sections: [],
                    medical_indicators: [`Processing failed: ${error.message}`]
                });
            }
        }
        return results;
    }
}
export default EnhancedOCRService;
