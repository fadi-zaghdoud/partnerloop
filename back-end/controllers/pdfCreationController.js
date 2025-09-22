const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const axios = require('axios');
const { cloudinary } = require('../config/cloudinary');
const temp = require('temp').track(); // Track and cleanup temp files
const util = require('util');
const sharp = require('sharp');
const Tesseract = require('tesseract.js');
const { PDFDocument: PDFLib, rgb, StandardFonts } = require('pdf-lib');

// Import our custom OpenCV helper
const opencvHelper = require('./opencvHelper');

// Import basic image processing utility that doesn't require OpenCV
const basicImageProcessing = require('./basicImageProcessing');
// Import document processing function
const { processImageForDocument } = require('./processImageForDocument');

// Initialize OpenCV in a Node.js compatible way
let cv = opencvHelper.initializeOpenCV();
let isOpenCVInitialized = opencvHelper.isInitialized();

// Import specialized modules
const diagramExtractor = require('./diagramExtractor');
const documentFormatter = require('./documentFormatter');
const examDocumentCreator = require('./examDocumentCreator');

// Preload models to avoid any circular dependencies
const Project = require('../models/Projects');
const ProjectDocument = require('../models/ProjectDocument');

// Controller object that will be exported
const pdfCreationController = {};

/**
 * Create a PDF document from an array of images
 * Images can be URLs from Cloudinary or any accessible URL
 */
pdfCreationController.createPdfFromImages = async (req, res) => {
  try {
    const { images, title } = req.body;
    
    if (!images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one image is required'
      });
    }
    
    // Create a unique name for the PDF
    const timestamp = Date.now();
    const randomStr = Math.round(Math.random() * 1e9);
    const sanitizedTitle = (title || 'Combined-Images').replace(/[^a-z0-9]/gi, '-').toLowerCase();
    const pdfFilename = `${sanitizedTitle}-${timestamp}-${randomStr}.pdf`;
    
    // Create a temporary PDF file
    const tempPdfPath = temp.path({ suffix: '.pdf' });
    
    // Create a PDF document
    const doc = new PDFDocument({
      autoFirstPage: false, // We'll add pages as we process images
      info: {
        Title: title || 'Combined Images',
        Author: req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Partner Loop User',
      }
    });
    
    // Pipe the PDF to a file
    const writeStream = fs.createWriteStream(tempPdfPath);
    doc.pipe(writeStream);
    
    console.log(`Creating PDF '${pdfFilename}' from ${images.length} images`);
    
    // Process each image and add it to the PDF
    for (const imageUrl of images) {
      try {
        console.log(`Processing image URL: ${imageUrl}`);
        
        // Fetch the image data
        const response = await axios.get(imageUrl, {
          responseType: 'arraybuffer'
        });
        
        // Get image dimensions
        const img = doc.openImage(response.data);
        
        // Add a new page with the image dimensions
        // Use either landscape or portrait based on image orientation
        if (img.width > img.height) {
          // Landscape orientation
          doc.addPage({ size: [img.width, img.height], margin: 0 });
        } else {
          // Portrait orientation
          doc.addPage({ size: [img.width, img.height], margin: 0 });
        }
        
        // Add the image to fill the page
        doc.image(response.data, 0, 0, {
          fit: [doc.page.width, doc.page.height],
          align: 'center',
          valign: 'center'
        });
        
      } catch (imgError) {
        console.error(`Error processing image ${imageUrl}:`, imgError);
        // Continue with the next image if one fails
      }
    }
    
    // Finalize the PDF and use a Promise to handle stream completion
    doc.end();
    
    // Create a promise that resolves when the stream finishes or rejects on error
    const streamFinished = new Promise((resolve, reject) => {
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
    });
    
    try {
      // Wait for the PDF to be fully written
      await streamFinished;
      
      // Upload the PDF to Cloudinary
      const result = await cloudinary.uploader.upload(tempPdfPath, {
        resource_type: 'raw',
        public_id: path.basename(pdfFilename, '.pdf'),
        folder: 'project-documents',
        format: 'pdf'
      });
      
      console.log('PDF uploaded to Cloudinary:', result.secure_url);
      
      // Create a document object with fields matching ProjectDocument model
      const document = {
        originalName: pdfFilename,
        filename: pdfFilename, 
        url: result.secure_url,
        size: result.bytes,
        mimeType: 'application/pdf',
        documentType: 'PDF',
        cloudinaryId: result.public_id,
        description: title ? `PDF created from ${images.length} images: ${title}` : `PDF created from ${images.length} images`
      };
      
      // Clean up the temporary file
      temp.cleanup();
      
      return res.status(200).json({
        success: true,
        message: 'PDF created successfully',
        document: document
      });
    } catch (err) {
      console.error('Error with PDF creation or upload:', err);
      // Clean up the temporary file in case of error
      temp.cleanup();
      return res.status(500).json({
        success: false,
        message: 'Error creating or uploading PDF'
      });
    }
    
  } catch (error) {
    console.error('Error creating PDF from images:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while creating PDF'
    });
  }
};

