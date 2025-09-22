const axios = require('axios');
const ProjectDocument = require('../models/ProjectDocument');
const Tag = require('../models/Tag');

/**
 * Document Tagging Service using Gemini AI
 * This service analyzes documents and generates tags and categorizations
 */
class DocumentTaggingService {
  /**
   * Analyze document content and generate tags and categories
   * @param {string} documentId - The document ID to analyze
   * @param {string} extractedText - The extracted text content
   * @returns {Promise<Object>} - The analysis results
   */
  async analyzeDocument(documentId, extractedText) {
    try {
      // Get the document
      const document = await ProjectDocument.findById(documentId);
      if (!document) {
        throw new Error('Document not found');
      }

      // Check if we have text to analyze
      if (!extractedText || extractedText.trim().length < 50) {
        console.log('Not enough text to analyze for tagging');
        return null;
      }

      // Limit text length for API request
      const maxChars = 10000;
      const truncatedText = extractedText.length > maxChars
        ? extractedText.substring(0, maxChars) + "..."
        : extractedText;

      // Create structured prompt for tag analysis
      const prompt = `
      Analyze this document content and extract the following information:
      
      1. Document Type: What type of document is this? (e.g., contract, invoice, proposal, report, meeting notes, etc.)
      2. Main Topics: Identify 3-5 main topics or themes discussed in this document
      3. Key Entities: Extract important entities like people, companies, locations, products mentioned
      4. Important Keywords: Identify 5-10 important keywords that represent the document's content
      
      Format your response as a JSON object with these keys: documentType, topics, entities, keywords.
      Each field should be an array of strings except documentType which should be a single string.
      
      Document content:
      ${truncatedText}`;

      // Call Gemini API
      const geminiRequestBody = {
        contents: [
          {
            parts: [
              {
                text: prompt
              }
            ]
          }
        ]
      };

      const response = await axios.post(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
        geminiRequestBody,
        {
          headers: {
            'Content-Type': 'application/json',
            'X-goog-api-key': process.env.GEMINI_API_KEY,
          }
        }
      );

      // Extract response text
      if (!response.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        throw new Error('Invalid response from Gemini API');
      }

      const analysisText = response.data.candidates[0].content.parts[0].text;

      // Try to parse the JSON from the response
      let analysisData;
      try {
        // Find JSON in the text - it might be wrapped in markdown code blocks
        const jsonMatch = analysisText.match(/```json\n([\s\S]*?)\n```/) || 
                         analysisText.match(/```\n([\s\S]*?)\n```/) || 
                         analysisText.match(/{[\s\S]*?}/);
        
        const jsonText = jsonMatch 
          ? jsonMatch[1] || jsonMatch[0]
          : analysisText;
        
        analysisData = JSON.parse(jsonText);
      } catch (parseError) {
        console.error('Error parsing Gemini response as JSON:', parseError);
        
        // Fallback - extract data with regex
        analysisData = {
          documentType: this.extractField(analysisText, 'documentType', 'Document Type'),
          topics: this.extractListField(analysisText, 'topics', 'Main Topics', 'Topics'),
          entities: this.extractListField(analysisText, 'entities', 'Key Entities', 'Entities'),
          keywords: this.extractListField(analysisText, 'keywords', 'Important Keywords', 'Keywords')
        };
      }

      // Update the document with AI categories
      document.aiCategories = {
        documentType: analysisData.documentType || 'Unknown',
        topics: analysisData.topics || [],
        entities: analysisData.entities || [],
        keywords: analysisData.keywords || []
      };

      // Now create or find tags for all the items
      const tagPromises = [];
      
      // Add document type tag
      if (analysisData.documentType) {
        tagPromises.push(this.findOrCreateTag(analysisData.documentType, 'docType', document.project));
      }
      
      // Add topic tags
      if (analysisData.topics && Array.isArray(analysisData.topics)) {
        analysisData.topics.forEach(topic => {
          tagPromises.push(this.findOrCreateTag(topic, 'topic', document.project));
        });
      }
      
      // Add entity tags
      if (analysisData.entities && Array.isArray(analysisData.entities)) {
        analysisData.entities.forEach(entity => {
          tagPromises.push(this.findOrCreateTag(entity, 'entity', document.project));
        });
      }

      // Add keyword tags (custom type)
      if (analysisData.keywords && Array.isArray(analysisData.keywords)) {
        analysisData.keywords.forEach(keyword => {
          tagPromises.push(this.findOrCreateTag(keyword, 'custom', document.project));
        });
      }

      // Wait for all tags to be created or found
      const tags = await Promise.all(tagPromises);
      
      // Filter out any nulls
      const validTags = tags.filter(tag => tag);
      
      // Update document with tag IDs
      document.tags = validTags.map(tag => tag._id);
      
      // Save the document
      await document.save();

      return {
        aiCategories: document.aiCategories,
        tagCount: document.tags.length
      };
    } catch (error) {
      console.error('Error in document tagging service:', error);
      return null;
    }
  }

