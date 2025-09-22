/**
 * documentFormatter.js
 * 
 * This module specializes in creating professional formatted documents from OCR content,
 * making them look like they were created directly on a computer rather than scanned.
 */

const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const fs = require('fs');
const path = require('path');

/**
 * Create a professionally formatted document from OCR data
 * 
 * @param {Object} ocrData - The OCR data from Tesseract
 * @param {Object} options - Formatting options
 * @returns {Promise<PDFDocument>} - The formatted PDF document
 */
async function createFormattedDocument(ocrData, options = {}) {
  try {
    const {
      documentStyle = 'standard',
      pageSize = [595, 842], // Default A4
      margins = 50,
      headerText = null,
      footerText = null,
      includePageNumbers = true
    } = options;
    
    // Create a new PDF document
    const pdfDoc = await PDFDocument.create();
    
    // Add fonts based on document style
    const regularFont = await pdfDoc.embedFont(
      documentStyle === 'formal' ? StandardFonts.TimesRoman : StandardFonts.Helvetica
    );
    
    const boldFont = await pdfDoc.embedFont(
      documentStyle === 'formal' ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold
    );
    
    const italicFont = await pdfDoc.embedFont(
      documentStyle === 'formal' ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique
    );
    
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
    
    // Analyze document structure from OCR data
    const documentStructure = analyzeDocumentStructure(ocrData);
    
    // Draw header if specified
    if (headerText) {
      page.drawText(headerText, {
        x: margins,
        y: height - margins / 2,
        size: 10,
        font: regularFont,
        color: rgb(0.4, 0.4, 0.4) // Gray
      });
    }
    
    // Draw document type-specific elements based on detected structure
    if (documentStructure.type === 'exam') {
      await renderExamDocument(page, documentStructure, {
        regularFont,
        boldFont,
        italicFont,
        margins,
        width,
        height
      });
    } else if (documentStructure.type === 'form') {
      await renderFormDocument(page, documentStructure, {
        regularFont,
        boldFont,
        italicFont,
        margins,
        width,
        height
      });
    } else {
      // Default rendering for general documents
      await renderGeneralDocument(page, documentStructure, {
        regularFont,
        boldFont,
        italicFont,
        margins,
        width,
        height
      });
    }
    
    // Draw footer if specified
    if (footerText) {
      page.drawText(footerText, {
        x: margins,
        y: margins / 2,
        size: 10,
        font: regularFont,
        color: rgb(0.4, 0.4, 0.4) // Gray
      });
    }
    
    // Add page numbers if requested
    if (includePageNumbers) {
      page.drawText(`1`, {
        x: width - margins - 10,
        y: margins / 2,
        size: 10,
        font: regularFont,
        color: rgb(0.4, 0.4, 0.4) // Gray
      });
    }
    
    return pdfDoc;
  } catch (error) {
    console.error('Error creating formatted document:', error);
    throw error;
  }
}

/**
 * Analyze OCR data to determine document structure and type
 * 
 * @param {Object} ocrData - The OCR data from Tesseract
 * @returns {Object} - Document structure information
 */
function analyzeDocumentStructure(ocrData = {}) {
  // Ensure ocrData is an object and has necessary properties
  if (!ocrData) ocrData = {};
  
  const lines = ocrData.lines || [];
  const words = ocrData.words || [];
  
  // Initialize structure object
  const structure = {
    type: 'general', // Default document type
    title: null,
    sections: [],
    elements: []
  };
  
  // Check if this looks like an exam document
  const isExam = detectExamFormat(lines);
  if (isExam) {
    structure.type = 'exam';
    structure.sections = extractExamSections(lines);
    return structure;
  }
  
  // Check if this looks like a form document
  const isForm = detectFormFormat(lines);
  if (isForm) {
    structure.type = 'form';
    structure.sections = extractFormSections(lines);
    return structure;
  }
  
  // Default to general document handling
  structure.sections = extractGeneralSections(lines);
  structure.title = extractDocumentTitle(lines);
  
  return structure;
}

/**
 * Detect if document appears to be an exam format
 * 
 * @param {Array} lines - OCR text lines
 * @returns {Boolean} - True if exam format detected
 */
function detectExamFormat(lines) {
  // Look for common exam indicators
  const examIndicators = ['exam', 'exercise', 'question', 'test', 'qcm', 'points'];
  
  // Check first few lines for exam header patterns
  const headerText = lines.slice(0, 5).map(l => l.text.toLowerCase()).join(' ');
  
  // Check for numeric patterns like "Question 1:" or "1." or "Exercise 2"
  const hasQuestionPattern = lines.some(line => {
    return /^(question|exercise|q)[\s\.]*\d+[\.\:]/.test(line.text.toLowerCase()) ||
           /^\d+[\.\)][\s\.]/.test(line.text);
  });
  
  const hasExamKeywords = examIndicators.some(indicator => headerText.includes(indicator));
  
  return hasQuestionPattern || hasExamKeywords;
}