/**
 * Save the PDF created from images to a project's documents
 */
pdfCreationController.savePdfToProject = async (req, res) => {
  try {
    const { projectId, document } = req.body;
    
    if (!projectId || !document || !document.url) {
      return res.status(400).json({
        success: false,
        message: 'Project ID and document information are required'
      });
    }
    
    // Use the Project and ProjectDocument models that were preloaded
    // Check if the project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }
    
    // Ensure we have a user ID from the request
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }
    
    // Create a new document in the database
    const newDocument = new ProjectDocument({
      project: projectId,
      filename: document.filename || `pdf-${Date.now()}`,
      originalName: document.originalName,
      url: document.url,
      size: document.size || 0,
      mimeType: document.mimeType || 'application/pdf',
      documentType: 'PDF',
      cloudinaryId: document.cloudinaryId || document.cloudinaryPublicId,
      description: document.description,
      uploadedBy: req.user._id
    });
    
    const savedDocument = await newDocument.save();
    
    return res.status(201).json({
      success: true,
      message: 'PDF saved to project successfully',
      document: savedDocument
    });
    
  } catch (error) {
    console.error('Error saving PDF to project:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while saving PDF to project'
    });
  }
};

/**
 * Advanced document scanner similar to CamScanner
 * Detects document edges, corrects perspective, and enhances the document
 * 
 * This function is now imported from processImageForDocument.js to fix syntax issues
 */
// Old processImageForDocument function has been removed and replaced with the import at the top of this file

/**
 * Create a document-like PDF from uploaded image files
 * This function processes images to look like scanned documents
 */

/**
 * Create a document-like PDF from uploaded image files
 * This function processes images to look like scanned documents
 */
