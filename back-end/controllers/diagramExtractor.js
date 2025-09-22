/**
 * Diagram Extractor Module
 * 
 * This module is responsible for extracting and recreating diagrams from document images
 * It specifically handles UML class diagrams, tables, and other structured elements
 */

const opencvHelper = require('./opencvHelper');
const cv = opencvHelper.initializeOpenCV();
const isOpenCVInitialized = opencvHelper.isInitialized();
const fs = require('fs');
const temp = require('temp').track();
const { rgb } = require('pdf-lib');

/**
 * Extract diagrams from an image and add them to a PDF page
 * 
 * @param {string} imagePath - Path to the processed image
 * @param {object} page - PDF page object to draw on
 * @param {object} dimensions - Page dimensions {width, height, margin, scale}
 * @param {object} fonts - PDF fonts {regular, bold}
 * @returns {boolean} Success status
 */
async function extractAndRenderDiagrams(imagePath, page, dimensions, fonts) {
  try {
    // Skip advanced diagram extraction since OpenCV isn't properly initialized
    // Return false to use the fallback methods
    return false;
    
    // The code below won't execute but is kept for future reference
    
    // Read the image file
    const imgData = fs.readFileSync(imagePath);
    const imgBuffer = Buffer.from(imgData);
    const img = cv.imdecode(imgBuffer, cv.IMREAD_COLOR);
    
    // Get dimensions
    const { width, height, margin, scale } = dimensions;
    
    // Create structures to hold detected elements
    const elements = {
      boxes: [],       // Class/entity boxes 
      connections: [], // Relationships between boxes
      textBlocks: []   // Text blocks inside boxes
    };
    
    // Preprocessing: Convert to grayscale
    const gray = new cv.Mat();
    cv.cvtColor(img, gray, cv.COLOR_BGR2GRAY);
    
    // Apply thresholding to isolate shapes
    const thresh = new cv.Mat();
    cv.adaptiveThreshold(gray, thresh, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, 11, 2);
    
    // Clean up the image with morphological operations
    const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3));
    const morph = new cv.Mat();
    cv.morphologyEx(thresh, morph, cv.MORPH_CLOSE, kernel);
    
    // Find contours - these could be boxes, lines, or other elements
    const contours = new cv.MatVector();
    const hierarchy = new cv.Mat();
    cv.findContours(morph, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
    
    console.log(`Found ${contours.size()} contours in the image`);
    
    // Find rectangles (potential UML class boxes)
    for (let i = 0; i < contours.size(); i++) {
      const contour = contours.get(i);
      const area = cv.contourArea(contour);
      
      // Skip very small contours
      if (area < 1000) continue;
      
      // Get bounding rectangle
      const rect = cv.boundingRect(contour);
      
      // Check if it's likely a rectangle (aspect ratio and shape check)
      const aspectRatio = rect.width / rect.height;
      
      // Approximate the contour to a polygon
      const epsilon = 0.05 * cv.arcLength(contour, true);
      const approx = new cv.Mat();
      cv.approxPolyDP(contour, approx, epsilon, true);
      
      // If it has 4-6 sides and reasonable aspect ratio, it might be a diagram box
      if (approx.rows >= 4 && approx.rows <= 6 && aspectRatio > 0.5 && aspectRatio < 3.0) {
        elements.boxes.push({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          contourIndex: i
        });
      }
      
      approx.delete();
    }
    
    console.log(`Found ${elements.boxes.length} potential diagram boxes`);
    
    // Find lines that connect boxes
    const lines = new cv.Mat();
    cv.HoughLinesP(morph, lines, 1, Math.PI / 180, 80, 50, 10);
    
    // Process detected lines
    const detectedLines = [];
    for (let i = 0; i < lines.rows; i++) {
      const x1 = lines.data32S[i * 4];
      const y1 = lines.data32S[i * 4 + 1];
      const x2 = lines.data32S[i * 4 + 2];
      const y2 = lines.data32S[i * 4 + 3];
      
      // Check if this line is likely a connector between boxes
      // Skip very short lines
      const lineLength = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
      if (lineLength < 20) continue;
      
      // Check if the line is horizontal or vertical (within a margin)
      const isHorizontal = Math.abs(y2 - y1) < 10;
      const isVertical = Math.abs(x2 - x1) < 10;
      
      // Skip internal lines of boxes (that form the box border)
      let isBoxBorder = false;
      for (const box of elements.boxes) {
        // Check if line is on the border of a box
        const onLeftBorder = Math.abs(x1 - box.x) < 5 && Math.abs(x2 - box.x) < 5;
        const onRightBorder = Math.abs(x1 - (box.x + box.width)) < 5 && Math.abs(x2 - (box.x + box.width)) < 5;
        const onTopBorder = Math.abs(y1 - box.y) < 5 && Math.abs(y2 - box.y) < 5;
        const onBottomBorder = Math.abs(y1 - (box.y + box.height)) < 5 && Math.abs(y2 - (box.y + box.height)) < 5;
        
        if (onLeftBorder || onRightBorder || onTopBorder || onBottomBorder) {
          isBoxBorder = true;
          break;
        }
      }
      
      if (!isBoxBorder) {
        detectedLines.push({
          x1, y1, x2, y2,
          isHorizontal,
          isVertical
        });
      }
    }
    
    // Find connections between boxes
    for (const line of detectedLines) {
      let fromBox = null;
      let toBox = null;
      
      // Check if the line connects two boxes
      for (let i = 0; i < elements.boxes.length; i++) {
        const box = elements.boxes[i];
        
        // Check if line starts from this box
        const startNearBox = 
          (Math.abs(line.x1 - box.x) < 10 || Math.abs(line.x1 - (box.x + box.width)) < 10) &&
          line.y1 >= box.y - 10 && line.y1 <= box.y + box.height + 10;
          
        const endNearBox = 
          (Math.abs(line.x2 - box.x) < 10 || Math.abs(line.x2 - (box.x + box.width)) < 10) &&
          line.y2 >= box.y - 10 && line.y2 <= box.y + box.height + 10;
          
        if (startNearBox && fromBox === null) {
          fromBox = i;
        }
        
        if (endNearBox && toBox === null) {
          toBox = i;
        }
      }
      
      // If this line connects two different boxes, add it as a connection
      if (fromBox !== null && toBox !== null && fromBox !== toBox) {
        elements.connections.push({
          fromBox,
          toBox,
          x1: line.x1,
          y1: line.y1,
          x2: line.x2,
          y2: line.y2
        });
      }
    }
    
    console.log(`Found ${elements.connections.length} connections between boxes`);
    
    // Find horizontal separator lines inside boxes (UML class separators)
    const internalSeparators = [];
    
    for (const box of elements.boxes) {
      for (const line of detectedLines) {
        // Check if this is a horizontal line inside the box
        const insideBox = 
          line.x1 >= box.x + 5 && line.x2 <= box.x + box.width - 5 &&
          line.y1 >= box.y + 5 && line.y1 <= box.y + box.height - 5 &&
          Math.abs(line.y2 - line.y1) < 5; // Horizontal
          
        if (insideBox) {
          internalSeparators.push({
            boxIndex: elements.boxes.indexOf(box),
            y: line.y1
          });
        }
      }
    }
    
    // Now draw the extracted diagram on the PDF page
    // First draw all boxes
    for (let i = 0; i < elements.boxes.length; i++) {
      const box = elements.boxes[i];
      
      // Transform coordinates to PDF space
      const boxX = margin + (box.x * scale);
      const boxY = height - margin - ((box.y + box.height) * scale);
      const boxWidth = box.width * scale;
      const boxHeight = box.height * scale;
      
      // Draw the box outline
      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxWidth,
        height: boxHeight,
        borderColor: rgb(0, 0, 0),
        borderWidth: 1,
        color: rgb(1, 1, 1) // White fill
      });
      
      // Find separators for this box
      const separators = internalSeparators.filter(sep => sep.boxIndex === i);
      
      // If we have separators, draw them
      if (separators.length > 0) {
        // Sort by y position (top to bottom)
        separators.sort((a, b) => a.y - b.y);
        
        for (const sep of separators) {
          const sepY = height - margin - (sep.y * scale);
          
          page.drawLine({
            start: { x: boxX, y: sepY },
            end: { x: boxX + boxWidth, y: sepY },
            thickness: 0.75,
            color: rgb(0, 0, 0)
          });
        }
      } else {
        // No separators detected - create default UML class separators
        // Divide the box into thirds
        const upperThird = boxY + (boxHeight / 3);
        const lowerThird = boxY + (2 * boxHeight / 3);
        
        page.drawLine({
          start: { x: boxX, y: upperThird },
          end: { x: boxX + boxWidth, y: upperThird },
          thickness: 0.75,
          color: rgb(0, 0, 0)
        });
        
        page.drawLine({
          start: { x: boxX, y: lowerThird },
          end: { x: boxX + boxWidth, y: lowerThird },
          thickness: 0.75,
          color: rgb(0, 0, 0)
        });
      }
    }
    
    // Draw connections between boxes
    for (const connection of elements.connections) {
      const fromBox = elements.boxes[connection.fromBox];
      const toBox = elements.boxes[connection.toBox];
      
      // Calculate connection points in PDF space
      const startX = margin + (connection.x1 * scale);
      const startY = height - margin - (connection.y1 * scale);
      const endX = margin + (connection.x2 * scale);
      const endY = height - margin - (connection.y2 * scale);
      
      // Draw the connection line
      page.drawLine({
        start: { x: startX, y: startY },
        end: { x: endX, y: endY },
        thickness: 1,
        color: rgb(0, 0, 0)
      });
      
      // Add arrowhead at the end
      const arrowSize = 8;
      const angle = Math.atan2(endY - startY, endX - startX);
      
      const arrowPoint1X = endX - arrowSize * Math.cos(angle - Math.PI/6);
      const arrowPoint1Y = endY - arrowSize * Math.sin(angle - Math.PI/6);
      const arrowPoint2X = endX - arrowSize * Math.cos(angle + Math.PI/6);
      const arrowPoint2Y = endY - arrowSize * Math.sin(angle + Math.PI/6);
      
      // Draw arrowhead
      page.drawLine({
        start: { x: endX, y: endY },
        end: { x: arrowPoint1X, y: arrowPoint1Y },
        thickness: 1,
        color: rgb(0, 0, 0)
      });
      
      page.drawLine({
        start: { x: endX, y: endY },
        end: { x: arrowPoint2X, y: arrowPoint2Y },
        thickness: 1,
        color: rgb(0, 0, 0)
      });
    }
    
    // Clean up OpenCV resources
    img.delete();
    gray.delete();
    thresh.delete();
    kernel.delete();
    morph.delete();
    contours.delete();
    hierarchy.delete();
    lines.delete();
    
    return true;
    
  } catch (error) {
    console.error('Error extracting diagrams:', error);
    return false;
  }
}