/**
 * Detect if document appears to be a form format
 * 
 * @param {Array} lines - OCR text lines
 * @returns {Boolean} - True if form format detected
 */
function detectFormFormat(lines) {
  // Look for common form indicators
  const formIndicators = ['form', 'application', 'registration', 'personal information'];
  
  // Check for form field patterns (labels followed by lines or boxes)
  const hasFormFields = lines.some(line => {
    return /^[A-Za-z\s\-]+[\:\.]$/.test(line.text.trim());
  });
  
  // Check for form header keywords
  const headerText = lines.slice(0, 5).map(l => l.text.toLowerCase()).join(' ');
  const hasFormKeywords = formIndicators.some(indicator => headerText.includes(indicator));
  
  return hasFormFields || hasFormKeywords;
}

/**
 * Extract exam sections from OCR lines
 * 
 * @param {Array} lines - OCR text lines
 * @returns {Array} - Structured exam sections
 */
function extractExamSections(lines) {
  const sections = [];
  let currentSection = null;
  let currentQuestion = null;
  
  for (const line of lines) {
    const text = line.text.trim();
    
    // Check for section headers
    if (/^(part|section)\s+[a-z0-9]+[\:\.]?/i.test(text)) {
      if (currentSection) {
        sections.push(currentSection);
      }
      
      currentSection = {
        type: 'section',
        title: text,
        questions: []
      };
      
      currentQuestion = null;
      continue;
    }
    
    // Check for question headers
    const questionMatch = text.match(/^(\d+)[\.\)]\s*(.+)$/);
    if (questionMatch) {
      if (!currentSection) {
        currentSection = {
          type: 'section',
          title: 'Questions',
          questions: []
        };
      }
      
      currentQuestion = {
        number: questionMatch[1],
        text: questionMatch[2],
        options: [],
        bbox: line.bbox
      };
      
      currentSection.questions.push(currentQuestion);
      continue;
    }
    
    // Check for answer options (a, b, c or •)
    const optionMatch = text.match(/^[a-z\u2022\-\*]\)\s*(.+)$/i);
    if (currentQuestion && optionMatch) {
      currentQuestion.options.push({
        text: optionMatch[1],
        bbox: line.bbox
      });
      continue;
    }
    
    // If we have a current question, add this as additional question text
    if (currentQuestion && text.length > 0) {
      // Check if this might be an answer option without a letter marker
      if (text.startsWith('-') || text.startsWith('•')) {
        currentQuestion.options.push({
          text: text.substring(1).trim(),
          bbox: line.bbox
        });
      } else if (currentQuestion.text) {
        // Append to existing question text
        currentQuestion.text += ' ' + text;
      }
    }
  }
  
  // Add the final section if there is one
  if (currentSection) {
    sections.push(currentSection);
  }
  
  return sections;
}

/**
 * Extract form sections from OCR lines
 * 
 * @param {Array} lines - OCR text lines
 * @returns {Array} - Structured form sections
 */
function extractFormSections(lines) {
  const sections = [];
  let currentSection = null;
  let currentField = null;
  
  for (const line of lines) {
    const text = line.text.trim();
    
    // Check for section headers
    if (/^[A-Z][A-Z\s]+\:?$/.test(text) || 
        /^(SECTION|PART)\s+[A-Z0-9]+[\:\.]?/.test(text)) {
      if (currentSection) {
        sections.push(currentSection);
      }
      
      currentSection = {
        type: 'section',
        title: text,
        fields: []
      };
      
      currentField = null;
      continue;
    }
    
    // Check for field labels
    const fieldMatch = text.match(/^(.+?)[\:\.]$/);
    if (fieldMatch) {
      if (!currentSection) {
        currentSection = {
          type: 'section',
          title: 'Information',
          fields: []
        };
      }
      
      currentField = {
        label: fieldMatch[1],
        value: '',
        bbox: line.bbox
      };
      
      currentSection.fields.push(currentField);
      continue;
    }
    
    // If we have a current field, add this as field value
    if (currentField && text.length > 0 && !currentField.value) {
      currentField.value = text;
    }
  }
  
  // Add the final section if there is one
  if (currentSection) {
    sections.push(currentSection);
  }
  
  return sections;
}

/**
 * Extract general document sections from OCR lines
 * 
 * @param {Array} lines - OCR text lines
 * @returns {Array} - Structured document sections
 */
