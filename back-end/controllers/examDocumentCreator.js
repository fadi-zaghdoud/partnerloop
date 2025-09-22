/**
 * examDocumentCreator.js
 * 
 * IMPORTANT: This module creates 100% NEW digital exam documents from scratch.
 * Unlike regular scanners that clean up images, this completely transforms
 * exam content into professionally formatted digital documents.
 * 
 * It does NOT enhance scanned images - it REPLACES them with clean,
 * computer-generated documents that look like they were created digitally.
 * 
 * The output will be a brand new document with perfect formatting,
 * professional typography, and consistent layout - not a cleaned scan.
 */

const { PDFDocument, rgb, StandardFonts, degrees } = require('pdf-lib');

/**
 * Create a 100% digital exam document from OCR data
 * The output is a completely new document created from scratch - 
 * not a scan enhancement
 * 
 * @param {Object} ocrData - The OCR data from Tesseract
 * @param {Object} options - Formatting options
 * @returns {Promise<PDFDocument>} - The formatted PDF document
 */
async function createExamDocument(ocrData, options = {}) {
  try {
    console.log("Creating 100% digital exam document from extracted content...");
    
    const {
      documentTitle = "EXAMEN",
      pageSize = [595, 842], // Default A4
      margins = 40,
      headerText = null,
      includeHeaderBox = true,
      includeFooter = true,
      theme = 'modern', // 'modern' or 'classic'
      forceDigital = true,  // Force digital output always
      debug = false         // Add debug information
    } = options;
    
    // Ensure we have some data to work with
    if (!ocrData || !ocrData.lines || ocrData.lines.length === 0) {
      console.warn("WARNING: No OCR data provided, creating minimal document");
      ocrData = {
        lines: [
          { text: "No content detected", bbox: { x0: 10, y0: 100, x1: 400, y1: 120 } },
          { text: "Please try again with a clearer image.", bbox: { x0: 10, y0: 140, x1: 400, y1: 160 } }
        ],
        words: [
          { text: "No content detected", bbox: { x0: 10, y0: 100, x1: 400, y1: 120 } }
        ]
      };
    }
    
    if (debug) {
      console.log(`OCR Data Summary: ${ocrData.lines?.length || 0} lines, ${ocrData.words?.length || 0} words`);
      console.log("First line content:", ocrData.lines?.[0]?.text || "No content");
    }
    
    // Create a new PDF document
    const pdfDoc = await PDFDocument.create();
    
    // Add fonts
    const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const italicFont = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
    
    // Create page
    const page = pdfDoc.addPage(pageSize);
    const { width, height } = page.getSize();
    
    // Create clean white background
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: rgb(1, 1, 1) // White
    });
    
    // If in debug mode, add visible marking
    if (debug) {
      // Add a debug watermark
      page.drawText('DEBUG MODE', {
        x: width / 2 - 60,
        y: height / 2,
        size: 30,
        font: regularFont,
        color: rgb(0.9, 0.9, 0.9),
        opacity: 0.1,
        rotate: degrees(45)
      });
    }
    
    // Extract exam structure with enhanced analysis - use try/catch to handle errors
    let examStructure;
    try {
      examStructure = extractExamStructure(ocrData);
      if (debug) {
        console.log("Exam structure extracted:", 
          { 
            questions: examStructure.questions?.length || 0,
            school: examStructure.school,
            module: examStructure.module
          }
        );
      }
    } catch (error) {
      console.error("Error extracting exam structure:", error);
      // Create minimal structure if extraction fails
      examStructure = {
        school: "School",
        module: "Module",
        instructor: "Instructor",
        classes: "Class",
        date: new Date().toLocaleDateString(),
        metadata: [],
        questions: [{
          number: "1",
          text: "Sample question (OCR extraction failed)",
          options: [
            { label: "a", text: "Option 1" },
            { label: "b", text: "Option 2" }
          ]
        }]
      };
    }
    
    // Add a subtle digital background pattern that clearly shows this is a digital document
    // This is something that would be impossible to achieve with a scan
    const patternSpacing = 40;
    try {
      for (let x = patternSpacing; x < width - patternSpacing; x += patternSpacing) {
        for (let y = patternSpacing; y < height - patternSpacing; y += patternSpacing) {
          page.drawCircle({
            x,
            y,
            size: 0.5,
            color: rgb(0.8, 0.8, 0.9),
            opacity: 0.2
          });
        }
      }
    } catch (patternError) {
      console.error("Error creating background pattern:", patternError);
      // Continue without the pattern if it fails
    }
    
    // Current Y position from top
    let currentY = height - margins;
    
    // Draw professional header based on theme
    if (includeHeaderBox) {
      if (theme === 'modern') {
        // Modern theme with gradient-like header
        const headerHeight = 70;
        
        // Header background
        page.drawRectangle({
          x: 0,
          y: height - headerHeight,
          width: width,
          height: headerHeight,
          color: rgb(0.2, 0.4, 0.6) // Professional blue color
        });
        
        // Add logo or school name on left
        if (examStructure.school) {
          page.drawText(examStructure.school, {
            x: margins,
            y: height - 35,
            size: 16,
            font: boldFont,
            color: rgb(1, 1, 1) // White text on blue background
          });
        } else {
          // Draw an abstract logo shape
          page.drawCircle({
            x: margins + 25,
            y: height - 35,
            size: 20,
            color: rgb(1, 1, 1) // White circle
          });
        }
        
        // Add exam title in center
        page.drawText(documentTitle || "EXAMEN", {
          x: width / 2 - 50, // Approximate centering
          y: height - 35,
          size: 22,
          font: boldFont,
          color: rgb(1, 1, 1) // White
        });
        
        currentY = height - headerHeight - 20;
      } else {
        // Classic theme with bordered header
        // Draw header box
        page.drawRectangle({
          x: margins,
          y: currentY - 60,
          width: width - (margins * 2),
          height: 60,
          borderColor: rgb(0, 0, 0),
          borderWidth: 1,
          color: rgb(1, 1, 1) // White
        });
        
        // Add school logo area on left
        page.drawRectangle({
          x: margins,
          y: currentY - 60,
          width: 120,
          height: 60,
          borderColor: rgb(0, 0, 0),
          borderWidth: 1,
          color: rgb(1, 1, 1) // White
        });
        
        // Add main title
        page.drawText(documentTitle || "EXAMEN", {
          x: margins + 150,
          y: currentY - 35,
          size: 18,
          font: boldFont,
          color: rgb(0, 0, 0)
        });
        
        currentY -= 80;
      }
    }
    
    // Create the exam info section (metadata)
    const infoSectionHeight = 120; // Height for info section
    
    // Info section background
    page.drawRectangle({
      x: margins,
      y: currentY - infoSectionHeight,
      width: width - (margins * 2),
      height: infoSectionHeight,
      borderColor: rgb(0.8, 0.8, 0.8),
      borderWidth: 1,
      color: rgb(0.98, 0.98, 0.98) // Very light gray
    });
    
    // Left column - Module info
    const leftColX = margins + 10;
    
    // Module information
    page.drawText("Module:", {
      x: leftColX,
      y: currentY - 25,
      size: 11,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    if (examStructure.module) {
      page.drawText(examStructure.module, {
        x: leftColX + 80,
        y: currentY - 25,
        size: 10,
        font: regularFont,
        color: rgb(0, 0, 0)
      });
    }
    
    // Instructor information
    page.drawText("Enseignant(s):", {
      x: leftColX,
      y: currentY - 45,
      size: 11,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    if (examStructure.instructor) {
      page.drawText(examStructure.instructor, {
        x: leftColX + 80,
        y: currentY - 45,
        size: 10,
        font: regularFont,
        color: rgb(0, 0, 0)
      });
    }
    
    // Class information
    page.drawText("Classe(s):", {
      x: leftColX,
      y: currentY - 65,
      size: 11,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    if (examStructure.classes) {
      page.drawText(examStructure.classes, {
        x: leftColX + 80,
        y: currentY - 65,
        size: 10,
        font: regularFont,
        color: rgb(0, 0, 0)
      });
    }
    
    // Right column - Exam details
    const rightColX = width / 2 + 20;
    
    // Semester information with checkbox
    page.drawText("Semestre:", {
      x: rightColX,
      y: currentY - 25,
      size: 11,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    // Draw checkbox options
    page.drawRectangle({
      x: rightColX + 80,
      y: currentY - 27,
      width: 12,
      height: 12,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1,
    });
    
    page.drawText("1", {
      x: rightColX + 95,
      y: currentY - 25,
      size: 10,
      font: regularFont,
      color: rgb(0, 0, 0)
    });
    
    page.drawRectangle({
      x: rightColX + 110,
      y: currentY - 27,
      width: 12,
      height: 12,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1,
    });
    
    page.drawText("2", {
      x: rightColX + 125,
      y: currentY - 25,
      size: 10,
      font: regularFont,
      color: rgb(0, 0, 0)
    });
    
    // Session information
    page.drawText("Session:", {
      x: rightColX,
      y: currentY - 45,
      size: 11,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    page.drawRectangle({
      x: rightColX + 80,
      y: currentY - 47,
      width: 12,
      height: 12,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1,
    });
    
    page.drawText("Principale", {
      x: rightColX + 95,
      y: currentY - 45,
      size: 10,
      font: regularFont,
      color: rgb(0, 0, 0)
    });
    
    page.drawRectangle({
      x: rightColX + 160,
      y: currentY - 47,
      width: 12,
      height: 12,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1,
    });
    
    page.drawText("Rattrapage", {
      x: rightColX + 175,
      y: currentY - 45,
      size: 10,
      font: regularFont,
      color: rgb(0, 0, 0)
    });
    
    // Date and time
    page.drawText("Date:", {
      x: rightColX,
      y: currentY - 65,
      size: 11,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    if (examStructure.date) {
      page.drawText(examStructure.date, {
        x: rightColX + 80,
        y: currentY - 65,
        size: 10,
        font: regularFont,
        color: rgb(0, 0, 0)
      });
    } else {
      // Use current date if none found
      const today = new Date().toLocaleDateString();
      page.drawText(today, {
        x: rightColX + 80,
        y: currentY - 65,
        size: 10,
        font: regularFont,
        color: rgb(0, 0, 0)
      });
    }
    
    // Pages information
    page.drawText("Nombre de pages:", {
      x: rightColX,
      y: currentY - 85,
      size: 11,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    // Automatically calculate number of pages based on content
    const estimatedPages = Math.max(1, Math.ceil(examStructure.questions.length / 5));
    
    page.drawText(estimatedPages.toString(), {
      x: rightColX + 120,
      y: currentY - 85,
      size: 10,
      font: regularFont,
      color: rgb(0, 0, 0)
    });
    
    // Add any additional found metadata
    if (examStructure.metadata && examStructure.metadata.length > 0) {
      let metaY = currentY - 85;
      for (const meta of examStructure.metadata) {
        if (!['module', 'date', 'enseignant', 'classe'].includes(meta.label.toLowerCase())) {
          metaY -= 20;
          if (metaY > currentY - infoSectionHeight + 20) { // Ensure we're still within the box
            page.drawText(`${meta.label}:`, {
              x: leftColX,
              y: metaY,
              size: 11,
              font: boldFont,
              color: rgb(0, 0, 0)
            });
            
            page.drawText(meta.value, {
              x: leftColX + 80,
              y: metaY,
              size: 10,
              font: regularFont, 
              color: rgb(0, 0, 0)
            });
          }
        }
      }
    }
    
    // Update current Y position after info section
    currentY -= infoSectionHeight + 20;
    
    // Draw questions with clean, professional formatting
    let questionNumber = 0;
    
    for (const question of examStructure.questions) {
      questionNumber++;
      
      // Format the question number consistently
      const formattedNumber = `Exercice ${questionNumber}:`;
      
      // Draw question title with a subtle background
      const questionTitleHeight = 25;
      
      // Question title background
      page.drawRectangle({
        x: margins,
        y: currentY - questionTitleHeight,
        width: width - (margins * 2),
        height: questionTitleHeight,
        color: rgb(0.95, 0.95, 0.98) // Very light blue-gray
      });
      
      // Question number
      page.drawText(formattedNumber, {
        x: margins + 10,
        y: currentY - 17,
        size: 12,
        font: boldFont,
        color: rgb(0, 0, 0)
      });
      
      // Add point value if available
      if (question.points) {
        page.drawText(`(${question.points})`, {
          x: margins + 120,
          y: currentY - 17,
          size: 11,
          font: regularFont,
          color: rgb(0.3, 0.3, 0.3) // Dark gray
        });
      }
      
      currentY -= questionTitleHeight + 15;
      
      // Draw question text
      const questionText = question.text || `Question ${questionNumber}`;
      
      // Split long question text into multiple lines if needed
      const words = questionText.split(' ');
      let line = '';
      let lineY = currentY;
      
      for (const word of words) {
        const testLine = line + word + ' ';
        const textWidth = regularFont.widthOfTextAtSize(testLine, 11);
        
        if (textWidth > width - (margins * 2) - 40 && line) {
          // Draw current line
          page.drawText(line, {
            x: margins + 20,
            y: lineY,
            size: 11,
            font: regularFont,
            color: rgb(0, 0, 0)
          });
          
          line = word + ' ';
          lineY -= 16; // Line spacing
        } else {
          line = testLine;
        }
      }
      
      // Draw final line of question text
      if (line) {
        page.drawText(line, {
          x: margins + 20,
          y: lineY,
          size: 11,
          font: regularFont,
          color: rgb(0, 0, 0)
        });
        
        currentY = lineY - 20;
      }
      
      // Draw options with professional formatting for multiple choice
      if (question.options && question.options.length > 0) {
        for (const option of question.options) {
          // Draw perfect digital checkboxes or circles for answer options
          // This is something that would be impossible to achieve with a scan
          if (theme === 'modern') {
            // Modern checkbox with subtle gradient effect
            const gradientFill = {
              start: { x: margins + 25, y: currentY },
              end: { x: margins + 35, y: currentY + 10 },
              stops: [
                { offset: 0, color: rgb(1, 1, 1) },
                { offset: 1, color: rgb(0.95, 0.95, 0.97) }
              ],
            };
            
            // Draw a perfect circle with subtle gradient
            page.drawCircle({
              x: margins + 30,
              y: currentY + 5,
              size: 5,
              borderColor: rgb(0.6, 0.6, 0.8),
              borderWidth: 1,
              color: rgb(1, 1, 1) // White inside
            });
          } else {
            // Classic checkbox
            page.drawCircle({
              x: margins + 30,
              y: currentY + 5,
              size: 5,
              borderColor: rgb(0, 0, 0),
              borderWidth: 1,
              color: rgb(1, 1, 1) // White inside
            });
          }
          
          // Format the option text
          const optionText = `${option.label} ${option.text}`;
          
          // Split option text into multiple lines if needed
          const optWords = optionText.split(' ');
          let optLine = '';
          let optLineY = currentY;
          
          for (const word of optWords) {
            const testLine = optLine + word + ' ';
            const textWidth = regularFont.widthOfTextAtSize(testLine, 10);
            
            if (textWidth > width - (margins * 2) - 60 && optLine) {
              // Draw current line
              page.drawText(optLine, {
                x: margins + 40,
                y: optLineY,
                size: 10,
                font: regularFont,
                color: rgb(0, 0, 0)
              });
              
              optLine = word + ' ';
              optLineY -= 14; // Line spacing for options
            } else {
              optLine = testLine;
            }
          }
          
          // Draw final line of option text
          if (optLine) {
            page.drawText(optLine, {
              x: margins + 40,
              y: optLineY,
              size: 10,
              font: regularFont,
              color: rgb(0, 0, 0)
            });
            
            currentY = optLineY - 18;
          }
        }
      }
      
      // Add spacing between questions
      currentY -= 25;
      
      // Check if we need a new page
      if (currentY < margins + 100) {
        // Add new page
        const newPage = pdfDoc.addPage(pageSize);
        
        // Reset background
        newPage.drawRectangle({
          x: 0,
          y: 0,
          width,
          height,
          color: rgb(1, 1, 1) // White
        });
        
        // Reset Y position
        currentY = height - margins - 20;
        
        // Add a small header on continuation pages
        if (theme === 'modern') {
          newPage.drawRectangle({
            x: 0,
            y: height - 30,
            width: width,
            height: 30,
            color: rgb(0.2, 0.4, 0.6) // Blue header
          });
          
          newPage.drawText(documentTitle || "EXAMEN", {
            x: width / 2 - 50,
            y: height - 20,
            size: 14,
            font: boldFont,
            color: rgb(1, 1, 1) // White
          });
          
          currentY = height - 50;
        }
      }
    }
    
    // Add footer with page numbers if requested
    if (includeFooter) {
      // Add page number at bottom of each page
      const pageCount = pdfDoc.getPageCount();
      
      for (let i = 0; i < pageCount; i++) {
        const currentPage = pdfDoc.getPage(i);
        const pageWidth = currentPage.getSize().width;
        
        // Add page number
        currentPage.drawText(`Page ${i + 1}/${pageCount}`, {
          x: pageWidth / 2 - 25,
          y: 30,
          size: 10,
          font: regularFont,
          color: rgb(0.4, 0.4, 0.4) // Gray text
        });
        
        // Add digital document indicator to each page
        currentPage.drawText('Digital document created by PartnerLoop', {
          x: pageWidth / 2 - 80,
          y: 15,
          size: 8,
          font: regularFont,
          color: rgb(0.5, 0.5, 0.5) // Light gray
        });
      }
    }
    
    // Return the completed PDF document
    console.log('100% digital exam document created successfully');
    return pdfDoc;
  } catch (error) {
    console.error('Error creating exam document:', error);
    throw error;
  }
}

/**
 * Extract exam structure from OCR data with enhanced pattern recognition
 * 
 * @param {Object} ocrData - The OCR data from Tesseract
 * @returns {Object} - Structured exam data
 */
function extractExamStructure(ocrData) {
  const lines = ocrData.lines || [];
  const words = ocrData.words || [];
  
  // Initialize exam structure
  const examStructure = {
    school: null,
    module: null,
    instructor: null,
    classes: null,
    date: null,
    duration: null,
    metadata: [],
    questions: []
  };
  
  // Extract school name or identifier (usually at top)
  if (lines.length > 0) {
    const topLine = lines[0].text.trim();
    if (!/examen|test|exam|module|date|cours/i.test(topLine)) {
      examStructure.school = topLine;
    }
  }
  
  // First pass: find and extract header information
  const headerLines = lines.slice(0, Math.min(15, lines.length));
  
  // Check for "EXAMEN" or similar heading text
  const examHeaderIndex = headerLines.findIndex(line => 
    /examen|test|exam|evaluation|évaluation|contrôle|controle/i.test(line.text.trim())
  );
  
  // Search for metadata in header section
  for (let i = 0; i < headerLines.length; i++) {
    const text = headerLines[i].text.trim();
    
    // Look for module info
    if (/module|matière|matiere|cours/i.test(text)) {
      const moduleMatch = text.match(/(?:module|matière|matiere|cours)\s*:?\s*(.+)/i) ||
                         text.match(/(?:module|matière|matiere|cours)(?:\s+|$)(.*)/i);
      
      if (moduleMatch && moduleMatch[1]) {
        examStructure.module = moduleMatch[1].trim();
      } else if (i + 1 < headerLines.length) {
        // Check next line for module name
        examStructure.module = headerLines[i + 1].text.trim();
      }
    }
    
    // Look for instructor info
    if (/enseignant|professeur|prof|teacher/i.test(text)) {
      const instructorMatch = text.match(/(?:enseignant|professeur|prof|teacher)\(?s?\)?\s*:?\s*(.+)/i) ||
                             text.match(/(?:enseignant|professeur|prof|teacher)(?:\s+|$)(.*)/i);
      
      if (instructorMatch && instructorMatch[1]) {
        examStructure.instructor = instructorMatch[1].trim();
      } else if (i + 1 < headerLines.length) {
        // Check next line
        examStructure.instructor = headerLines[i + 1].text.trim();
      }
    }
    
    // Look for class info
    if (/classe|class|group|groupe/i.test(text)) {
      const classMatch = text.match(/(?:classe|class|group|groupe)\(?s?\)?\s*:?\s*(.+)/i) ||
                        text.match(/(?:classe|class|group|groupe)(?:\s+|$)(.*)/i);
      
      if (classMatch && classMatch[1]) {
        examStructure.classes = classMatch[1].trim();
      }
    }
    
    // Look for date
    if (/date/i.test(text)) {
      const dateMatch = text.match(/date\s*:?\s*(.+)/i);
      if (dateMatch && dateMatch[1]) {
        examStructure.date = dateMatch[1].trim();
      }
    }
    
    // Look for duration
    if (/durée|duree|duration|temps/i.test(text)) {
      const durationMatch = text.match(/(?:durée|duree|duration|temps)\s*:?\s*(.+)/i);
      if (durationMatch && durationMatch[1]) {
        examStructure.duration = durationMatch[1].trim();
      }
    }
    
    // Look for other metadata in "key: value" format
    const metaMatch = text.match(/^([^:]+)\s*:\s*(.+)$/);
    if (metaMatch && metaMatch[1] && metaMatch[2]) {
      const label = metaMatch[1].trim();
      const value = metaMatch[2].trim();
      
      // Skip already processed metadata
      if (!/module|enseignant|classe|date|durée|duree/i.test(label)) {
        examStructure.metadata.push({ label, value });
      }
    }
    
    // Look for "Semestre" information
    if (/semestre/i.test(text)) {
      const semestreMatch = text.match(/semestre\s*:?\s*(.+)/i);
      if (semestreMatch && semestreMatch[1]) {
        examStructure.metadata.push({
          label: 'Semestre',
          value: semestreMatch[1].trim()
        });
      }
    }
  }
  
  // Second pass: find questions and structure them properly
  let currentQuestion = null;
  let exerciseSection = null;
  
  // Regular expressions for different question patterns
  const exerciseHeaderRegex = /exercice|exercise|partie|part/i;
  const questionNumberRegex = /^(?:question|q)?\.?\s*(\d+)[\.:\)]?\s*(.+)/i;
  const exerciseNumberRegex = /^(?:exercice|exercise|partie|part)\s*(?:n[o°]?)?\s*\.?\s*(\d+|[a-z])[\.:\)]?\s*(.+)?/i;
  const bulletPointRegex = /^([a-z\u2022\-\*])[\.\)\s]\s*(.+)$/i;
  
  // Process lines after the header section to find questions
  for (let i = examHeaderIndex > 0 ? examHeaderIndex + 1 : Math.min(10, lines.length); i < lines.length; i++) {
    const line = lines[i];
    const text = line.text.trim();
    
    // Skip empty lines
    if (!text) continue;
    
    // Check for exercise/section headers
    const exerciseMatch = text.match(exerciseNumberRegex);
    if (exerciseMatch) {
      // If we have a current question, save it
      if (currentQuestion) {
        if (!currentQuestion.isExercise) { // Don't add exercise headers as questions
          examStructure.questions.push(currentQuestion);
        }
      }
      
      // Create a new exercise section
      exerciseSection = {
        number: exerciseMatch[1],
        title: exerciseMatch[2] ? exerciseMatch[2] : '',
      };
      
      // Also create a question for this exercise heading if it has content
      if (exerciseMatch[2] && exerciseMatch[2].trim() !== '') {
        currentQuestion = {
          number: exerciseMatch[1],
          text: exerciseMatch[2],
          options: [],
          isExercise: true,
          points: extractPoints(text)
        };
      } else {
        currentQuestion = null;
      }
      
      continue;
    }
    
    // Check for question pattern
    const questionMatch = text.match(questionNumberRegex);
    if (questionMatch) {
      // Save previous question if it exists
      if (currentQuestion) {
        examStructure.questions.push(currentQuestion);
      }
      
      // Start new question
      currentQuestion = {
        number: questionMatch[1],
        text: questionMatch[2],
        options: [],
        points: extractPoints(text)
      };
      
      continue;
    }
    
    // Check if this line looks like the start of a question section
    if (exerciseHeaderRegex.test(text) && text.length < 40) {
      // This might be an exercise header without a clear number
      exerciseSection = {
        title: text,
      };
      currentQuestion = null;
      continue;
    }
    
    // Check for option pattern (a) Option text)
    const optionMatch = text.match(bulletPointRegex);
    if (currentQuestion && optionMatch) {
      currentQuestion.options.push({
        label: optionMatch[1],
        text: optionMatch[2]
      });
      continue;
    }
    
    // If we have a question but this line doesn't match any pattern,
    // it might be a continuation of the question text or a new option
    if (currentQuestion) {
      // Check if this line is indented (might be an option)
      const isIndented = line.bbox && line.bbox.x0 > 50;
      
      // Check if it's a continuation of the question text
      if (!isIndented || currentQuestion.options.length === 0) {
        // Looks like continuation of the question text
        if (text.length > 3) { // Avoid single characters or very short text
          currentQuestion.text += ' ' + text;
        }
      } else {
        // Might be a new option without clear labeling
        if (text.startsWith('-') || text.startsWith('•')) {
          currentQuestion.options.push({
            label: text.charAt(0),
            text: text.substring(1).trim()
          });
        } else if (text.length > 10) { // Only add substantial text as an option
          // Add as unlabeled option
          currentQuestion.options.push({
            label: '•',
            text: text
          });
        }
      }
      continue;
    }
    
    // If we don't have a current question but this line seems substantial,
    // it might be the start of an unlabeled question
    if (!currentQuestion && text.length > 20 && !exerciseHeaderRegex.test(text)) {
      // Create an unlabeled question
      currentQuestion = {
        text: text,
        options: []
      };
    }
  }
  
  // Add the final question if it exists
  if (currentQuestion && !currentQuestion.isExercise) {
    examStructure.questions.push(currentQuestion);
  }
  
  // If we didn't find any questions, try a simpler approach
  if (examStructure.questions.length === 0) {
    let inQuestion = false;
    currentQuestion = null;
    
    // Look for any text that might be questions based on simple patterns
    for (const line of lines) {
      const text = line.text.trim();
      if (!text) continue;
      
      // Look for numbered lines that might be questions
      if (/^\d+[\.\)]/.test(text)) {
        if (currentQuestion) {
          examStructure.questions.push(currentQuestion);
        }
        
        currentQuestion = {
          number: text.match(/^(\d+)/)[1],
          text: text.replace(/^\d+[\.\)]/, '').trim(),
          options: []
        };
      } 
      // Look for bullet points/letters that might be options
      else if (currentQuestion && /^[a-z\u2022\-\*][\.\)]/.test(text)) {
        currentQuestion.options.push({
          label: text.charAt(0),
          text: text.replace(/^[a-z\u2022\-\*][\.\)]/, '').trim()
        });
      }
      // Otherwise, append to current question text if we have one
      else if (currentQuestion) {
        currentQuestion.text += ' ' + text;
      }
    }
    
    // Add the final question if it exists
    if (currentQuestion) {
      examStructure.questions.push(currentQuestion);
    }
  }
  
  // If we still don't have any questions, create at least one from the content
  if (examStructure.questions.length === 0 && lines.length > 10) {
    // Create a generic question from the content
    examStructure.questions.push({
      number: "1",
      text: "Question",
      options: []
    });
    
    // Add some lines as options
    const startIndex = Math.min(10, lines.length);
    for (let i = startIndex; i < Math.min(startIndex + 4, lines.length); i++) {
      const text = lines[i].text.trim();
      if (text.length > 5) {
        examStructure.questions[0].options.push({
          label: String.fromCharCode(97 + i - startIndex) + ')',
          text: text
        });
      }
    }
  }
  
  return examStructure;
}

/**
 * Extract point values from question text
 * @param {string} text - The question text
 * @returns {string|null} - Point value if found, null otherwise
 */
function extractPoints(text) {
  // Common patterns: (5 pts), (10 points), [5p], etc.
  const pointsMatch = text.match(/[\(\[]\s*(\d+(?:\.\d+)?)\s*(?:pts?|points?|marks?|p)\s*[\)\]]/i);
  if (pointsMatch) {
    return pointsMatch[1] + ' pts';
  }
  return null;
}

module.exports = {
  createExamDocument,
  extractExamStructure
};