  /**
   * Find or create a tag
   * @param {string} tagName - The tag name
   * @param {string} category - The tag category
   * @param {ObjectId} projectId - The project ID
   * @returns {Promise<Object>} - The tag object
   */
  async findOrCreateTag(tagName, category, projectId) {
    if (!tagName || typeof tagName !== 'string' || tagName.trim().length === 0) {
      return null;
    }

    // Clean the tag name
    const cleanTagName = tagName.trim().toLowerCase();
    
    try {
      // Try to find existing tag
      let tag = await Tag.findOne({ name: cleanTagName, category });
      
      if (tag) {
        // Update existing tag
        tag.frequency += 1;
        
        // Add project if not already in the list
        if (!tag.projects.includes(projectId)) {
          tag.projects.push(projectId);
        }
        
        await tag.save();
      } else {
        // Create new tag
        tag = await Tag.create({
          name: cleanTagName,
          category,
          projects: [projectId],
          frequency: 1
        });
      }
      
      return tag;
    } catch (error) {
      console.error(`Error finding or creating tag ${cleanTagName}:`, error);
      return null;
    }
  }

  /**
   * Extract a field from text using regex as fallback
   * @param {string} text - Text to extract from
   * @param {string} jsonKey - JSON key name
   * @param {string} textLabel - Text label in the response
   * @returns {string} - Extracted value
   */
  extractField(text, jsonKey, textLabel) {
    // Try common patterns
    const patterns = [
      new RegExp(`"${jsonKey}"\\s*:\\s*"([^"]+)"`),
      new RegExp(`"${jsonKey}"\\s*:\\s*'([^']+)'`),
      new RegExp(`${textLabel}\\s*:?\\s*([\\w\\s]+)`),
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    
    return null;
  }

  /**
   * Extract a list field from text using regex as fallback
   * @param {string} text - Text to extract from
   * @param {string} jsonKey - JSON key name
   * @param {string} textLabel1 - First possible text label
   * @param {string} textLabel2 - Second possible text label
   * @returns {Array} - Extracted values
   */
  extractListField(text, jsonKey, textLabel1, textLabel2) {
    // Try to extract list from text section
    const section1Regex = new RegExp(`${textLabel1}[\\s\\S]*?([•\\-\\*][\\s\\S]*?)(?=\\n\\n|$)`, 'i');
    const section2Regex = new RegExp(`${textLabel2}[\\s\\S]*?([•\\-\\*][\\s\\S]*?)(?=\\n\\n|$)`, 'i');
    
    const section = text.match(section1Regex) || text.match(section2Regex);
    if (section && section[1]) {
      // Extract bullet points
      const items = section[1].split(/[\n\r]/).map(line => {
        const cleanLine = line.replace(/^[•\-\*]\s*/, '').trim();
        return cleanLine;
      }).filter(item => item.length > 0);
      
      return items;
    }
    
    return [];
  }
}

module.exports = new DocumentTaggingService();