function extractGeneralSections(lines) {
  const sections = [];
  let currentSection = null;
  let currentParagraph = '';
  
  for (const line of lines) {
    const text = line.text.trim();
    
    // Skip empty lines
    if (!text) continue;
    
    // Check for section headers
    if (/^[A-Z0-9][A-Z0-9\s]{2,}$/.test(text) || // All caps
        /^[0-9]+[\.\)]\s+[A-Z]/.test(text) ||    // Numbered section
        text.length < 50 && line.bbox.y0 < lines[0].bbox.y0 + 100) { // Short text near top
      
      // Save the previous section if it exists
      if (currentSection && currentParagraph) {
        currentSection.paragraphs.push(currentParagraph.trim());
        currentParagraph = '';
        sections.push(currentSection);
      }
      
      currentSection = {
        type: 'section',
        title: text,
        paragraphs: []
      };
      continue;
    }
    
    // If there's no current section, create a default one
    if (!currentSection) {
      currentSection = {
        type: 'section',
        title: '',
        paragraphs: []
      };
    }
    
    // Check if this is a new paragraph (based on indentation or line break)
    if (currentParagraph && 
       (line.bbox.x0 - lines[lines.indexOf(line) - 1].bbox.x0 > 20 || 
        line.bbox.y0 - lines[lines.indexOf(line) - 1].bbox.y1 > 15)) {
      
      currentSection.paragraphs.push(currentParagraph.trim());
      currentParagraph = text;
    } else {
      // Continue the current paragraph
      if (currentParagraph) {
        currentParagraph += ' ' + text;
      } else {
        currentParagraph = text;
      }
    }
  }
  
  // Add the final section and paragraph if they exist
  if (currentSection) {
    if (currentParagraph) {
      currentSection.paragraphs.push(currentParagraph.trim());
    }
    sections.push(currentSection);
  }
  
  return sections;
}

/**
 * Extract the document title from OCR lines
 * 
 * @param {Array} lines - OCR text lines
 * @returns {String} - The document title
 */
function extractDocumentTitle(lines) {
  // Simple heuristic: first line is often the title
  if (lines.length > 0) {
    return lines[0].text.trim();
  }
  return null;
}

/**
 * Render an exam document
 * 
 * @param {PDFPage} page - PDF page
 * @param {Object} structure - Document structure
 * @param {Object} options - Rendering options
 */
async function renderExamDocument(page, structure, options) {
  const { regularFont, boldFont, italicFont, margins, width, height } = options;
  
  // Current Y position from top of page
  let currentY = height - margins;
  
  // Draw exam header in a box
  page.drawRectangle({
    x: margins,
    y: currentY - 40,
    width: width - (margins * 2),
    height: 40,
    borderColor: rgb(0, 0, 0),
    borderWidth: 1,
    color: rgb(0.95, 0.95, 0.95) // Light gray background
  });
  
  // Add "EXAM" or similar text from title if available
  const examTitle = structure.title || "EXAM";
  page.drawText(examTitle, {
    x: margins + 10,
    y: currentY - 25,
    size: 16,
    font: boldFont,
    color: rgb(0, 0, 0)
  });
  
  // Move down after header
  currentY -= 60;
  
  // Draw each section
  for (const section of structure.sections) {
    // Draw section title
    if (section.title) {
      page.drawText(section.title, {
        x: margins,
        y: currentY,
        size: 14,
        font: boldFont,
        color: rgb(0, 0, 0)
      });
      
      currentY -= 25;
    }
    
    // Draw questions
    for (const question of section.questions) {
      // Draw question number and text
      page.drawText(`${question.number}. ${question.text}`, {
        x: margins,
        y: currentY,
        size: 12,
        font: regularFont,
        color: rgb(0, 0, 0)
      });
      
      currentY -= 20;
      
      // Draw options
      for (const option of question.options) {
        page.drawText(`   • ${option.text}`, {
          x: margins,
          y: currentY,
          size: 12,
          font: regularFont,
          color: rgb(0, 0, 0)
        });
        
        currentY -= 15;
      }
      
      // Add extra space after question
      currentY -= 10;
      
      // If near bottom, start a new page
      if (currentY < margins + 50) {
        const newPage = page.document.addPage([width, height]);
        
        // Create clean white background
        newPage.drawRectangle({
          x: 0,
          y: 0,
          width,
          height,
          color: rgb(1, 1, 1) // White
        });
        
        currentY = height - margins;
      }
    }
    
    // Add space between sections
    currentY -= 20;
  }
}

/**
 * Render a form document
 * 
 * @param {PDFPage} page - PDF page
 * @param {Object} structure - Document structure
 * @param {Object} options - Rendering options
 */