/**
 * Extract tabular data from OCR words
 * @param {Array} words Array of OCR word objects
 * @returns {Object} Extracted table data
 */
function extractTabularData(words) {
  if (!words || words.length === 0) {
    return null;
  }
  
  // Group words that are horizontally aligned (potential table rows)
  const rows = [];
  const processedWordIds = new Set();
  
  for (let i = 0; i < words.length; i++) {
    if (processedWordIds.has(i)) continue;
    
    const word = words[i];
    const rowWords = [word];
    processedWordIds.add(i);
    
    // Find words on the same line
    for (let j = 0; j < words.length; j++) {
      if (i === j || processedWordIds.has(j)) continue;
      
      const otherWord = words[j];
      
      // Check if words are on the same horizontal line
      if (Math.abs(word.bbox.y0 - otherWord.bbox.y0) < 5) {
        rowWords.push(otherWord);
        processedWordIds.add(j);
      }
    }
    
    // Sort row words by x position
    rowWords.sort((a, b) => a.bbox.x0 - b.bbox.x0);
    
    // Only consider rows with multiple words
    if (rowWords.length >= 2) {
      rows.push(rowWords);
    }
  }
  
  // If we have enough rows, consider it a table
  if (rows.length >= 3) {
    // Find table boundaries
    const allWords = rows.flat();
    const tableTop = Math.min(...allWords.map(w => w.bbox.y0));
    const tableBottom = Math.max(...allWords.map(w => w.bbox.y1));
    const tableLeft = Math.min(...allWords.map(w => w.bbox.x0));
    const tableRight = Math.max(...allWords.map(w => w.bbox.x1));
    
    return {
      rows,
      bounds: {
        x0: tableLeft,
        y0: tableTop,
        x1: tableRight,
        y1: tableBottom
      }
    };
  }
  
  return null;
}

