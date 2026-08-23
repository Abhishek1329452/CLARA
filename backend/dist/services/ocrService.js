import { createWorker } from 'tesseract.js';
import pdf2pic from 'pdf2pic';
import fs from 'fs';
import path from 'path';
export class OCRService {
    static worker = null;
    static async initializeWorker() {
        if (!this.worker) {
            this.worker = await createWorker('eng');
            console.log('🔤 OCR Worker initialized successfully');
        }
    }
    static async extractTextFromImage(imagePath) {
        await this.initializeWorker();
        try {
            const { data: { text, confidence } } = await this.worker.recognize(imagePath);
            return {
                text: text.trim(),
                confidence: Math.round(confidence)
            };
        }
        catch (error) {
            console.error('Error extracting text from image:', error);
            throw new Error(`OCR failed: ${error.message}`);
        }
    }
    static async extractTextFromPDF(pdfPath) {
        await this.initializeWorker();
        try {
            // Convert PDF to images
            const convert = pdf2pic.fromPath(pdfPath, {
                density: 300, // High quality
                saveFilename: "page",
                savePath: path.dirname(pdfPath),
                format: "png",
                width: 2000,
                height: 2000
            });
            // Get number of pages
            const pdfStats = fs.statSync(pdfPath);
            if (pdfStats.size === 0) {
                throw new Error('PDF file is empty');
            }
            // Convert first 5 pages (limit for performance)
            const pagePromises = [];
            for (let i = 1; i <= 5; i++) {
                pagePromises.push(convert(i, { responseType: "image" })
                    .then(resolve => resolve.path)
                    .catch(() => null) // Handle cases where page doesn't exist
                );
            }
            const imagePaths = (await Promise.all(pagePromises)).filter(Boolean);
            if (imagePaths.length === 0) {
                throw new Error('No pages could be converted from PDF');
            }
            // Extract text from each page
            const pageTexts = [];
            const confidences = [];
            for (const imagePath of imagePaths) {
                try {
                    const result = await this.extractTextFromImage(imagePath);
                    pageTexts.push(result.text);
                    confidences.push(result.confidence);
                    // Clean up temporary image file
                    if (fs.existsSync(imagePath)) {
                        fs.unlinkSync(imagePath);
                    }
                }
                catch (error) {
                    console.error(`Error processing page ${imagePath}:`, error);
                }
            }
            const combinedText = pageTexts.join('\n\n--- PAGE BREAK ---\n\n');
            const averageConfidence = confidences.length > 0
                ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length)
                : 0;
            return {
                text: combinedText.trim(),
                confidence: averageConfidence,
                pages: pageTexts
            };
        }
        catch (error) {
            console.error('Error extracting text from PDF:', error);
            throw new Error(`PDF OCR failed: ${error.message}`);
        }
    }
    static async processFile(filePath) {
        const fileExtension = path.extname(filePath).toLowerCase();
        switch (fileExtension) {
            case '.pdf':
                return this.extractTextFromPDF(filePath);
            case '.png':
            case '.jpg':
            case '.jpeg':
            case '.tiff':
            case '.bmp':
                return this.extractTextFromImage(filePath);
            default:
                throw new Error(`Unsupported file type: ${fileExtension}`);
        }
    }
    static async cleanup() {
        if (this.worker) {
            await this.worker.terminate();
            this.worker = null;
            console.log('🔤 OCR Worker terminated');
        }
    }
}
export default OCRService;