async function renderFormDocument(page, structure, options) {
  const { regularFont, boldFont, italicFont, margins, width, height } = options;
  
  // Current Y position from top of page
  let currentY = height - margins;
  
  // Draw form header
  page.drawText(structure.title || "FORM", {
    x: margins,
    y: currentY,
    size: 16,
    font: boldFont,
    color: rgb(0, 0, 0)
  });
  
  // Move down after header
  currentY -= 30;
  
  // Draw each section
  for (const section of structure.sections) {
    // Draw section header
    if (section.title) {
      // Section header box
      page.drawRectangle({
        x: margins,
        y: currentY - 20,
        width: width - (margins * 2),
        height: 20,
        borderColor: rgb(0, 0, 0),
        borderWidth: 1,
        color: rgb(0.9, 0.9, 0.9) // Light gray background
      });
      
      page.drawText(section.title, {
        x: margins + 5,
        y: currentY - 15,
        size: 12,
        font: boldFont,
        color: rgb(0, 0, 0)
      });
      
      currentY -= 30;
    }
    
    // Draw fields
    for (const field of section.fields) {
      // Draw field label
      page.drawText(field.label + ":", {
        x: margins,
        y: currentY,
        size: 12,
        font: regularFont,
        color: rgb(0, 0, 0)
      });
      
      currentY -= 20;
      
      // Draw field value or empty box
      const boxWidth = width - (margins * 2);
      const boxHeight = 20;
      
      page.drawRectangle({
        x: margins,
        y: currentY - boxHeight,
        width: boxWidth,
        height: boxHeight,
        borderColor: rgb(0.7, 0.7, 0.7),
        borderWidth: 1,
        color: rgb(1, 1, 1) // White
      });
      
      if (field.value) {
        page.drawText(field.value, {
          x: margins + 5,
          y: currentY - 15,
          size: 10,
          font: regularFont,
          color: rgb(0, 0, 0)
        });
      }
      
      currentY -= boxHeight + 10;
      
      // If near bottom, start a new page
      if (currentY < margins + 50) {
        const newPage = page.document.addPage([width, height]);
        
        // Create clean white background
        newPage.drawRectangle({
          x: 0,
          y: 0,
          width,
          height,
          color: rgb(1, 1, 1) // White
        });
        
        currentY = height - margins;
      }
    }
    
    // Add space between sections
    currentY -= 10;
  }
}

/**
 * Render a general document
 * 
 * @param {PDFPage} page - PDF page
 * @param {Object} structure - Document structure
 * @param {Object} options - Rendering options
 */
async function renderGeneralDocument(page, structure, options) {
  const { regularFont, boldFont, italicFont, margins, width, height } = options;
  
  // Current Y position from top of page
  let currentY = height - margins;
  
  // Draw document title if available
  if (structure.title) {
    page.drawText(structure.title, {
      x: margins,
      y: currentY,
      size: 16,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    
    currentY -= 30;
  }
  
  // Draw each section
  for (const section of structure.sections) {
    // Draw section title if available
    if (section.title) {
      page.drawText(section.title, {
        x: margins,
        y: currentY,
        size: 14,
        font: boldFont,
        color: rgb(0, 0, 0)
      });
      
      currentY -= 20;
    }
    
    // Draw paragraphs
    for (const paragraph of section.paragraphs) {
      // Calculate text height to ensure it fits on the page
      const fontSize = 12;
      const lineHeight = fontSize * 1.2;
      const maxWidth = width - (margins * 2);
      
      // Split paragraph into lines that fit within the page width
      const words = paragraph.split(' ');
      let line = '';
      const lines = [];
      
      for (const word of words) {
        const testLine = line + (line ? ' ' : '') + word;
        const testWidth = regularFont.widthOfTextAtSize(testLine, fontSize);
        
        if (testWidth > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = testLine;
        }
      }
      
      if (line) lines.push(line);
      
      // Check if we need a new page for this paragraph
      if (currentY - (lines.length * lineHeight) < margins) {
        const newPage = page.document.addPage([width, height]);
        
        // Create clean white background
        newPage.drawRectangle({
          x: 0,
          y: 0,
          width,
          height,
          color: rgb(1, 1, 1) // White
        });
        
        currentY = height - margins;
      }
      
      // Draw each line of the paragraph
      for (const line of lines) {
        page.drawText(line, {
          x: margins,
          y: currentY,
          size: fontSize,
          font: regularFont,
          color: rgb(0, 0, 0)
        });
        
        currentY -= lineHeight;
      }
      
      // Add space between paragraphs
      currentY -= 10;
    }
    
    // Add space between sections
    currentY -= 15;
  }
}

module.exports = {
  createFormattedDocument,
  analyzeDocumentStructure
};