/**
 * Convert table data to PDF space coordinates
 * @param {Object} tableData Table data
 * @param {Object} pdfInfo PDF page information
 * @returns {Object} Table data with PDF space coordinates
 */
function convertTableToPdfSpace(tableData, pdfInfo) {
  const { width, height, margin, scale } = pdfInfo;
  
  const pdfTableData = {
    rows: tableData.rows.map(row => 
      row.map(word => ({
        text: word.text,
        x: margin + (word.bbox.x0 * scale),
        y: height - margin - (word.bbox.y0 * scale),
        width: (word.bbox.x1 - word.bbox.x0) * scale,
        height: (word.bbox.y1 - word.bbox.y0) * scale
      }))
    ),
    bounds: {
      x0: margin + (tableData.bounds.x0 * scale),
      y0: height - margin - (tableData.bounds.y0 * scale),
      x1: margin + (tableData.bounds.x1 * scale),
      y1: height - margin - (tableData.bounds.y1 * scale),
      width: (tableData.bounds.x1 - tableData.bounds.x0) * scale,
      height: (tableData.bounds.y1 - tableData.bounds.y0) * scale
    }
  };
  
  return pdfTableData;
}

/**
 * Render a basic table in the PDF
 * @param {PDFPage} page PDF.js page object
 * @param {Object} tableData Table data
 * @param {Object} options Rendering options
 */
