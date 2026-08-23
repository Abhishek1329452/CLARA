const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');
const path = require('path');

async function testGeminiPDFExtraction() {
    try {
        console.log('🔍 Testing Gemini Vision API for direct PDF processing...');

        if (!process.env.GEMINI_API_KEY) {
            console.log('❌ GEMINI_API_KEY not set');
            return;
        }

        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        // Try with one of the existing PDFs
        const uploadDir = './backend/uploads/';
        const pdfFiles = fs.readdirSync(uploadDir).filter(f => f.endsWith('.pdf'));

        if (pdfFiles.length === 0) {
            console.log('❌ No PDF files found');
            return;
        }

        const testPDF = path.join(uploadDir, pdfFiles[0]);
        console.log(`📄 Testing with PDF: ${testPDF}`);

        // Read PDF as buffer and convert to base64
        const pdfBuffer = fs.readFileSync(testPDF);
        const pdfBase64 = pdfBuffer.toString('base64');

        console.log(`📊 PDF size: ${(pdfBuffer.length / 1024).toFixed(2)} KB`);

        const prompt = `
You are a medical document OCR specialist. Please extract ALL text content from this PDF medical document.

IMPORTANT INSTRUCTIONS:
1. Extract ALL visible text, including headers, patient information, test results, diagnoses, medications, etc.
2. Preserve the structure and formatting as much as possible
3. If you see medical data like patient age, gender, diagnosis, lab results, biomarkers, medications - extract them completely
4. Include any numerical values, percentages, dates, and units
5. If the document contains tables, preserve the table structure
6. Return the complete extracted text in a readable format

Please provide the full text extraction:`;

        console.log('🤖 Sending PDF to Gemini Vision API...');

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

        console.log('\n✅ Gemini Vision Response:');
        console.log('─'.repeat(50));
        console.log('Response length:', text.length, 'characters');

        if (text.length > 0) {
            console.log('\n📄 Extracted Text (first 1000 chars):');
            console.log('─'.repeat(30));
            console.log(text.substring(0, 1000));
            console.log('─'.repeat(30));

            // Check for medical keywords
            const medicalKeywords = ['patient', 'diagnosis', 'age', 'gender', 'laboratory', 'biomarker', 'medication', 'treatment'];
            const foundKeywords = medicalKeywords.filter(keyword =>
                text.toLowerCase().includes(keyword)
            );

            console.log('\n🔬 Medical Keywords Found:');
            foundKeywords.forEach(keyword => console.log(`  ✅ ${keyword}`));

            if (foundKeywords.length > 0) {
                console.log('\n✅ SUCCESS: Gemini Vision can extract medical content from PDFs!');
                console.log('This can be used as a workaround for missing ImageMagick.');
            } else {
                console.log('\n⚠️ Text extracted but no medical keywords found');
            }

        } else {
            console.log('❌ No text extracted from PDF');
        }

    } catch (error) {
        console.error('❌ Gemini PDF test failed:', error.message);
        if (error.message.includes('quota') || error.message.includes('QUOTA_EXCEEDED')) {
            console.log('💡 Note: This is a quota issue, not a functionality issue');
        }
    }
}

testGeminiPDFExtraction();