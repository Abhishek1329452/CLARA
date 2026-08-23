import pdfParse from 'pdf-parse';
import fs from 'fs';
import path from 'path';
import { GoogleGenerativeAI } from '@google/generative-ai';
export class FixedOCRService {
    static geminiClient = null;
    static async initialize() {
        console.log('🚀 Initializing Fixed OCR Service...');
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
            // Step 1: Try direct text extraction
            console.log('🔍 Attempting direct PDF text extraction...');
            const directResult = await this.extractTextDirectly(filePath);
            if (directResult.success && directResult.text.length > 100) {
                console.log(`✅ Direct PDF extraction successful: ${directResult.text.length} characters`);
                return directResult;
            }
            console.log('⚠️ Direct extraction yielded minimal content, trying Gemini Vision...');
            // Step 2: Try Gemini Direct PDF processing
            if (this.geminiClient) {
                try {
                    const geminiResult = await this.processWithGeminiDirectPDF(filePath);
                    if (geminiResult.success && geminiResult.text.length > 50) {
                        console.log(`✅ Gemini Direct PDF processing successful: ${geminiResult.text.length} characters`);
                        return geminiResult;
                    }
                }
                catch (geminiError) {
                    console.warn('⚠️ Gemini Direct PDF processing failed:', geminiError.message);
                }
            }
            // Step 3: If all else fails, return whatever we got from direct extraction
            if (directResult.text.length > 0) {
                console.log('📝 Using minimal direct text extraction result');
                return {
                    ...directResult,
                    processing_method: 'fallback',
                    confidence: Math.max(20, directResult.confidence)
                };
            }
            return this.createErrorResult('All PDF processing methods failed');
        }
        catch (error) {
            console.error('PDF processing error:', error.message);
            return this.createErrorResult(error.message);
        }
    }
    static async extractTextDirectly(filePath) {
        try {
            const dataBuffer = fs.readFileSync(filePath);
            const data = await pdfParse(dataBuffer);
            const text = data.text.trim();
            console.log(`📖 Direct text extraction: ${text.length} characters`);
            // Calculate confidence based on content quality
            let confidence = 60;
            if (text.length > 100)
                confidence += 15;
            if (text.length > 500)
                confidence += 15;
            if (text.toLowerCase().includes('patient'))
                confidence += 5;
            if (text.toLowerCase().includes('diagnosis'))
                confidence += 5;
            return {
                text,
                confidence: Math.min(95, confidence),
                processing_method: 'direct_pdf',
                character_count: text.length,
                word_count: text.split(/\s+/).filter(w => w.length > 0).length,
                success: true
            };
        }
        catch (error) {
            return this.createErrorResult(`Direct PDF extraction failed: ${error.message}`);
        }
    }
    static async processWithGeminiDirectPDF(filePath) {
        console.log(`🤖 Processing PDF directly with Gemini Vision: ${path.basename(filePath)}`);
        try {
            const pdfBuffer = fs.readFileSync(filePath);
            const pdfBase64 = pdfBuffer.toString('base64');
            console.log(`📊 PDF size: ${(pdfBuffer.length / 1024).toFixed(2)} KB`);
            if (!this.geminiClient) {
                throw new Error('Gemini client not initialized');
            }
            const model = this.geminiClient.getGenerativeModel({ model: "gemini-1.5-flash" });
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
                // Calculate confidence based on extracted content
                let confidence = 80; // High base confidence for Gemini
                if (text.length > 500)
                    confidence += 10;
                if (text.toLowerCase().includes('patient'))
                    confidence += 5;
                if (text.toLowerCase().includes('diagnosis'))
                    confidence += 5;
                return {
                    text: text.trim(),
                    confidence: Math.min(95, confidence),
                    processing_method: 'gemini_pdf',
                    character_count: text.length,
                    word_count: text.split(/\s+/).filter(word => word.length > 0).length,
                    success: true
                };
            }
            else {
                throw new Error('No text extracted from PDF using Gemini Vision');
            }
        }
        catch (error) {
            console.error(`❌ Gemini Direct PDF processing failed: ${error.message}`);
            return this.createErrorResult(`Gemini PDF processing failed: ${error.message}`);
        }
    }
    static createErrorResult(errorMessage) {
        return {
            text: '',
            confidence: 0,
            processing_method: 'fallback',
            character_count: 0,
            word_count: 0,
            success: false,
            error: errorMessage
        };
    }
}
export default FixedOCRService;