async function renderBasicTable(page, tableData, options = {}) {
  const { bounds, rows } = tableData;
  
  // Draw table border
  page.drawRectangle({
    x: bounds.x0 - 5,
    y: bounds.y1 + 5,
    width: bounds.width + 10,
    height: bounds.height + 10,
    borderColor: rgb(0.5, 0.5, 0.5),
    borderWidth: 1,
    color: rgb(1, 1, 1) // White fill
  });
  
  // Draw horizontal lines between rows
  const avgRowHeight = bounds.height / rows.length;
  for (let i = 1; i < rows.length; i++) {
    const y = bounds.y0 - (i * avgRowHeight);
    
    page.drawLine({
      start: { x: bounds.x0 - 5, y },
      end: { x: bounds.x1 + 5, y },
      thickness: 1,
      color: rgb(0.5, 0.5, 0.5)
    });
  }
  
  // Draw vertical lines between columns
  // First determine column positions by analyzing all rows
  const allXPositions = [];
  rows.forEach(row => {
    row.forEach(word => {
      allXPositions.push(word.x);
    });
  });
  
  // Sort positions and find clusters
  allXPositions.sort((a, b) => a - b);
  
  // Identify columns by finding clusters of X positions
  const columns = [];
  let currentCluster = [allXPositions[0]];
  
  for (let i = 1; i < allXPositions.length; i++) {
    const diff = allXPositions[i] - allXPositions[i-1];
    
    if (diff < 10) {
      // Same cluster
      currentCluster.push(allXPositions[i]);
    } else {
      // New cluster
      columns.push(currentCluster.reduce((sum, val) => sum + val, 0) / currentCluster.length);
      currentCluster = [allXPositions[i]];
    }
  }
  
  // Add last cluster
  if (currentCluster.length > 0) {
    columns.push(currentCluster.reduce((sum, val) => sum + val, 0) / currentCluster.length);
  }
  
  // Draw vertical lines between columns
  for (let i = 1; i < columns.length; i++) {
    const x = columns[i] - 5;
    
    page.drawLine({
      start: { x, y: bounds.y0 + 5 },
      end: { x, y: bounds.y1 - 5 },
      thickness: 1,
      color: rgb(0.5, 0.5, 0.5)
    });
  }
  
  // Draw text for each cell
  rows.forEach(row => {
    row.forEach(cell => {
      page.drawText(cell.text, {
        x: cell.x,
        y: cell.y,
        size: 10,
        color: rgb(0, 0, 0)
      });
    });
  });
}

/**
 * Detect UML Class relationships and stereotypes in a diagram
 * @param {Array} connections Array of connection objects
 * @param {Array} boxes Array of box objects
 * @returns {Array} Enhanced connections with relationship types
 */
