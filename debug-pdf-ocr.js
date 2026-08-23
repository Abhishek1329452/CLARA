const fs = require('fs');
const path = require('path');

async function debugPDFOCR() {
    try {
        console.log('🔍 Debugging PDF OCR extraction...');

        // Test with one of the uploaded PDFs
        const testPDFPath = './backend/uploads/medical_files-1758524476817-167026430.pdf';

        if (!fs.existsSync(testPDFPath)) {
            console.log('❌ Test PDF not found, trying another...');

            // Get the first available PDF
            const uploadDir = './backend/uploads/';
            const pdfFiles = fs.readdirSync(uploadDir).filter(f => f.endsWith('.pdf'));

            if (pdfFiles.length === 0) {
                console.log('❌ No PDF files found in uploads directory');
                return;
            }

            const firstPDF = path.join(uploadDir, pdfFiles[0]);
            console.log(`📄 Testing with: ${firstPDF}`);

            // Test PDF parsing
            const pdfParse = require('pdf-parse');
            const pdfBuffer = fs.readFileSync(firstPDF);

            console.log('📖 Attempting basic PDF text extraction...');
            const data = await pdfParse(pdfBuffer);

            console.log('\n📊 PDF ANALYSIS:');
            console.log('─'.repeat(50));
            console.log('File size:', fs.statSync(firstPDF).size, 'bytes');
            console.log('PDF pages:', data.numpages);
            console.log('PDF version:', data.version);
            console.log('Text length:', data.text.length, 'characters');

            if (data.text.length > 0) {
                console.log('\n✅ TEXT EXTRACTION SUCCESSFUL');
                console.log('First 500 characters:');
                console.log('─'.repeat(30));
                console.log(data.text.substring(0, 500));
                console.log('─'.repeat(30));

                // Check for medical keywords
                const medicalKeywords = ['patient', 'diagnosis', 'age', 'gender', 'treatment', 'medication', 'laboratory', 'pathology'];
                const foundKeywords = medicalKeywords.filter(keyword =>
                    data.text.toLowerCase().includes(keyword)
                );

                console.log('\n🔬 Medical Keywords Found:');
                foundKeywords.forEach(keyword => console.log(`  ✅ ${keyword}`));

                if (foundKeywords.length === 0) {
                    console.log('  ❌ No medical keywords found - this might not be a medical document');
                }

            } else {
                console.log('\n❌ NO TEXT EXTRACTED');
                console.log('This PDF might be:');
                console.log('  - Image-based (scanned documents)');
                console.log('  - Encrypted or protected');
                console.log('  - Corrupted');
                console.log('  - Empty');

                console.log('\n🔧 Testing alternative extraction methods...');

                // Test with different PDF parsing options
                const strictData = await pdfParse(pdfBuffer, {
                    normalizeWhitespace: true,
                    disableCombineTextItems: false
                });

                if (strictData.text.length > 0) {
                    console.log('✅ Alternative extraction worked:', strictData.text.length, 'characters');
                } else {
                    console.log('❌ Alternative extraction also failed');
                    console.log('This PDF likely requires OCR (image processing)');
                }
            }

        } else {
            console.log(`📄 Testing with: ${testPDFPath}`);
        }

    } catch (error) {
        console.error('❌ PDF OCR debug failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

debugPDFOCR();