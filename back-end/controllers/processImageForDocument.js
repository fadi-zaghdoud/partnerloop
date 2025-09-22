const fs = require('fs');
const sharp = require('sharp');
const temp = require('temp').track(); // Track and cleanup temp files
const { basicImageProcessing } = require('./basicImageProcessing');

// Import our custom OpenCV helper
const opencvHelper = require('./opencvHelper');

// Initialize OpenCV in a Node.js compatible way
let cv = opencvHelper.initializeOpenCV();
let isOpenCVInitialized = opencvHelper.isInitialized();

// Log status
if (!isOpenCVInitialized) {
  console.log("Using fallback image processing in processImageForDocument module");
}

/**
 * Advanced document scanner similar to CamScanner
 * Detects document edges, corrects perspective, and enhances the document
 * 
 * @param {string} imagePath Path to the original image
 * @param {string} mode Processing mode: 'document' (high contrast B&W), 'text' (grayscale), or 'photo' (enhanced color)
 * @returns {string} Path to the processed image
 */
async function processImageForDocument(imagePath, mode = 'document') {
  try {
    // Create paths for all temporary and output files
    const preprocessedPath = temp.path({ suffix: '.png' });
    const processedImagePath = temp.path({ suffix: '.png' });
    
    console.log(`Processing document from image: ${imagePath}`);
    console.log(`Mode: ${mode}`);
    
    // Step 1: Preprocess with Sharp to make edge detection easier
    await sharp(imagePath)
      .resize(2500, null, { fit: 'inside' }) // Larger resize for better detail
      .normalize() // Enhance contrast
      .modulate({ brightness: 1.05, contrast: 1.2 }) // Slightly increased contrast
      .toFile(preprocessedPath);
    
    // Always use the basic image processing for reliability with improved document positioning
    // This avoids the OpenCV initialization issues completely and handles background removal
    console.log("Using Sharp-based processing for document scanning with background removal and positioning");
    return await basicImageProcessing(preprocessedPath, mode, processedImagePath);
    
    // Create path for temporary files
    const edgeDetectedPath = temp.path({ suffix: '.png' });
    const perspectiveCorrectedPath = temp.path({ suffix: '.png' });
    
    // Advanced processing with OpenCV
    try {
      // Step 2: Load the preprocessed image with OpenCV
      // Check if cv.imdecode is a function before using it
      if (typeof cv.imdecode !== 'function') {
        throw new Error('cv.imdecode is not available, OpenCV may not be properly initialized');
      }
      
      const imgData = fs.readFileSync(preprocessedPath);
      const imgBuffer = Buffer.from(imgData);
      const img = cv.imdecode(imgBuffer, cv.IMREAD_COLOR);
      
      // Make a copy of the original for drawing and final output
      const imgCopy = img.clone();
      
      // Step 3: Convert to grayscale for better edge detection
      const gray = new cv.Mat();
      cv.cvtColor(img, gray, cv.COLOR_BGR2GRAY);
      
      // Step 4: Apply Gaussian blur to reduce noise and improve edge detection
      const blurred = new cv.Mat();
      const ksize = new cv.Size(5, 5);
      cv.GaussianBlur(gray, blurred, ksize, 0);
      
      // Step 5: Apply adaptive threshold to better isolate document from background
      const thresh = new cv.Mat();
      cv.adaptiveThreshold(blurred, thresh, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, 11, 2);
      
      // Step 6: Use morphological operations to close gaps in edges
      const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5));
      const closed = new cv.Mat();
      cv.morphologyEx(thresh, closed, cv.MORPH_CLOSE, kernel, new cv.Point(-1, -1), 1);
      
      // Step 7: Apply Canny edge detection on the thresholded image
      const edges = new cv.Mat();
      cv.Canny(closed, edges, 50, 150);
      
      // Write edge-detected image for debugging
      const edgesMat = new cv.Mat();
      cv.cvtColor(edges, edgesMat, cv.COLOR_GRAY2RGBA);
      fs.writeFileSync(edgeDetectedPath, Buffer.from(edgesMat.data));
      console.log(`Edge detection completed and saved to ${edgeDetectedPath}`);
      
      // Step 8: Find contours of the document
      const contours = new cv.MatVector();
      const hierarchy = new cv.Mat();
      cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
      
      console.log(`Found ${contours.size()} contours`);
      
      // Step 9: Find the largest contour with 4 corners (likely the document)
      let maxArea = 0;
      let maxContourIndex = -1;
      let bestApprox = null;
      
      for (let i = 0; i < contours.size(); i++) {
        const contour = contours.get(i);
        const area = cv.contourArea(contour);
        
        // Skip very small contours
        if (area < img.rows * img.cols * 0.01) {
          continue;
        }
        
        // Approximate the contour to a polygon
        const epsilon = 0.02 * cv.arcLength(contour, true);
        const approx = new cv.Mat();
        cv.approxPolyDP(contour, approx, epsilon, true);
        
        // If we have a quadrilateral with significant area
        if (approx.rows === 4 && area > maxArea) {
          maxArea = area;
          maxContourIndex = i;
          // Store the best approximation
          if (bestApprox) bestApprox.delete();
          bestApprox = approx.clone();
        } else {
          approx.delete();
        }
      }
      
      // If no quadrilateral found, try to find the largest convex contour
      if (maxContourIndex === -1) {
        console.log('No quadrilateral document found, searching for largest convex hull');
        
        for (let i = 0; i < contours.size(); i++) {
          const contour = contours.get(i);
          const area = cv.contourArea(contour);
          
          if (area > maxArea && area > img.rows * img.cols * 0.05) {
            const hull = new cv.Mat();
            cv.convexHull(contour, hull);
            
            // Approximate the hull to get a simpler polygon
            const epsilon = 0.02 * cv.arcLength(hull, true);
            const approx = new cv.Mat();
            cv.approxPolyDP(hull, approx, epsilon, true);
            
            // If the approximation has 4 to 6 points
            if (approx.rows >= 4 && approx.rows <= 6) {
              maxArea = area;
              maxContourIndex = i;
              
              // If we have exactly 4 points, that's perfect
              if (approx.rows === 4) {
                if (bestApprox) bestApprox.delete();
                bestApprox = approx.clone();
              } 
              // Otherwise, we'll take the 4 most extreme points
              else {
                if (bestApprox) bestApprox.delete();
                
                // Get bounding rect to find extreme points
                const rect = cv.boundingRect(approx);
                const corners = [
                  new cv.Point(rect.x, rect.y),  // top-left
                  new cv.Point(rect.x + rect.width, rect.y),  // top-right
                  new cv.Point(rect.x + rect.width, rect.y + rect.height),  // bottom-right
                  new cv.Point(rect.x, rect.y + rect.height)  // bottom-left
                ];
                
                // Create a mat for the 4 corners
                bestApprox = cv.matFromArray(4, 1, cv.CV_32SC2, [
                  corners[0].x, corners[0].y,
                  corners[1].x, corners[1].y,
                  corners[2].x, corners[2].y,
                  corners[3].x, corners[3].y
                ]);
              }
            }
            
            approx.delete();
            hull.delete();
          }
        }
      }
      
      // Draw the contours for debugging
      if (maxContourIndex !== -1 && bestApprox) {
        console.log('Document contour found!');
        
        // Draw the contour on the original image copy
        cv.drawContours(imgCopy, contours, maxContourIndex, new cv.Scalar(0, 255, 0, 255), 3);
        
        // Draw the corners of the approximated polygon
        for (let i = 0; i < bestApprox.rows; i++) {
          const x = bestApprox.data32S[i * 2];
          const y = bestApprox.data32S[i * 2 + 1];
          cv.circle(imgCopy, new cv.Point(x, y), 10, new cv.Scalar(0, 0, 255, 255), -1);
        }
      } else {
        console.log('No suitable document contour found, using original image');
      }
      
      // Apply perspective transform if we have a document contour
      if (maxContourIndex !== -1 && bestApprox && bestApprox.rows >= 4) {
        console.log('Applying perspective transformation');
        
        // Extract the corners from the best approximation
        const corners = [];
        for (let i = 0; i < Math.min(bestApprox.rows, 4); i++) {
          corners.push({
            x: bestApprox.data32S[i * 2],
            y: bestApprox.data32S[i * 2 + 1]
          });
        }
        
        // Sort corners in consistent order (top-left, top-right, bottom-right, bottom-left)
        
        // First, calculate center point of all corners
        const center = {
          x: corners.reduce((sum, corner) => sum + corner.x, 0) / corners.length,
          y: corners.reduce((sum, corner) => sum + corner.y, 0) / corners.length
        };
        
        // Sort corners based on angle from center
        corners.sort((a, b) => {
          const angleA = Math.atan2(a.y - center.y, a.x - center.x);
          const angleB = Math.atan2(b.y - center.y, b.x - center.x);
          return angleA - angleB;
        });
        
        // After sorting by angle, we should have points in clockwise/counter-clockwise order
        // Now identify which one is the top-left corner (smallest x+y)
        let minSum = Infinity;
        let topLeftIndex = 0;
        
        for (let i = 0; i < corners.length; i++) {
          const sum = corners[i].x + corners[i].y;
          if (sum < minSum) {
            minSum = sum;
            topLeftIndex = i;
          }
        }
        
        // Reorder corners starting from the top-left, going clockwise
        const ordered = [];
        for (let i = 0; i < corners.length; i++) {
          ordered.push(corners[(topLeftIndex + i) % corners.length]);
        }
        
        // Now ordered should be: top-left, top-right, bottom-right, bottom-left
        const [tl, tr, br, bl] = ordered;
        
        // Calculate width and height for the new image using the max dimensions
        // This creates a rectangle that's large enough to fit the document
        const widthA = Math.sqrt(Math.pow(br.x - bl.x, 2) + Math.pow(br.y - bl.y, 2));
        const widthB = Math.sqrt(Math.pow(tr.x - tl.x, 2) + Math.pow(tr.y - tl.y, 2));
        const maxWidth = Math.max(Math.floor(widthA), Math.floor(widthB));
        
        const heightA = Math.sqrt(Math.pow(tr.x - br.x, 2) + Math.pow(tr.y - br.y, 2));
        const heightB = Math.sqrt(Math.pow(tl.x - bl.x, 2) + Math.pow(tl.y - bl.y, 2));
        const maxHeight = Math.max(Math.floor(heightA), Math.floor(heightB));
        
        console.log(`Document dimensions: ${maxWidth} x ${maxHeight}`);
        
        // Create source and destination point matrices for perspective transform
        const srcMat = cv.matFromArray(4, 1, cv.CV_32FC2, [
          tl.x, tl.y,
          tr.x, tr.y,
          br.x, br.y,
          bl.x, bl.y
        ]);
        
        const dstMat = cv.matFromArray(4, 1, cv.CV_32FC2, [
          0, 0,
          maxWidth - 1, 0,
          maxWidth - 1, maxHeight - 1,
          0, maxHeight - 1
        ]);
        
        // Apply perspective transform
        const M = cv.getPerspectiveTransform(srcMat, dstMat);
        const warped = new cv.Mat();
        cv.warpPerspective(img, warped, M, new cv.Size(maxWidth, maxHeight));
        
        // Convert to RGBA for file output
        const warped_rgba = new cv.Mat();
        cv.cvtColor(warped, warped_rgba, cv.COLOR_BGR2RGBA);
        fs.writeFileSync(perspectiveCorrectedPath, Buffer.from(warped_rgba.data));
        console.log(`Perspective correction completed and saved to ${perspectiveCorrectedPath}`);
        
        // Clean up OpenCV resources
        srcMat.delete();
        dstMat.delete();
        M.delete();
        warped.delete();
        warped_rgba.delete();
      } else {
        console.log('Using preprocessed image without perspective correction');
        fs.copyFileSync(preprocessedPath, perspectiveCorrectedPath);
      }
      
      // Clean up OpenCV resources
      if (bestApprox) bestApprox.delete();
      img.delete();
      imgCopy.delete();
      gray.delete();
      blurred.delete();
      thresh.delete();
      kernel.delete();
      closed.delete();
      edges.delete();
      edgesMat.delete();
      contours.delete();
      hierarchy.delete();
      
      // Step 10: Apply image enhancement based on mode
      const sharpInstance = sharp(perspectiveCorrectedPath);
      
      console.log(`Enhancing image with mode: ${mode}`);
      
      switch (mode) {
        case 'document': // High contrast black and white (best for text documents)
          await sharpInstance
            .grayscale()
            .normalize() 
            .threshold(160) // Higher threshold for cleaner text
            .sharpen({ 
              sigma: 1.2,
              flat: 1.5,
              jagged: 0.7
            })
            .toFile(processedImagePath);
          break;
          
        case 'text': // Grayscale with enhanced text (good for documents with images and text)
          await sharpInstance
            .grayscale()
            .normalize()
            .gamma(1.1)
            .modulate({ brightness: 1.05, contrast: 1.2 })
            .sharpen({
              sigma: 1.0,
              flat: 1.2,
              jagged: 0.6
            })
            .toFile(processedImagePath);
          break;
          
        case 'photo': // Color enhancement (good for photographs)
          await sharpInstance
            .normalize()
            .modulate({ 
              brightness: 1.05,
              saturation: 1.1,
              contrast: 1.1
            })
            .sharpen({
              sigma: 0.8,
              flat: 1.0,
              jagged: 0.5
            })
            .toFile(processedImagePath);
          break;
          
        default:
          // Default processing (moderate enhancement)
          await sharpInstance
            .grayscale()
            .normalize()
            .sharpen()
            .toFile(processedImagePath);
      }
      
      console.log(`Image processing completed: ${processedImagePath}`);
      
      // Clean up temporary files
      try {
        fs.unlinkSync(preprocessedPath);
        fs.unlinkSync(edgeDetectedPath);
        fs.unlinkSync(perspectiveCorrectedPath);
      } catch (cleanupError) {
        console.warn('Error cleaning up temporary files:', cleanupError);
      }
      
      return processedImagePath;
    } catch (opencvError) {
      console.error('Error processing document with OpenCV:', opencvError);
      
      // Fallback to basic processing if OpenCV fails at any stage
      return await basicImageProcessing(preprocessedPath, mode, processedImagePath);
    }
  } catch (error) {
    console.error('Error in image processing:', error);
    
    // Last resort fallback - return the original image
    console.log('Returning original image due to processing failure');
    return imagePath;
  }
}

// Export the function
module.exports.processImageForDocument = processImageForDocument;