function detectUMLRelationships(connections, boxes) {
  return connections.map(conn => {
    const fromBox = boxes[conn.fromBox];
    const toBox = boxes[conn.toBox];
    
    // Calculate relationship vector
    const dx = conn.x2 - conn.x1;
    const dy = conn.y2 - conn.y1;
    const length = Math.sqrt(dx*dx + dy*dy);
    
    // Default to plain association
    let relationType = 'association';
    
    // Check for inheritance (typically these are longer lines with a specific angle)
    if (length > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      relationType = 'inheritance';
    }
    
    // Check for composition/aggregation (typically more vertical relationships)
    if (Math.abs(dy) > Math.abs(dx) * 1.5) {
      relationType = 'composition';
    }
    
    return {
      ...conn,
      relationType
    };
  });
}

/**
 * Enhance diagram detection by analyzing text content
 * @param {Array} boxes Array of box objects
 * @param {Array} words OCR words array
 * @returns {Array} Enhanced box information
 */
function enhanceDiagramWithText(boxes, words) {
  return boxes.map(box => {
    // Find words that are inside this box
    const boxWords = words.filter(w => 
      w.bbox.x0 >= box.x && 
      w.bbox.x1 <= box.x + box.width &&
      w.bbox.y0 >= box.y && 
      w.bbox.y1 <= box.y + box.height
    );
    
    // Analyze text to determine box type
    const isClass = boxWords.some(w => 
      /class|interface|enum|struct/.test(w.text.toLowerCase())
    );
    
    const isEntity = boxWords.some(w => 
      /entity|table|model/.test(w.text.toLowerCase())
    );
    
    const isDecision = boxWords.some(w => 
      /if|then|else|decision/.test(w.text.toLowerCase())
    );
    
    return {
      ...box,
      isClass,
      isEntity,
      isDecision,
      words: boxWords
    };
  });
}

/**
 * Extract UML class names, attributes and methods from box text
 * @param {Object} box Enhanced box object with words
 * @returns {Object} Structured class information
 */
function extractUMLClassStructure(box) {
  if (!box.words || box.words.length === 0) {
    return { className: '', attributes: [], methods: [] };
  }
  
  // Sort words by Y position to group by sections
  const sortedWords = [...box.words].sort((a, b) => a.bbox.y0 - b.bbox.y0);
  
  // Find the sections based on Y position clusters
  const yPositions = sortedWords.map(w => w.bbox.y0);
  const uniqueYPositions = [...new Set(yPositions.map(y => Math.round(y / 5) * 5))];
  uniqueYPositions.sort((a, b) => a - b);
  
  // If we have clear sections, divide words into those sections
  let sections = [[], [], []];
  
  if (uniqueYPositions.length >= 3) {
    // We have distinct sections
    const breakpoints = [
      uniqueYPositions[0] + (uniqueYPositions[1] - uniqueYPositions[0]) / 2,
      uniqueYPositions[1] + (uniqueYPositions[2] - uniqueYPositions[1]) / 2
    ];
    
    sections[0] = sortedWords.filter(w => w.bbox.y0 < breakpoints[0]);
    sections[1] = sortedWords.filter(w => w.bbox.y0 >= breakpoints[0] && w.bbox.y0 < breakpoints[1]);
    sections[2] = sortedWords.filter(w => w.bbox.y0 >= breakpoints[1]);
  } else {
    // Simple division into thirds
    const boxHeight = box.height;
    const firstThird = box.y + boxHeight / 3;
    const secondThird = box.y + 2 * boxHeight / 3;
    
    sections[0] = sortedWords.filter(w => w.bbox.y0 < firstThird);
    sections[1] = sortedWords.filter(w => w.bbox.y0 >= firstThird && w.bbox.y0 < secondThird);
    sections[2] = sortedWords.filter(w => w.bbox.y0 >= secondThird);
  }
  
  // Extract class name, attributes and methods
  const className = sections[0].map(w => w.text).join(' ');
  const attributes = sections[1].map(w => w.text);
  const methods = sections[2].map(w => w.text);
  
  return { className, attributes, methods };
}

module.exports = {
  extractAndRenderDiagrams,
  extractTabularData,
  convertTableToPdfSpace,
  renderBasicTable,
  detectUMLRelationships,
  enhanceDiagramWithText,
  extractUMLClassStructure
};
