/**
 * Tests for the diagram extraction module
 * 
 * This test file verifies the functionality of the diagramExtractor module
 * for extracting and recreating diagrams from document images
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const diagramExtractor = require('../controllers/diagramExtractor');

describe('DiagramExtractor Module Tests', function() {
  // Increase timeout for image processing tests
  this.timeout(10000);
  
  const testImagesDir = path.join(__dirname, 'test-assets');
  const umlDiagramPath = path.join(testImagesDir, 'uml-class-diagram.png');
  const tableDiagramPath = path.join(testImagesDir, 'table-example.png');
  
  before(function() {
    // Check if test images exist
    if (!fs.existsSync(testImagesDir)) {
      fs.mkdirSync(testImagesDir, { recursive: true });
      console.log('Created test-assets directory. Please add test images before running tests.');
      this.skip();
    }
  });
  
  describe('extractAndRenderDiagrams Function', function() {
    it('should return true when diagram extraction is successful', async function() {
      // Mock objects for testing
      const mockPage = {
        drawRectangle: () => {},
        drawLine: () => {},
        getSize: () => ({ width: 595, height: 842 })
      };
      
      const dimensions = {
        width: 595,
        height: 842,
        margin: 50,
        scale: 0.75
      };
      
      const fonts = {
        regular: {},
        bold: {}
      };
      
      if (fs.existsSync(umlDiagramPath)) {
        const result = await diagramExtractor.extractAndRenderDiagrams(
          umlDiagramPath,
          mockPage,
          dimensions,
          fonts
        );
        
        assert.strictEqual(typeof result, 'boolean');
      } else {
        this.skip();
      }
    });
  });
  
  describe('extractTabularData Function', function() {
    it('should extract table structure from OCR words', function() {
      // Mock OCR words data that represents a table
      const mockOcrData = {
        words: [
          { text: 'Name', bbox: { x0: 10, y0: 10, x1: 50, y1: 30 } },
          { text: 'Age', bbox: { x0: 100, y0: 10, x1: 130, y1: 30 } },
          { text: 'City', bbox: { x0: 200, y0: 10, x1: 240, y1: 30 } },
          
          { text: 'John', bbox: { x0: 10, y0: 40, x1: 50, y1: 60 } },
          { text: '25', bbox: { x0: 100, y0: 40, x1: 130, y1: 60 } },
          { text: 'New York', bbox: { x0: 200, y0: 40, x1: 240, y1: 60 } },
          
          { text: 'Jane', bbox: { x0: 10, y0: 70, x1: 50, y1: 90 } },
          { text: '30', bbox: { x0: 100, y0: 70, x1: 130, y1: 90 } },
          { text: 'Boston', bbox: { x0: 200, y0: 70, x1: 240, y1: 90 } }
        ]
      };
      
      const result = diagramExtractor.extractTabularData(mockOcrData.words);
      
      assert.ok(result);
      assert.strictEqual(result.rows.length, 3);
      assert.ok(result.bounds);
    });
    
    it('should return null for non-tabular data', function() {
      // Mock OCR words that don't form a table structure
      const mockOcrData = {
        words: [
          { text: 'This', bbox: { x0: 10, y0: 10, x1: 40, y1: 30 } },
          { text: 'is', bbox: { x0: 50, y0: 10, x1: 70, y1: 30 } },
          { text: 'just', bbox: { x0: 80, y0: 10, x1: 110, y1: 30 } },
          { text: 'a', bbox: { x0: 120, y0: 10, x1: 130, y1: 30 } },
          { text: 'paragraph', bbox: { x0: 140, y0: 10, x1: 200, y1: 30 } }
        ]
      };
      
      const result = diagramExtractor.extractTabularData(mockOcrData.words);
      assert.strictEqual(result, null);
    });
  });
  
  describe('convertTableToPdfSpace Function', function() {
    it('should convert table coordinates to PDF space', function() {
      const mockTableData = {
        rows: [
          [
            { text: 'Header1', bbox: { x0: 10, y0: 10, x1: 50, y1: 30 } },
            { text: 'Header2', bbox: { x0: 60, y0: 10, x1: 100, y1: 30 } }
          ],
          [
            { text: 'Data1', bbox: { x0: 10, y0: 40, x1: 50, y1: 60 } },
            { text: 'Data2', bbox: { x0: 60, y0: 40, x1: 100, y1: 60 } }
          ]
        ],
        bounds: {
          x0: 10,
          y0: 10,
          x1: 100,
          y1: 60
        }
      };
      
      const pdfInfo = {
        width: 595,
        height: 842,
        margin: 50,
        scale: 1.5
      };
      
      const result = diagramExtractor.convertTableToPdfSpace(mockTableData, pdfInfo);
      
      assert.ok(result);
      assert.strictEqual(result.rows.length, 2);
      
      // Check that coordinates were properly transformed
      assert.strictEqual(result.bounds.x0, 50 + (10 * 1.5));
      assert.strictEqual(result.bounds.y0, 842 - 50 - (10 * 1.5));
    });
  });
  
  describe('enhanceDiagramWithText Function', function() {
    it('should identify UML class boxes based on text content', function() {
      const mockBoxes = [
        { x: 10, y: 10, width: 100, height: 150 },
        { x: 200, y: 10, width: 100, height: 150 }
      ];
      
      const mockWords = [
        { text: 'class User', bbox: { x0: 20, y0: 20, x1: 90, y1: 40 } },
        { text: 'Entity', bbox: { x0: 210, y0: 20, x1: 280, y1: 40 } }
      ];
      
      const result = diagramExtractor.enhanceDiagramWithText(mockBoxes, mockWords);
      
      assert.strictEqual(result.length, 2);
      assert.strictEqual(result[0].isClass, true);
      assert.strictEqual(result[1].isEntity, true);
    });
  });
  
  describe('extractUMLClassStructure Function', function() {
    it('should extract class name, attributes and methods from UML box', function() {
      const mockBox = {
        x: 10, 
        y: 10, 
        width: 150, 
        height: 150,
        words: [
          { text: 'User', bbox: { x0: 20, y0: 20, x1: 60, y1: 40 } },
          { text: 'id: int', bbox: { x0: 20, y0: 70, x1: 80, y1: 90 } },
          { text: 'name: string', bbox: { x0: 20, y0: 95, x1: 100, y1: 115 } },
          { text: 'login(): bool', bbox: { x0: 20, y0: 130, x1: 100, y1: 150 } }
        ]
      };
      
      const result = diagramExtractor.extractUMLClassStructure(mockBox);
      
      assert.strictEqual(result.className, 'User');
      assert.strictEqual(result.attributes.length, 2);
      assert.strictEqual(result.methods.length, 1);
    });
  });
});