pdfCreationController.createPdfFromUploadedImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No image files were uploaded'
      });
    }
    
    const { title, documentType, processingMode } = req.body;
    const files = req.files;
    const processType = documentType || 'document'; // Default to 'document'
    const mode = processingMode || 'document'; // Default processing mode
    
    // Create a unique name for the PDF
    const timestamp = Date.now();
    const randomStr = Math.round(Math.random() * 1e9);
    const sanitizedTitle = (title || 'Scanned-Document').replace(/[^a-z0-9]/gi, '-').toLowerCase();
    const pdfFilename = `${sanitizedTitle}-${timestamp}-${randomStr}.pdf`;
    
    // Create a temporary PDF file
    const tempPdfPath = temp.path({ suffix: '.pdf' });
    
    // Create a PDF document with standard A4 page size
    const doc = new PDFDocument({
      autoFirstPage: false,
      info: {
        Title: title || 'Scanned Document',
        Author: req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Partner Loop User',
        Keywords: 'scanned document, enhanced document'
      }
    });
    
    // Pipe the PDF to a file
    const writeStream = fs.createWriteStream(tempPdfPath);
    doc.pipe(writeStream);
    
    console.log(`Creating document-like PDF '${pdfFilename}' from ${files.length} uploaded images`);
    
    // Process each uploaded image and add it to the PDF
    for (const file of files) {
      try {
        console.log(`Processing uploaded image: ${file.originalname}`);
        
        // Get image path
        const imagePath = file.path;
        
        // Process the image to make it look like a scanned document
        const processedImagePath = processType === 'document' ? 
          await processImageForDocument(imagePath, mode) : 
          imagePath; // Use original if not document type
        
        // Get image dimensions
        const img = doc.openImage(processedImagePath);
        
        // Calculate the page dimensions (use standard A4 size)
        // A4 dimensions: 595.28 x 841.89 points (standard in PDFKit)
        const pageWidth = 595.28;
        const pageHeight = 841.89;
        
        // Add a new page with A4 dimensions
        doc.addPage({ size: [pageWidth, pageHeight], margin: 40 });
        
        // Calculate the dimensions for the image to fit on the page with margins
        const maxWidth = pageWidth - 80; // 40pt margin on each side
        const maxHeight = pageHeight - 80; // 40pt margin on top and bottom
        
        // Calculate the scaling factor to fit the image within the available space
        const widthRatio = maxWidth / img.width;
        const heightRatio = maxHeight / img.height;
        const scaleFactor = Math.min(widthRatio, heightRatio);
        
        // Calculate the dimensions of the scaled image
        const scaledWidth = img.width * scaleFactor;
        const scaledHeight = img.height * scaleFactor;
        
        // Calculate the position to center the image on the page
        const x = (pageWidth - scaledWidth) / 2;
        const y = (pageHeight - scaledHeight) / 2;
        
        // Add the image to the page
        doc.image(processedImagePath, x, y, {
          width: scaledWidth,
          height: scaledHeight
        });
        
        // Clean up processed image temp file if it's different from the original
        if (processedImagePath !== imagePath) {
          fs.unlinkSync(processedImagePath);
        }
        
      } catch (imgError) {
        console.error(`Error processing uploaded image ${file.originalname}:`, imgError);
        // Continue with the next image if one fails
      }
    }
    
    // Finalize the PDF and use a Promise to handle stream completion
    doc.end();
    
    // Create a promise that resolves when the stream finishes or rejects on error
    const streamFinished = new Promise((resolve, reject) => {
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
    });
    
    try {
      // Wait for the PDF to be fully written
      await streamFinished;
      
      // Upload the PDF to Cloudinary
      const result = await cloudinary.uploader.upload(tempPdfPath, {
        resource_type: 'raw',
        public_id: path.basename(pdfFilename, '.pdf'),
        folder: 'project-documents',
        format: 'pdf'
      });
      
      console.log('Document-like PDF uploaded to Cloudinary:', result.secure_url);
      
      // Create a document object with fields matching ProjectDocument model
      const document = {
        originalName: pdfFilename,
        filename: pdfFilename, 
        url: result.secure_url,
        size: result.bytes,
        mimeType: 'application/pdf',
        documentType: 'PDF',
        cloudinaryId: result.public_id,
        description: title ? 
          `Scanned document created from ${files.length} images: ${title}` : 
          `Scanned document created from ${files.length} images`
      };
      
      // Clean up the temporary file and uploaded images
      temp.cleanup();
      
      return res.status(200).json({
        success: true,
        message: 'Document-like PDF created successfully',
        document: document
      });
    } catch (err) {
      console.error('Error with PDF creation or upload:', err);
      // Clean up the temporary file in case of error
      temp.cleanup();
      return res.status(500).json({
        success: false,
        message: 'Error creating or uploading document-like PDF'
      });
    }
    
  } catch (error) {
    console.error('Error creating document-like PDF:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while creating document-like PDF'
    });
  }
};

/**
 * Create a searchable PDF with real text using OCR
 * This converts image-based documents into proper text PDFs
 * that look like they were created directly on a computer
 */
