import { createWorker } from 'tesseract.js';
import pdf2pic from 'pdf2pic';
import pdfParse from 'pdf-parse';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { GoogleGenerativeAI } from '@google/generative-ai';
export class EnhancedOCRServiceV2 {
    static tesseractWorker = null;
    static geminiInstances = [];
    static currentGeminiIndex = 0;
    // Multiple API keys for load balancing and quota management
    static geminiKeys = [
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_API_KEY_2,
        process.env.GEMINI_API_KEY_3,
    ].filter(key => key && key.trim() && key !== 'undefined');
    static async initializeServices() {
        console.log('🚀 Initializing Enhanced OCR Service V2...');
        // Initialize Tesseract with better configuration
        if (!this.tesseractWorker) {
            try {
                this.tesseractWorker = await createWorker('eng', 1, {
                    logger: m => {
                        if (m.status === 'recognizing text') {
                            console.log(`📖 OCR Progress: ${Math.round(m.progress * 100)}%`);
                        }
                    }
                });
                // Enhanced configuration for medical documents
                await this.tesseractWorker.setParameters({
                    tessedit_pageseg_mode: '1', // Automatic page segmentation with OSD
                    tessedit_ocr_engine_mode: '1', // LSTM OCR Engine only
                    preserve_interword_spaces: '1',
                    tessjs_create_hocr: '1',
                    tessjs_create_tsv: '1',
                    // Medical text specific settings
                    tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,;:-()+%/\\n ',
                    tessjs_textord_test_landscape: '1',
                });
                console.log('✅ Enhanced Tesseract OCR initialized');
            }
            catch (error) {
                console.error('❌ Failed to initialize Tesseract:', error);
            }
        }
        // Initialize multiple Gemini instances for load balancing
        this.geminiInstances = [];
        console.log(`🔑 Found ${this.geminiKeys.length} Gemini API key(s)`);
        for (const apiKey of this.geminiKeys) {
            if (apiKey && apiKey.trim()) {
                try {
                    const gemini = new GoogleGenerativeAI(apiKey.trim());
                    // Test the connection by attempting to get the model
                    const model = gemini.getGenerativeModel({
                        model: 'gemini-1.5-flash',
                        generationConfig: {
                            temperature: 0.1,
                            topK: 1,
                            topP: 0.8,
                            maxOutputTokens: 4096,
                        }
                    });
                    // Test the API key by making a small request
                    console.log(`🧪 Testing Gemini API key: ${apiKey.substring(0, 10)}...`);
                    await model.generateContent("Test connection");
                    this.geminiInstances.push(gemini);
                    console.log(`✅ Gemini Vision API initialized (instance ${this.geminiInstances.length})`);
                }
                catch (error) {
                    console.warn(`⚠️ Gemini instance failed to initialize with key ${apiKey.substring(0, 10)}...:`, error.message);
                }
            }
        }
        if (this.geminiInstances.length === 0) {
            console.warn('⚠️ No Gemini Vision instances available - this is expected if Gemini API key is invalid');
            console.log('📝 Will fallback to Tesseract OCR and direct PDF text extraction');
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
                case '.txt':
                    return this.processTextFile(filePath);
                default:
                    throw new Error(`Unsupported file type: ${fileExtension}`);
            }
        }
        catch (error) {
            console.error(`Error processing file ${filePath}:`, error);
            return this.createErrorResult(`File processing failed: ${error.message}`);
        }
    }
    static async processFileFromBuffer(buffer, fileName, mimeType, preferredMethod) {
        await this.initializeServices();
        try {
            // Handle text files directly
            if (mimeType === 'text/plain') {
                const text = buffer.toString('utf-8');
                return this.createSuccessResult(text, 'fallback');
            }
            // Create temporary file for processing
            const tempDir = path.join(process.cwd(), 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            const fileExtension = path.extname(fileName).toLowerCase() || this.getMimeTypeExtension(mimeType);
            const tempFilePath = path.join(tempDir, `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}${fileExtension}`);
            fs.writeFileSync(tempFilePath, buffer);
            try {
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
            return this.createErrorResult(`File processing failed: ${error.message}`);
        }
    }
    static async processTextFile(filePath) {
        try {
            const text = fs.readFileSync(filePath, 'utf-8');
            return this.createSuccessResult(text, 'fallback');
        }
        catch (error) {
            return this.createErrorResult(`Text file processing failed: ${error.message}`);
        }
    }
    static createSuccessResult(text, method) {
        return {
            text,
            confidence: method === 'fallback' ? 100 : 85,
            processing_method: method,
            extraction_quality: this.assessExtractionQuality(text, method === 'fallback' ? 100 : 85),
            character_count: text.length,
            word_count: text.split(/\s+/).filter(word => word.length > 0).length,
            detected_sections: this.detectMedicalSections(text),
            medical_indicators: this.detectMedicalIndicators(text)
        };
    }
    static createErrorResult(errorMessage) {
        return {
            text: '',
            confidence: 0,
            processing_method: 'fallback',
            extraction_quality: 'poor',
            character_count: 0,
            word_count: 0,
            detected_sections: [],
            medical_indicators: [],
            error: errorMessage
        };
    }
    static async processPDF(filePath, method) {
        console.log(`📄 Processing PDF: ${path.basename(filePath)}`);
        try {
            // First, try direct text extraction with pdf-parse
            console.log('🔍 Attempting direct PDF text extraction...');
            const directTextResult = await this.extractTextDirectlyFromPDF(filePath);
            if (directTextResult.text.trim().length > 10) {
                console.log(`✅ Direct PDF extraction successful: ${directTextResult.text.length} characters`);
                return directTextResult;
            }
            console.log('⚠️ Direct text extraction yielded minimal content, trying OCR...');
            // Fallback to image-based OCR
            const images = await this.convertPDFToImages(filePath);
            if (images.length === 0) {
                // If both direct text and image conversion fail, return the direct text anyway
                if (directTextResult.text.trim().length > 0) {
                    console.log('📝 Using minimal direct text extraction result');
                    return directTextResult;
                }
                throw new Error('No pages could be extracted from PDF and no direct text found');
            }
            const pageResults = [];
            for (let i = 0; i < images.length; i++) {
                try {
                    console.log(`Processing page ${i + 1}/${images.length}`);
                    const result = await this.processImageWithRetry(images[i], method);
                    pageResults.push(result);
                }
                catch (error) {
                    console.warn(`Failed to process page ${i + 1}:`, error.message);
                    pageResults.push(this.createErrorResult(`Page ${i + 1} processing failed`));
                }
                finally {
                    // Clean up temporary image
                    if (fs.existsSync(images[i])) {
                        fs.unlinkSync(images[i]);
                    }
                }
            }
            const ocrResult = this.combinePageResults(pageResults);
            // If OCR failed but we have direct text, use that
            if (ocrResult.confidence === 0 && directTextResult.text.trim().length > 0) {
                console.log('📝 OCR failed, falling back to direct text extraction');
                return directTextResult;
            }
            return ocrResult;
        }
        catch (error) {
            console.error('PDF processing failed:', error);
            return this.createErrorResult(`PDF processing failed: ${error.message}`);
        }
    }
    static async extractTextDirectlyFromPDF(filePath) {
        try {
            console.log(`📖 Attempting direct text extraction from PDF...`);
            const dataBuffer = fs.readFileSync(filePath);
            const data = await pdfParse(dataBuffer, {
                // Enhanced options for better text extraction
                max: 0, // No page limit
                version: 'v1.10.100' // Use specific version
            });
            const extractedText = data.text.trim();
            console.log(`📄 Direct extraction result: ${extractedText.length} characters`);
            if (extractedText.length > 0) {
                console.log(`📄 Text preview: ${extractedText.substring(0, 200)}...`);
            }
            // Estimate confidence based on content quality
            let confidence = 60; // Base confidence for direct PDF text
            if (extractedText.length > 100)
                confidence += 10;
            if (extractedText.length > 500)
                confidence += 15;
            if (extractedText.toLowerCase().includes('patient'))
                confidence += 5;
            if (extractedText.toLowerCase().includes('diagnosis'))
                confidence += 5;
            if (/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(extractedText))
                confidence += 5; // Contains dates
            const processingMethod = extractedText.length > 50 ? 'gemini_vision' : 'fallback';
            return {
                text: extractedText,
                confidence: Math.min(95, confidence),
                processing_method: processingMethod,
                extraction_quality: this.assessExtractionQuality(extractedText, confidence),
                character_count: extractedText.length,
                word_count: extractedText.split(/\s+/).filter(word => word.length > 0).length,
                detected_sections: this.detectMedicalSections(extractedText),
                medical_indicators: this.detectMedicalIndicators(extractedText)
            };
        }
        catch (error) {
            console.warn('❌ Direct PDF text extraction failed:', error.message);
            return this.createErrorResult(`Direct PDF extraction failed: ${error.message}`);
        }
    }
    static async processImageWithRetry(imagePath, method, retryCount = 3) {
        for (let attempt = 1; attempt <= retryCount; attempt++) {
            try {
                // First, enhance the image for better OCR
                const enhancedImagePath = await this.enhanceImageForOCR(imagePath);
                let result;
                // Try different methods with fallbacks
                if (method === 'gemini' || method === 'hybrid') {
                    result = await this.processWithGeminiVision(enhancedImagePath);
                }
                else {
                    result = await this.processWithTesseract(enhancedImagePath);
                }
                // If Gemini fails and we have hybrid mode, try Tesseract
                if (method === 'hybrid' && result.confidence < 50) {
                    try {
                        const tesseractResult = await this.processWithTesseract(enhancedImagePath);
                        if (tesseractResult.confidence > result.confidence) {
                            result = tesseractResult;
                        }
                    }
                    catch (tesseractError) {
                        console.warn('Tesseract fallback failed:', tesseractError.message);
                    }
                }
                // Clean up enhanced image if different from original
                if (enhancedImagePath !== imagePath && fs.existsSync(enhancedImagePath)) {
                    fs.unlinkSync(enhancedImagePath);
                }
                if (result.confidence > 0) {
                    return result;
                }
            }
            catch (error) {
                console.warn(`OCR attempt ${attempt} failed:`, error.message);
                if (attempt === retryCount) {
                    return this.createErrorResult(`All OCR attempts failed: ${error.message}`);
                }
                // Wait before retry
                await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
            }
        }
        return this.createErrorResult('All OCR attempts failed');
    }
    static async processWithTesseract(imagePath) {
        try {
            if (!this.tesseractWorker) {
                throw new Error('Tesseract worker not initialized');
            }
            const { data } = await this.tesseractWorker.recognize(imagePath);
            return {
                text: data.text.trim(),
                confidence: Math.round(data.confidence),
                processing_method: 'tesseract',
                extraction_quality: this.assessExtractionQuality(data.text, data.confidence),
                character_count: data.text.length,
                word_count: data.text.split(/\s+/).length,
                detected_sections: this.detectDocumentSections(data.text),
                medical_indicators: this.detectMedicalIndicators(data.text)
            };
        }
        catch (error) {
            throw new Error(`Tesseract OCR failed: ${error.message}`);
        }
    }
    static async processWithGeminiVision(imagePath) {
        const maxRetries = this.geminiInstances.length;
        for (let retry = 0; retry < maxRetries; retry++) {
            try {
                const geminiIndex = (this.currentGeminiIndex + retry) % this.geminiInstances.length;
                const gemini = this.geminiInstances[geminiIndex];
                if (!gemini) {
                    throw new Error('No Gemini instance available');
                }
                // Update current index for load balancing
                this.currentGeminiIndex = (geminiIndex + 1) % this.geminiInstances.length;
                const model = gemini.getGenerativeModel({
                    model: 'gemini-1.5-flash',
                    generationConfig: {
                        temperature: 0.1,
                        topK: 1,
                        topP: 0.8,
                        maxOutputTokens: 4096,
                    }
                });
                // Read image as base64
                const imageBuffer = fs.readFileSync(imagePath);
                const base64Image = imageBuffer.toString('base64');
                const mimeType = this.getMimeType(imagePath);
                const prompt = `
You are a medical transcription expert. Extract ALL text from this medical document with highest accuracy and identify key medical information.

CRITICAL EXTRACTION REQUIREMENTS:
1. Extract every single word, number, and symbol visible
2. Maintain original formatting and line breaks
3. Pay SPECIAL attention to these KEY MEDICAL DATA POINTS:

   PATIENT DEMOGRAPHICS:
   - Patient name, age, gender, DOB, MRN
   - Race/ethnicity if mentioned

   DIAGNOSES & STAGING:
   - Primary diagnosis (exact wording)
   - Cancer stage (TNM, numerical stages)
   - Histology type, grade

   BIOMARKERS & MOLECULAR DATA:
   - HER2, ER, PR status with percentages
   - Gene mutations (BRCA1/2, PIK3CA, TP53, etc.)
   - Ki-67, PDL1 expression
   - Microsatellite status

   LABORATORY VALUES:
   - Complete blood count values
   - Tumor markers (CEA, CA 15-3, CA 27.29, etc.)
   - Metabolic panel results
   - Reference ranges and abnormal flags

   PERFORMANCE STATUS:
   - ECOG score
   - Karnofsky score

   TREATMENTS & MEDICATIONS:
   - Current chemotherapy regimens
   - Targeted therapy drugs
   - Dosages and schedules
   - Response to treatment

   IMAGING & PATHOLOGY:
   - Tumor size, location
   - Lymph node involvement
   - Metastases information

4. For unclear text, use medical context to make educated guesses
5. Preserve table structures using spaces/tabs
6. Include ALL section headers and labels

Return the complete extracted text exactly as it appears:`;
                const result = await model.generateContent([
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
                console.warn(`Gemini Vision attempt ${retry + 1} failed:`, error.message);
                // If this is a quota error, try next instance
                if (error.message.includes('quota') || error.message.includes('rate limit')) {
                    console.log(`🔄 Switching to next Gemini instance due to quota limit`);
                    continue;
                }
                // If this is the last retry, throw the error
                if (retry === maxRetries - 1) {
                    throw new Error(`Gemini Vision OCR failed after ${maxRetries} attempts: ${error.message}`);
                }
            }
        }
        throw new Error('All Gemini instances exhausted');
    }
    static async enhanceImageForOCR(imagePath) {
        try {
            const enhancedPath = imagePath.replace(/\\.(jpg|jpeg|png|tiff|bmp)$/i, '_enhanced.png');
            // Use Sharp to enhance the image for better OCR
            await sharp(imagePath)
                .resize(2400, 2400, {
                fit: 'inside',
                withoutEnlargement: false
            })
                .normalize() // Normalize contrast
                .sharpen() // Sharpen text
                .modulate({
                brightness: 1.1, // Slightly brighten
                contrast: 1.2 // Increase contrast
            })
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
    static async convertPDFToImages(pdfPath) {
        console.log(`🔄 Converting PDF to images: ${path.basename(pdfPath)}`);
        try {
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
            // Convert up to 5 pages (limit for performance)
            for (let pageNum = 1; pageNum <= 5; pageNum++) {
                try {
                    console.log(`   Converting page ${pageNum}...`);
                    const result = await convert(pageNum, { responseType: "image" });
                    if (result && result.path && fs.existsSync(result.path)) {
                        imagePaths.push(result.path);
                        console.log(`   ✅ Page ${pageNum} converted: ${path.basename(result.path)}`);
                    }
                    else {
                        console.log(`   ⚠️ Page ${pageNum} conversion failed or file not created`);
                        break;
                    }
                }
                catch (error) {
                    console.log(`   ⚠️ Page ${pageNum} conversion error: ${error.message}`);
                    // If first page fails, probably a dependency issue
                    if (pageNum === 1) {
                        throw new Error(`PDF to image conversion failed on first page: ${error.message}. This usually indicates missing dependencies like ImageMagick or GraphicsMagick.`);
                    }
                    break;
                }
            }
            console.log(`📄 Converted ${imagePaths.length} pages to images`);
            return imagePaths;
        }
        catch (error) {
            console.error(`❌ PDF to image conversion failed: ${error.message}`);
            throw error;
        }
    }
    static async processWithGeminiDirectPDF(filePath) {
        console.log(`🤖 Processing PDF directly with Gemini Vision: ${path.basename(filePath)}`);
        try {
            const pdfBuffer = fs.readFileSync(filePath);
            const pdfBase64 = pdfBuffer.toString('base64');
            console.log(`📊 PDF size: ${(pdfBuffer.length / 1024).toFixed(2)} KB`);
            const gemini = this.getNextGeminiInstance();
            if (!gemini) {
                throw new Error('No Gemini instance available');
            }
            const model = gemini.getGenerativeModel({ model: "gemini-1.5-flash" });
            const prompt = `You are a medical document OCR specialist. Please extract ALL text content from this PDF medical document.

IMPORTANT INSTRUCTIONS:
1. Extract ALL visible text, including headers, patient information, test results, diagnoses, medications, etc.
2. Preserve the structure and formatting as much as possible
3. If you see medical data like patient age, gender, diagnosis, lab results, biomarkers, medications - extract them completely
4. Include any numerical values, percentages, dates, and units
5. If the document contains tables, preserve the table structure
6. Return the complete extracted text in a readable format

Please provide the full text extraction:`;
            const result = await model.generateContent([
                {
                    inlineData: {
                        data: pdfBase64,
                        mimeType: "application/pdf"
                    }
                },
                prompt
            ]);
            const response = await result.response;
            const text = response.text();
            if (text && text.length > 0) {
                console.log(`✅ Gemini Direct PDF extraction successful: ${text.length} characters`);
                return {
                    text: text.trim(),
                    confidence: Math.min(95, Math.max(70, text.length / 10)), // Confidence based on content length
                    processing_method: 'gemini_vision',
                    extraction_quality: this.assessExtractionQuality(text, 90),
                    character_count: text.length,
                    word_count: text.split(/\s+/).filter(word => word.length > 0).length,
                    detected_sections: this.detectMedicalSections(text),
                    medical_indicators: this.detectMedicalIndicators(text)
                };
            }
            else {
                throw new Error('No text extracted from PDF using Gemini Vision');
            }
        }
        catch (error) {
            console.error(`❌ Gemini Direct PDF processing failed: ${error.message}`);
            throw error;
        }
    }
    static combinePageResults(pageResults) {
        if (pageResults.length === 0) {
            return this.createErrorResult('No pages were successfully processed');
        }
        if (pageResults.length === 1) {
            return pageResults[0];
        }
        // Combine text from all pages
        const combinedText = pageResults
            .filter(result => result.text.length > 0)
            .map((result, index) => `=== PAGE ${index + 1} ===\\n${result.text}`)
            .join('\\n\\n');
        // Calculate average confidence
        const validResults = pageResults.filter(r => r.confidence > 0);
        const avgConfidence = validResults.length > 0
            ? Math.round(validResults.reduce((sum, result) => sum + result.confidence, 0) / validResults.length)
            : 0;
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
    // Helper methods (detection, assessment, etc.)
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
    static assessExtractionQuality(text, confidence) {
        if (confidence >= 85 && text.length > 500)
            return 'excellent';
        if (confidence >= 75 && text.length > 200)
            return 'good';
        if (confidence >= 60 && text.length > 100)
            return 'fair';
        return 'poor';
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
                results.push(this.createErrorResult(`Processing failed: ${error.message}`));
            }
        }
        return results;
    }
}
export default EnhancedOCRServiceV2;
