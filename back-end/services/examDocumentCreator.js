const fs = require('fs');
const PDFDocument = require('pdfkit');
const path = require('path');
const temp = require('temp').track();
const Tesseract = require('tesseract.js');
const basicImageProcessing = require('./basicImageProcessing');

/**
 * Creates a professional exam document from images without relying on OpenCV
 * @param {Array<string>} images - Array of image paths
 * @param {Object} options - Formatting options
 * @returns {Promise<string>} Path to created PDF
 */
async function createExamDocument(images, options = {}) {
  const {
    title = 'EXAMEN',
    theme = 'modern',
    headerLogo = null,
    footerText = 'Página {page} de {pages}'
  } = options;
  
  console.log(`Creating exam document with ${images.length} images`);
  console.log('Options:', JSON.stringify(options));
  
  try {
    // Create temp file for output PDF
    const outputPath = temp.path({suffix: '.pdf'});
    
    // Create a new PDF document
    const doc = new PDFDocument({
      autoFirstPage: false,
      margin: 50,
      info: {
        Title: title,
        Author: 'PartnerLoop Document Scanner',
        Subject: 'Digital Exam Document',
        Keywords: 'exam, document, digital',
        CreationDate: new Date()
      }
    });
    
    // Pipe the PDF output to a file
    const writeStream = fs.createWriteStream(outputPath);
    doc.pipe(writeStream);
    
    // Process each image
    let pageNum = 0;
    for (let i = 0; i < images.length; i++) {
      const imagePath = images[i];
      console.log(`Processing exam image ${i+1}/${images.length}: ${imagePath}`);
      
      try {
        // Pre-process image with Sharp for better OCR results
        const processedPath = temp.path({suffix: '.png'});
        await basicImageProcessing(imagePath, 'text', processedPath);
        
        // Perform OCR to extract text
        console.log(`Performing OCR on exam image ${i+1}...`);
        const ocrResult = await Tesseract.recognize(
          processedPath,
          'eng',
          { 
            logger: m => {
              if (m.status === 'recognizing text') {
                console.log(`OCR Progress: ${Math.floor(m.progress * 100)}%`);
              }
            }
          }
        );
        
        // Extract text and structure
        const text = ocrResult.data.text;
        console.log(`OCR completed for image ${i+1}, found ${text.length} characters`);
        
        // Analyze text structure to identify questions
        const lines = text.split('\n').filter(line => line.trim().length > 0);
        
        // Add a new page
        pageNum++;
        doc.addPage({
          size: 'A4',
          margin: 50
        });
        
        // Add header
        doc.fontSize(18)
           .font('Helvetica-Bold')
           .text(title.toUpperCase(), {align: 'center'})
           .moveDown(0.5);
        
        // Add a horizontal line
        doc.lineWidth(1)
           .moveTo(50, doc.y)
           .lineTo(doc.page.width - 50, doc.y)
           .stroke()
           .moveDown(1);
        
        // Process lines to format questions properly
        doc.font('Helvetica');
        let inQuestion = false;
        let questionNum = 0;
        
        for (let j = 0; j < lines.length; j++) {
          const line = lines[j].trim();
          
          // Try to identify question numbers (patterns like "1.", "Question 1:", etc.)
          const questionMatch = line.match(/^(\d+[\.\):]|[A-Z][\.\):]|Question\s+\d+[\.\):]|Exercise\s+\d+[\.\):])/i);
          
          if (questionMatch) {
            questionNum++;
            inQuestion = true;
            
            // Format question number in bold
            doc.font('Helvetica-Bold')
               .fontSize(12)
               .text(line, {continued: false})
               .font('Helvetica')
               .fontSize(11)
               .moveDown(0.5);
          } 
          // Check for likely answer options (a., b., c., etc.)
          else if (line.match(/^[a-z][\.\)](\s|$)/i) && inQuestion) {
            doc.fontSize(11)
               .text(line, {indent: 20})
               .moveDown(0.3);
          }
          // Regular text content
          else {
            doc.fontSize(11)
               .text(line, inQuestion ? {indent: 10} : {})
               .moveDown(0.3);
          }
          
          // Check if we need a page break
          if (doc.y > doc.page.height - 100) {
            // Add footer on current page before adding a new one
            doc.fontSize(9)
               .text(
                 footerText.replace('{page}', pageNum).replace('{pages}', '{total-pages}'),
                 50, 
                 doc.page.height - 50,
                 {align: 'center'}
               );
               
            // Add new page
            pageNum++;
            doc.addPage();
            
            // Add header on new page
            doc.fontSize(18)
               .font('Helvetica-Bold')
               .text(title.toUpperCase(), {align: 'center'})
               .moveDown(0.5);
            
            doc.lineWidth(1)
               .moveTo(50, doc.y)
               .lineTo(doc.page.width - 50, doc.y)
               .stroke()
               .moveDown(1);
               
            doc.font('Helvetica')
               .fontSize(11);
          }
        }
        
        // Add footer with page number
        doc.fontSize(9)
           .text(
             footerText.replace('{page}', pageNum).replace('{pages}', '{total-pages}'),
             50, 
             doc.page.height - 50,
             {align: 'center'}
           );
           
        // Clean up temp files
        fs.unlinkSync(processedPath);
        
      } catch (imageError) {
        console.error(`Error processing exam image ${i+1}:`, imageError);
        // If an image fails, add the original image to the PDF
        try {
          pageNum++;
          doc.addPage();
          doc.image(imagePath, {
            fit: [doc.page.width - 100, doc.page.height - 150],
            align: 'center',
            valign: 'center'
          });
          
          // Add footer with page number
          doc.fontSize(9)
             .text(
               footerText.replace('{page}', pageNum).replace('{pages}', '{total-pages}'),
               50, 
               doc.page.height - 50,
               {align: 'center'}
             );
        } catch (fallbackError) {
          console.error(`Could not even add original image to PDF:`, fallbackError);
          // Continue to next image
        }
      }
    }
    
    // Replace placeholder for total pages
    const totalPages = pageNum;
    doc.info.Pages = totalPages;
    
    // Finalize the PDF
    doc.end();
    
    // Wait for the file to be fully written
    return new Promise((resolve, reject) => {
      writeStream.on('finish', () => {
        console.log(`Exam document created successfully: ${outputPath}`);
        resolve(outputPath);
      });
      
      writeStream.on('error', (error) => {
        console.error('Error creating exam document:', error);
        reject(error);
      });
    });
    
  } catch (error) {
    console.error('Error creating exam document:', error);
    throw error;
  }
}

module.exports = createExamDocument;