pdfCreationController.createSearchablePdfWithOCR = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No image files were uploaded'
      });
    }

    const { title, documentStyle = 'standard' } = req.body;
    const files = req.files;
    
    // Create a unique name for the PDF
    const timestamp = Date.now();
    const randomStr = Math.round(Math.random() * 1e9);
    const sanitizedTitle = (title || 'Digital-Document').replace(/[^a-z0-9]/gi, '-').toLowerCase();
    const pdfFilename = `${sanitizedTitle}-${timestamp}-${randomStr}.pdf`;
    
    // Create a temporary PDF file path
    const tempPdfPath = temp.path({ suffix: '.pdf' });
    
    console.log(`Creating professional digital document PDF '${pdfFilename}' from ${files.length} images with OCR`);
    
    // Create a new PDF document using pdf-lib (which supports text embedding)
    const pdfDoc = await PDFLib.create();
    
    // Track the current page reference
    let page;
    
    // Add each page from OCR results
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      console.log(`Processing image ${i+1}/${files.length}: ${file.originalname}`);
      
      try {
        // Process the image to extract just the document using our enhanced document scanner
        // This performs edge detection, perspective correction, and optimized processing
        console.log(`Processing document from image ${file.originalname}`);
        const processedImagePath = await processImageForDocument(file.path, 'text'); // Use 'text' mode for better OCR
        
        // Perform OCR on the processed image with more detailed options
        console.log(`Performing advanced OCR on document ${i+1}...`);
        let result;
        try {
          result = await Tesseract.recognize(
            processedImagePath,
            'eng', // English language
            { 
              logger: progress => { 
                if (progress.status === 'recognizing text') 
                  console.log(`OCR Progress: ${progress.progress * 100}%`) 
              },
              // These settings help with layout analysis
              tessedit_pageseg_mode: '1', // Automatic page segmentation with OSD
              preserve_interword_spaces: '1'
            }
          );
          
          // Ensure result has the expected structure
          if (!result.data) {
            result.data = { text: '', words: [], lines: [] };
          }
        } catch (ocrError) {
          console.error('OCR error:', ocrError);
          // Provide a fallback result
          result = {
            data: {
              text: 'OCR processing failed',
              words: [],
              lines: []
            }
          };
        }

        // Check if result.data and result.data.lines exist before accessing length
        const linesCount = result.data && result.data.lines ? result.data.lines.length : 0;
        console.log(`Found ${linesCount} lines of text`);
        
        // If no text was found, use fallback approach with original image
        if (linesCount === 0) {
          console.log("No text found in OCR results. Using original image as fallback...");
          
          // Create a temporary PDF document for this page
          const pdfWithImage = await PDFLib.create();
          const imagePage = pdfWithImage.addPage([595, 842]); // A4 size
          
          // Load the processed image
          const imageData = fs.readFileSync(processedImagePath);
          const image = await pdfWithImage.embedPng(imageData);
          
          // Calculate dimensions to fit the image on the page
          const pageWidth = imagePage.getSize().width;
          const pageHeight = imagePage.getSize().height;
          const margin = 50;
          const maxWidth = pageWidth - 2 * margin;
          const maxHeight = pageHeight - 2 * margin;
          
          // Calculate scaled dimensions
          const imgWidth = image.width;
          const imgHeight = image.height;
          
          const scaleWidth = maxWidth / imgWidth;
          const scaleHeight = maxHeight / imgHeight;
          const scale = Math.min(scaleWidth, scaleHeight, 1);
          
          const scaledWidth = imgWidth * scale;
          const scaledHeight = imgHeight * scale;
          
          // Center the image on the page
          const x = (pageWidth - scaledWidth) / 2;
          const y = (pageHeight - scaledHeight) / 2;
          
          // Draw the image
          imagePage.drawImage(image, {
            x,
            y,
            width: scaledWidth,
            height: scaledHeight
          });
          
          // Add header text if provided
          if (title) {
            const font = await pdfWithImage.embedFont(StandardFonts.Helvetica);
            imagePage.drawText(title, {
              x: margin,
              y: pageHeight - margin / 2,
              size: 12,
              font: font,
              color: rgb(0.3, 0.3, 0.3)
            });
          }
          
          // Add footer with date
          const dateFont = await pdfWithImage.embedFont(StandardFonts.Helvetica);
          imagePage.drawText(`Created: ${new Date().toLocaleDateString()}`, {
            x: margin,
            y: margin / 2,
            size: 10,
            font: dateFont,
            color: rgb(0.5, 0.5, 0.5)
          });
          
          const formattedPdfDoc = pdfWithImage;
          
          // Merge the image document into our main document
          const formattedPages = await pdfDoc.copyPages(formattedPdfDoc, [0]);
          for (const formattedPage of formattedPages) {
            pdfDoc.addPage(formattedPage);
          }
          
          // Skip the rest of the OCR-based processing
          continue;
        }
        
        // If text was found, use the document formatter to create a professional looking PDF
        console.log("Using document formatter to create professional layout...");
        const formattedPdfDoc = await documentFormatter.createFormattedDocument(
          result.data || { text: '', words: [], lines: [] }, // Provide fallback empty data if OCR fails
          {
            documentStyle: documentStyle || 'standard',
            headerText: title || null,
            footerText: `Created: ${new Date().toLocaleDateString()}`,
            includePageNumbers: true
          });
        
        // Merge the formatted document into our main document
        const formattedPages = await pdfDoc.copyPages(formattedPdfDoc, [0]);
        for (const formattedPage of formattedPages) {
          pdfDoc.addPage(formattedPage);
        }
        
        // Keep track of the last page for future reference
        page = pdfDoc.getPage(pdfDoc.getPageCount() - 1);
        const { width, height } = page.getSize();
        
        // Set page margins
        const margin = 50;
        
        // Add a professional font for potential additional content
        const regularFont = await pdfDoc.embedFont(
          documentStyle === 'formal' ? StandardFonts.TimesRoman : StandardFonts.Helvetica
        );
        
        const boldFont = await pdfDoc.embedFont(
          documentStyle === 'formal' ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold
        );
        
        // Store OCR data for diagram processing
        const lines = result.data.lines || [];        // Sort lines by y-position (top to bottom)
        lines.sort((a, b) => a.bbox.y0 - b.bbox.y0);
        
        // Calculate scaling factor from image to PDF coordinates
        const imageHeight = result.data.height;
        const imageWidth = result.data.width;
        const scaleX = (width - (margin * 2)) / imageWidth;
        const scaleY = (height - (margin * 2)) / imageHeight;
        const scale = Math.min(scaleX, scaleY);
        
        // Process each line
        let currentSection = '';
        let inHeading = false;
        
        for (const line of lines) {
          // Extract text content and position
          const text = line.text.trim();
          if (!text) continue; // Skip empty lines
          
          // Transform coordinates from image space to PDF space
          const x = margin + (line.bbox.x0 * scale);
          
          // Calculate y-position (invert because PDF coordinates start from bottom)
          const y = height - margin - (line.bbox.y0 * scale) - 10; // Offset a bit for text height
          
          // Detect if this is likely a heading
          // Simple heuristic: if it's short, at the start of a section, or has special chars
          const isHeading = (
            text.length < 50 && 
            (line.bbox.y0 < imageHeight * 0.2 || // Top of page
             text.endsWith(':') || 
             text.toUpperCase() === text || // ALL CAPS
             /^[A-Z][a-z]*([ \-][A-Z][a-z]*)*[:.!?]?$/.test(text)) // Title Case
          );
          
          // Choose font size and style based on content analysis
          let fontSize = 12;
          let fontToUse = regularFont;
          
          if (isHeading) {
            fontSize = Math.min(16, 12 + text.length < 20 ? 4 : 2); // Bigger for shorter headings
            fontToUse = boldFont;
            inHeading = true;
          } else {
            inHeading = false;
          }
          
          // Check for indentation to detect paragraphs or bullet points
          const isIndented = line.bbox.x0 > 20;
          const actualX = isIndented ? x + 20 : x;
          
          // Draw the text on the PDF
          page.drawText(text, {
            x: actualX,
            y: y,
            size: fontSize,
            font: fontToUse,
            color: rgb(0, 0, 0) // Black text
          });
          
          // Detect if this line starts a new paragraph/section
          if (currentSection !== '' && 
              !inHeading && 
              line.bbox.y0 - lines[lines.indexOf(line) - 1]?.bbox.y1 > 20) {
            // This line is separated from the previous line, likely a new section
            currentSection = '';
          }
          
          // Update current section
          currentSection += text + ' ';
        }
        
        // Advanced detection of diagrams, tables and structural elements
        console.log("Detecting and recreating diagrams and structural elements...");
        const words = result.data.words || [];
        
        try {
          // Extract and analyze diagrams from the original image using our specialized module
          console.log("Using diagram extractor to detect UML diagrams and other structured content...");
          
          // First try to use the full diagram extractor with OpenCV
          const diagramsExtracted = await diagramExtractor.extractAndRenderDiagrams(
            processedImagePath,
            page,
            { width, height, margin, scale },
            { regular: regularFont, bold: boldFont }
          );
          
          if (!diagramsExtracted) {
            console.log("Advanced diagram extraction failed, checking for tabular data...");
            
            // If the advanced extraction fails, check for tabular data in the OCR results
            const tableData = diagramExtractor.extractTabularData(words);
            
            if (tableData && tableData.rows && tableData.rows.length > 0) {
              console.log(`Detected a table with ${tableData.rows.length} rows`);
              
              // Convert to PDF space and render
              const pdfTableData = diagramExtractor.convertTableToPdfSpace(
                tableData,
                { width, height, imageWidth: result.data.width, imageHeight: result.data.height, margin, scale }
              );
              
              // Render the basic table
              await diagramExtractor.renderBasicTable(page, pdfTableData, { rgb });
            } else {
              console.log("No structured elements detected in this image");
            }
          } else {
            console.log("Successfully extracted and rendered diagram elements");
            
            // Use text analysis to enhance the diagram with proper UML semantics
            const boxes = await diagramExtractor.enhanceDiagramWithText(
              [], // The boxes have already been processed by extractAndRenderDiagrams
              words
            );
            
            if (boxes.length > 0) {
              console.log(`Enhanced ${boxes.length} diagram elements with text analysis`);
            }
          }
        } catch (diagramError) {
          console.error("Error during diagram extraction/recreation:", diagramError);
          console.log("Continuing with standard text processing...");
        }
        
        // Clean up temporary processed image
        fs.unlinkSync(processedImagePath);
        
      } catch (error) {
        console.error(`Error processing image ${i+1} for OCR:`, error);
        // Continue with next image if there's an error
      }
    }
    
    // Add metadata to the PDF
    pdfDoc.setTitle(title || `Digital Document ${timestamp}`);
    pdfDoc.setAuthor(req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Partner Loop User');
    pdfDoc.setSubject('Digital Document');
    pdfDoc.setKeywords(['digital document', 'text searchable', 'partner loop']);
    pdfDoc.setCreator('Partner Loop Document Scanner');
    pdfDoc.setProducer('Partner Loop PDF Engine');
    
    // Save the PDF
    const pdfBytes = await pdfDoc.save();
    fs.writeFileSync(tempPdfPath, pdfBytes);
    
    try {
      // Upload the PDF to Cloudinary
      const result = await cloudinary.uploader.upload(tempPdfPath, {
        resource_type: 'raw',
        public_id: path.basename(pdfFilename, '.pdf'),
        folder: 'project-documents',
        format: 'pdf'
      });
      
      console.log('Professional digital document PDF uploaded to Cloudinary:', result.secure_url);
      
      // Create a document object with fields matching ProjectDocument model
      const document = {
        originalName: pdfFilename,
        filename: pdfFilename, 
        url: result.secure_url,
        size: result.bytes,
        mimeType: 'application/pdf',
        documentType: 'Digital Document',
        cloudinaryId: result.public_id,
        description: title ? 
          `Digital document created from images: ${title}` : 
          `Professional digital document created from ${files.length} images`
      };
      
      // Clean up the temporary file
      temp.cleanup();
      
      return res.status(200).json({
        success: true,
        message: 'Professional digital document created successfully',
        document: document
      });
    } catch (err) {
      console.error('Error with PDF upload:', err);
      // Clean up the temporary file in case of error
      temp.cleanup();
      return res.status(500).json({
        success: false,
        message: 'Error uploading digital document'
      });
    }
    
  } catch (error) {
    console.error('Error creating digital document:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while creating digital document'
    });
  }
};

