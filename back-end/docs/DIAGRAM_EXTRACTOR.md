# Diagram Extractor Module for PDF Documents

## Overview

The Diagram Extractor module is a specialized component for detecting, extracting, and recreating diagrams in digital form within the PartnerLoop document system. This module enables automatic conversion of image-based diagrams into true digital vector diagrams in PDF documents, making them more accessible, editable, and professional.

## Features

- **UML Class Diagram Detection**: Identifies UML class diagrams with classes, interfaces, and their relationships
- **Table Structure Detection**: Detects and recreates data tables with proper rows and columns
- **Flowchart Recognition**: Identifies flowchart elements including decision points and flow direction
- **General Diagram Extraction**: Detects other types of structured visual elements
- **Text Context Analysis**: Uses OCR text data to better understand diagram semantics and labels
- **Vector Recreation**: Rebuilds diagrams in vector format rather than just embedding images

## Technical Implementation

The diagram extractor uses a combination of computer vision techniques and OCR data:

### Vision Processing
- Edge detection
- Contour analysis
- Hough line transforms
- Shape recognition algorithms

### OCR Integration
- Text position analysis
- Semantic analysis of text content
- Association of text with visual elements

### PDF Recreation
- Vector-based reconstruction
- Proper formatting and styling
- Accessibility enhancement

## API Reference

### Core Functions

#### `extractAndRenderDiagrams(imagePath, page, dimensions, fonts)`
Extracts diagrams from an image and renders them on a PDF page

**Parameters:**
- `imagePath`: Path to the processed image
- `page`: PDF page object to draw on
- `dimensions`: Page dimensions {width, height, margin, scale}
- `fonts`: PDF fonts {regular, bold}

**Returns:**
- `boolean`: Success status

#### `extractTabularData(words)`
Extracts tabular data from OCR words

**Parameters:**
- `words`: Array of OCR word objects

**Returns:**
- `Object`: Extracted table data or null if no table detected

#### `convertTableToPdfSpace(tableData, pdfInfo)`
Converts table coordinates to PDF space

**Parameters:**
- `tableData`: Table data
- `pdfInfo`: PDF page information

**Returns:**
- `Object`: Table data with PDF space coordinates

#### `renderBasicTable(page, tableData, options)`
Renders a table in the PDF

**Parameters:**
- `page`: PDF page object
- `tableData`: Table data in PDF space
- `options`: Rendering options

### UML-Specific Functions

#### `detectUMLRelationships(connections, boxes)`
Identifies UML relationship types between classes

**Parameters:**
- `connections`: Array of connection objects
- `boxes`: Array of box objects

**Returns:**
- `Array`: Enhanced connections with relationship types

#### `enhanceDiagramWithText(boxes, words)`
Enhances diagram detection by analyzing text content

**Parameters:**
- `boxes`: Array of box objects
- `words`: OCR words array

**Returns:**
- `Array`: Enhanced box information

#### `extractUMLClassStructure(box)`
Extracts UML class structure from box text

**Parameters:**
- `box`: Enhanced box object with words

**Returns:**
- `Object`: Structured class information (className, attributes, methods)

## Usage Example

```javascript
// Import the diagram extractor
const diagramExtractor = require('./controllers/diagramExtractor');

// In your controller function
async function createEnhancedPdf(imagePath) {
  // Create PDF
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]); // A4
  const { width, height } = page.getSize();
  
  // Try to extract diagrams
  const diagramsExtracted = await diagramExtractor.extractAndRenderDiagrams(
    imagePath,
    page,
    { width, height, margin: 50, scale: 0.75 },
    { regular: regularFont, bold: boldFont }
  );
  
  if (!diagramsExtracted) {
    // Fall back to standard OCR text processing
    // ...
  }
  
  return pdfDoc;
}
```

## Requirements

- OpenCV.js
- sharp
- pdf-lib

## Testing

Run the test suite:

```bash
npm run test:diagrams
```

## Future Enhancements

- Support for additional diagram types (ERD, network diagrams)
- Enhanced relationship detection (aggregation, composition)
- Improved text association with diagram elements
- Style preservation from original diagrams
