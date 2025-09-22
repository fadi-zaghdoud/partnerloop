/**
 * Sample implementation showing how to use the diagramExtractor module
 * in the PDF creation controller
 */

// In pdfCreationController.js

// Import the diagram extractor
const diagramExtractor = require('./diagramExtractor');

async function createSearchablePdfWithDiagrams(req, res) {
  try {
    // ... [existing code for handling file uploads] ...
    
    // Process the image with OCR
    const { result, processedImagePath } = await processImageWithOCR(file.path);
    
    // Create PDF document
    const pdfDoc = await PDFDocument.create();
    
    // Add fonts
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    
    // Create a new page
    const page = pdfDoc.addPage([595, 842]); // A4 size
    const { width, height } = page.getSize();
    const margin = 50;
    
    // Calculate scaling factor based on image and page dimensions
    const imgDimensions = await getImageDimensions(processedImagePath);
    const scale = calculateScaleFactor(imgDimensions, width, height, margin);
    
    // First, try to extract and recreate diagrams
    console.log("Attempting to extract diagrams from document...");
    
    const diagramExtracted = await diagramExtractor.extractAndRenderDiagrams(
      processedImagePath,
      page,
      { width, height, margin, scale },
      { regular: helveticaFont, bold: helveticaBold }
    );
    
    if (diagramExtracted) {
      console.log("Diagram extraction and recreation successful");
    } else {
      console.log("No diagrams detected, falling back to standard OCR text placement");
      
      // If no diagrams detected, check for tables in OCR data
      console.log("Checking for tabular data in OCR results...");
      
      const words = result.data.words || [];
      const tableData = diagramExtractor.extractTabularData(words);
      
      if (tableData && tableData.rows.length > 0) {
        console.log(`Detected a table with ${tableData.rows.length} rows`);
        
        // Convert to PDF space and render
        const pdfTableData = diagramExtractor.convertTableToPdfSpace(
          tableData,
          { width, height, imageWidth: result.data.width, imageHeight: result.data.height, margin, scale }
        );
        
        // Draw the table
        await diagramExtractor.renderBasicTable(page, pdfTableData);
      } else {
        console.log("No tables detected, placing standard OCR text");
        
        // Standard text placement from OCR data
        // ... [existing code for text placement] ...
      }
    }
    
    // Add metadata and save PDF
    pdfDoc.setTitle("Enhanced Searchable PDF with Diagrams");
    pdfDoc.setAuthor("PartnerLoop Document System");
    pdfDoc.setSubject("Automatically generated searchable document");
    pdfDoc.setKeywords(["searchable", "pdf", "ocr", "diagrams"]);
    
    // Save PDF to buffer and send response
    const pdfBytes = await pdfDoc.save();
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="searchable-${file.originalname}.pdf"`);
    res.send(Buffer.from(pdfBytes));
    
  } catch (error) {
    console.error("Error creating searchable PDF with diagrams:", error);
    res.status(500).send({ error: "Failed to create searchable PDF" });
  }
}

// Helper function to calculate scale factor
function calculateScaleFactor(imgDimensions, pageWidth, pageHeight, margin) {
  const availableWidth = pageWidth - (2 * margin);
  const availableHeight = pageHeight - (2 * margin);
  
  const widthRatio = availableWidth / imgDimensions.width;
  const heightRatio = availableHeight / imgDimensions.height;
  
  // Use the smaller ratio to ensure the entire image fits
  return Math.min(widthRatio, heightRatio) * 0.95; // 95% to leave some extra margin
}

// Helper function to get image dimensions
async function getImageDimensions(imagePath) {
  const sharp = require('sharp');
  const metadata = await sharp(imagePath).metadata();
  return {
    width: metadata.width,
    height: metadata.height
  };
}
