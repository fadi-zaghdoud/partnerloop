/**
 * Basic text summarizer that can be used when AI services are unavailable
 */

/**
 * Gets the most important sentences from a text
 * @param {string} text - The text to summarize
 * @param {number} sentenceCount - Number of sentences to return
 * @returns {string[]} - Array of important sentences
 */
function getImportantSentences(text, sentenceCount = 3) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return [];
  }
  
  // Split text into sentences
  const sentences = text
    .replace(/([.?!])\s*(?=[A-Z])/g, "$1|")
    .split("|")
    .filter(s => s.trim().length > 10); // Filter out very short sentences
  
  if (sentences.length <= sentenceCount) {
    return sentences;
  }
  
  // Simple summarization - take first sentence and some from the middle and end
  const result = [sentences[0]]; // Always include first sentence
  
  // Add one from the middle
  if (sentences.length > 2) {
    const middleIndex = Math.floor(sentences.length / 2);
    result.push(sentences[middleIndex]);
  }
  
  // Add one from near the end (but not the very end which might be a conclusion)
  if (sentences.length > 4) {
    const nearEndIndex = Math.floor(sentences.length * 0.8);
    result.push(sentences[nearEndIndex]);
  } else if (sentences.length > 2) {
    // If not enough sentences, just add the last one
    result.push(sentences[sentences.length - 1]);
  }
  
  return result;
}

/**
 * Gets key terms from text
 * @param {string} text - The text to analyze
 * @param {number} count - Number of key terms to return
 * @returns {string[]} - Array of key terms
 */
function getKeyTerms(text, count = 5) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return [];
  }
  
  // Remove common stop words
  const stopWords = [
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 
    'he', 'in', 'is', 'it', 'its', 'of', 'on', 'that', 'the', 'to', 'was', 
    'were', 'will', 'with'
  ];
  
  // Extract words, convert to lowercase, remove punctuation and stop words
  const words = text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => 
      word.length > 3 && 
      !stopWords.includes(word) && 
      isNaN(word) // Filter out numbers
    );
  
  // Count word frequency
  const wordFrequency = {};
  words.forEach(word => {
    wordFrequency[word] = (wordFrequency[word] || 0) + 1;
  });
  
  // Sort by frequency
  const sortedWords = Object.keys(wordFrequency)
    .sort((a, b) => wordFrequency[b] - wordFrequency[a])
    .slice(0, count);
    
  return sortedWords;
}

/**
 * Creates a basic summary of text without using AI
 * @param {string} text - The text to summarize
 * @param {string} documentType - The type of document
 * @param {string} documentName - The name of the document
 * @returns {string} - Formatted summary
 */
function createBasicSummary(text, documentType, documentName) {
  if (!text || text.trim().length === 0) {
    return `## Summary
Could not extract meaningful text from this ${documentType}.

## Key Points
* This is a ${documentType} named "${documentName}"
* Please open the document directly to view its contents
* Document analysis works best with text-based content`;
  }
  
  // Get important sentences for summary
  const importantSentences = getImportantSentences(text, 3);
  const summary = importantSentences.join(' ');
  
  // Get key terms
  const keyTerms = getKeyTerms(text, 5);
  
  // Count words, paragraphs
  const wordCount = text.split(/\s+/).filter(w => w.trim().length > 0).length;
  const paragraphCount = text.split(/\n\s*\n/).filter(p => p.trim().length > 0).length;
  
  // Create formatted summary
  return `## Summary
This ${documentType} named "${documentName}" ${summary}

## Key Points
* The document contains approximately ${wordCount} words in ${paragraphCount} paragraphs
* Key terms: ${keyTerms.join(', ')}
* Document appears to focus on topics related to: ${keyTerms.slice(0, 3).join(', ')}
* This is a basic analysis without AI assistance

## Note
For a more detailed analysis, please view the document directly.`;
}

module.exports = {
  createBasicSummary,
  getImportantSentences,
  getKeyTerms
};
