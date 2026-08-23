import { createWorker } from 'tesseract.js';
import pdfParse from 'pdf-parse';
import fs from 'fs';
import path from 'path';
import { GoogleGenerativeAI } from '@google/generative-ai';
export class SimpleOCRService {
    static tesseractWorker = null;
    static geminiClient = null;
    static async initialize() {
        console.log('🚀 Initializing Simple OCR Service...');
        // Initialize Tesseract
        try {
            if (!this.tesseractWorker) {
                this.tesseractWorker = await createWorker('eng');
                console.log('✅ Tesseract OCR initialized');
            }
        }
        catch (error) {
            console.warn('⚠️ Tesseract initialization failed:', error.message);
        }
        // Initialize Gemini Vision
        try {
            if (process.env.GEMINI_API_KEY && !this.geminiClient) {
                this.geminiClient = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                console.log('✅ Gemini Vision API initialized');
            }
        }
        catch (error) {
            console.warn('⚠️ Gemini initialization failed:', error.message);
        }
    }
    static async extractFromPDF(filePath) {
        await this.initialize();
        try {
            console.log(`📄 Processing file: ${path.basename(filePath)}`);
            // Check if it's actually a text file
            if (filePath.endsWith('.txt')) {
                const text = fs.readFileSync(filePath, 'utf-8');
                console.log(`📄 Text file extracted: ${text.length} characters`);
                return {
                    text,
                    confidence: 100,
                    processing_method: 'direct_pdf',
                    character_count: text.length,
                    word_count: text.split(/\s+/).filter(w => w.length > 0).length,
                    medical_sections: this.detectMedicalSections(text),
                    success: true
                };
            }
            // Step 1: Try direct text extraction for PDFs
            const directResult = await this.extractTextDirectly(filePath);
            if (directResult.success && directResult.text.length > 20) {
                console.log(`✅ Direct PDF extraction successful: ${directResult.text.length} characters`);
                return directResult;
            }
            console.log('⚠️ Direct extraction yielded minimal content, PDF appears to be image-based');
            // Step 2: Since PDF is image-based, we need to read it as an image buffer
            // For now, we'll use a fallback approach
            return {
                text: 'PDF extraction failed: This appears to be an image-based PDF that requires OCR processing. Please ensure ImageMagick is installed or use a text-based PDF.',
                confidence: 0,
                processing_method: 'direct_pdf',
                character_count: 0,
                word_count: 0,
                medical_sections: [],
                success: false,
                error: 'Image-based PDF detected but OCR conversion failed'
            };
        }
        catch (error) {
            console.error('PDF processing error:', error.message);
            return this.createErrorResult(error.message);
        }
    }
    static async extractFromImage(imagePath) {
        await this.initialize();
        try {
            console.log(`🖼️ Processing image: ${path.basename(imagePath)}`);
            // Try Gemini Vision first if available
            if (this.geminiClient) {
                try {
                    const geminiResult = await this.processWithGeminiVision(imagePath);
                    if (geminiResult.success) {
                        return geminiResult;
                    }
                }
                catch (error) {
                    console.warn('Gemini Vision failed, falling back to Tesseract:', error.message);
                }
            }
            // Fallback to Tesseract
            if (this.tesseractWorker) {
                return await this.processWithTesseract(imagePath);
            }
            throw new Error('No OCR engines available');
        }
        catch (error) {
            console.error('Image processing error:', error.message);
            return this.createErrorResult(error.message);
        }
    }
    static async extractTextDirectly(filePath) {
        try {
            const dataBuffer = fs.readFileSync(filePath);
            const data = await pdfParse(dataBuffer);
            const text = data.text.trim();
            console.log(`📖 Direct text extraction: ${text.length} characters`);
            return {
                text,
                confidence: text.length > 100 ? 90 : 60,
                processing_method: 'direct_pdf',
                character_count: text.length,
                word_count: text.split(/\s+/).filter(w => w.length > 0).length,
                medical_sections: this.detectMedicalSections(text),
                success: true
            };
        }
        catch (error) {
            return this.createErrorResult(`Direct PDF extraction failed: ${error.message}`);
        }
    }
    static async processWithTesseract(imagePath) {
        try {
            const { data } = await this.tesseractWorker.recognize(imagePath);
            const text = data.text.trim();
            console.log(`🔤 Tesseract extraction: ${text.length} characters, confidence: ${data.confidence}%`);
            return {
                text,
                confidence: Math.round(data.confidence),
                processing_method: 'tesseract',
                character_count: text.length,
                word_count: text.split(/\s+/).filter(w => w.length > 0).length,
                medical_sections: this.detectMedicalSections(text),
                success: text.length > 0
            };
        }
        catch (error) {
            return this.createErrorResult(`Tesseract processing failed: ${error.message}`);
        }
    }
    static async processWithGeminiVision(imagePath) {
        try {
            const model = this.geminiClient.getGenerativeModel({
                model: 'gemini-1.5-flash'
            });
            const imageBuffer = fs.readFileSync(imagePath);
            const base64Image = imageBuffer.toString('base64');
            const mimeType = this.getMimeType(imagePath);
            const prompt = `Extract ALL text from this medical document image. Focus on:
1. Patient information
2. Diagnoses and conditions
3. Laboratory results and values
4. Medications and treatments
5. Dates and identifiers
6. Any biomarker or test results

Return only the extracted text, maintaining original formatting where possible.`;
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
            const text = response.text().trim();
            console.log(`🤖 Gemini Vision extraction: ${text.length} characters`);
            return {
                text,
                confidence: 85,
                processing_method: 'gemini_vision',
                character_count: text.length,
                word_count: text.split(/\s+/).filter(w => w.length > 0).length,
                medical_sections: this.detectMedicalSections(text),
                success: text.length > 0
            };
        }
        catch (error) {
            return this.createErrorResult(`Gemini Vision processing failed: ${error.message}`);
        }
    }
    static detectMedicalSections(text) {
        const sections = [];
        const lowerText = text.toLowerCase();
        if (lowerText.includes('patient') || lowerText.includes('name'))
            sections.push('patient_info');
        if (lowerText.includes('diagnosis') || lowerText.includes('condition'))
            sections.push('diagnosis');
        if (lowerText.includes('laboratory') || lowerText.includes('lab') || lowerText.includes('test'))
            sections.push('laboratory');
        if (lowerText.includes('medication') || lowerText.includes('drug') || lowerText.includes('treatment'))
            sections.push('medications');
        if (lowerText.includes('biomarker') || lowerText.includes('receptor') || lowerText.includes('positive') || lowerText.includes('negative'))
            sections.push('biomarkers');
        return sections;
    }
    static getMimeType(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.bmp': 'image/bmp',
            '.webp': 'image/webp'
        };
        return mimeTypes[ext] || 'image/png';
    }
    static createErrorResult(errorMessage) {
        return {
            text: '',
            confidence: 0,
            processing_method: 'direct_pdf',
            character_count: 0,
            word_count: 0,
            medical_sections: [],
            success: false,
            error: errorMessage
        };
    }
    static async cleanup() {
        if (this.tesseractWorker) {
            await this.tesseractWorker.terminate();
            this.tesseractWorker = null;
            console.log('🔤 Tesseract worker terminated');
        }
    }
}