/**
 * Test route for the PDF Controller
 */
pdfCreationController.testPdfController = (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'PDF Controller test route is working'
  });
};

/**
 * Test document scanning functionality
 * This endpoint processes an image and returns both the original and processed versions
 * for testing and visualization purposes
 */
pdfCreationController.testDocumentScanner = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file was uploaded'
      });
    }
    
    const { mode = 'document' } = req.body;
    const imagePath = req.file.path;
    
    console.log(`Testing document scanner with image: ${imagePath}`);
    
    // Process the image
    const processedImagePath = await processImageForDocument(imagePath, mode);
    
    // Upload both the original and processed images to Cloudinary
    const originalUpload = await cloudinary.uploader.upload(imagePath, {
      folder: 'document-scanner-test',
    });
    
    const processedUpload = await cloudinary.uploader.upload(processedImagePath, {
      folder: 'document-scanner-test',
    });
    
    // Clean up temporary file if one was created
    if (processedImagePath !== imagePath) {
      fs.unlinkSync(processedImagePath);
    }
    
    return res.status(200).json({
      success: true,
      message: 'Document scanner test completed',
      original: {
        url: originalUpload.secure_url,
        width: originalUpload.width,
        height: originalUpload.height
      },
      processed: {
        url: processedUpload.secure_url,
        width: processedUpload.width,
        height: processedUpload.height,
        mode: mode
      }
    });
  } catch (error) {
    console.error('Error testing document scanner:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while testing document scanner'
    });
  }
};

