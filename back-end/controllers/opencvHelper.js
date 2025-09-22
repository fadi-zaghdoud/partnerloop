/**
 * OpenCV Helper Module
 * 
 * This module provides an OpenCV compatibility layer and fallback mechanism
 * since @techstark/opencv-js has initialization issues in Node.js
 */

// Flag to track if OpenCV should be used at all
const FORCE_FALLBACK = true;

// Set to false to disable OpenCV completely and just use Sharp-based fallbacks
let isOpenCVInitialized = false;
let cv = null;

/**
 * Create a stub/mock for OpenCV that will safely trigger fallbacks
 * This helps avoid errors while still maintaining the API structure
 */
function createOpenCVStub() {
  // Create a safe stub object with all the expected constants
  // but methods that always trigger the fallback path
  return {
    // Common constants that might be referenced
    IMREAD_COLOR: 1,
    IMREAD_GRAYSCALE: 0,
    COLOR_BGR2GRAY: 6,
    COLOR_GRAY2RGBA: 8,
    COLOR_BGR2RGBA: 2,
    ADAPTIVE_THRESH_GAUSSIAN_C: 1,
    THRESH_BINARY_INV: 1,
    MORPH_RECT: 0,
    MORPH_CLOSE: 3,
    RETR_EXTERNAL: 0,
    CHAIN_APPROX_SIMPLE: 1,
    
    // Stub methods that safely return null or throw errors that can be caught
    Mat: function() {
      return {
        delete: function() {}
      };
    },
    
    // Other stub methods
    imdecode: function() { return null; },
    imwrite: function() { return false; },
    imread: function() { return null; },
    
    // Methods that should return a safe value to avoid errors
    matFromArray: function() { return { delete: function() {} }; },
    
    // Flag to identify this as a stub
    isStub: true
  };
}

/**
 * Initialize OpenCV or return a compatible stub if not available
 * @returns {Object} OpenCV instance or stub
 */
function initializeOpenCV() {
  // If we're forcing the fallback, return the stub immediately
  if (FORCE_FALLBACK) {
    console.log('Using Sharp-based fallback for document processing (OpenCV disabled)');
    return createOpenCVStub();
  }
  
  try {
    // Try to load @techstark/opencv-js
    const techstarkOpenCV = require('@techstark/opencv-js');
    
    // Test if it's usable
    try {
      // Try a simple operation to see if it works
      const mat = new techstarkOpenCV.Mat();
      mat.delete();
      
      // If we got here, it seems to work
      isOpenCVInitialized = true;
      console.log('OpenCV initialized successfully');
      return techstarkOpenCV;
    } catch (initError) {
      console.warn('OpenCV loaded but not properly initialized:', initError.message);
      return createOpenCVStub();
    }
  } catch (error) {
    console.warn('OpenCV not available, using fallback image processing:', error.message);
    return createOpenCVStub();
  }
}

module.exports = {
  initializeOpenCV,
  isInitialized: () => isOpenCVInitialized,
  createOpenCVStub
};