/**
 * Create a 100% digital exam document from an image file
 * This function completely transforms exam documents into professionally formatted
 * documents that look like they were originally created on a computer
 * 
 * The output is a completely NEW document, not a cleaned-up scan
 */
pdfCreationController.createExamDocument = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No image files were uploaded'
      });
    }

    const { title, examTitle, theme = 'modern' } = req.body;
    const files = req.files;
    
    // Create a unique name for the PDF
    const timestamp = Date.now();
    const randomStr = Math.round(Math.random() * 1e9);
    const sanitizedTitle = (title || 'Digital-Exam').replace(/[^a-z0-9]/gi, '-').toLowerCase();
    const pdfFilename = `${sanitizedTitle}-${timestamp}-${randomStr}.pdf`;
    
    console.log(`Creating digital exam document '${pdfFilename}' from uploaded images`);
    
    try {
      // Get file paths for all uploaded images
      const imagePaths = files.map(file => file.path);
      
      // Create options object
      const options = {
        title: examTitle || 'EXAMEN',
        theme: theme || 'modern',
        footerText: 'Página {page} de {pages}'
      };
      
      // Create exam document using our standalone service
      // This doesn't depend on OpenCV and will work reliably
      const pdfPath = await examDocumentCreator(imagePaths, options);
      
      if (!pdfPath || !fs.existsSync(pdfPath)) {
        throw new Error('Failed to create exam document');
      }
      
      console.log(`Exam document created successfully at: ${pdfPath}`);
      
      // Upload to cloudinary for permanent storage
      const cloudinaryUpload = await cloudinary.uploader.upload(pdfPath, {
        folder: 'documents',
        resource_type: 'raw'
      });
      
      // Create document object
      const document = {
        filename: pdfFilename,
        originalName: `${sanitizedTitle}.pdf`,
        mimeType: 'application/pdf',
        size: fs.statSync(pdfPath).size,
        url: cloudinaryUpload.secure_url,
        publicId: cloudinaryUpload.public_id,
        uploadedBy: req.user._id,
        documentType: 'exam'
      };
      
      // Clean up temporary PDF file
      fs.unlinkSync(pdfPath);
      
      return res.status(200).json({
        success: true,
        message: 'Digital exam document created successfully',
        document: document
      });
    } catch (processingError) {
      console.error('Error in exam document creation:', processingError);
      return res.status(500).json({
        success: false,
        message: 'Failed to create exam document',
        error: processingError.message
      });
    }
  } catch (error) {
    console.error('Error creating exam document:', error);
    // Clean up temporary files
    temp.cleanup();
    return res.status(500).json({
      success: false,
      message: 'Server error while creating exam document',
      error: error.message
    });
  }
};

module.exports = pdfCreationController;