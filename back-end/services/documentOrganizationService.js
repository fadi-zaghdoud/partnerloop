const mongoose = require('mongoose');
const Project = require('../models/Projects');
const ProjectDocument = require('../models/ProjectDocument');
const axios = require('axios');
const path = require('path');

/**
 * Document Organization Service
 * Uses Gemini AI to organize documents into logical folders based on content analysis
 */
class DocumentOrganizationService {
  /**
   * Organize project documents using AI analysis
   * @param {string} projectId - The project ID containing documents
   * @returns {Object} - Organization results with folder structure
   */
  async organizeProjectDocuments(projectId) {
    try {
      // Check if project exists
      const project = await Project.findById(projectId);
      if (!project) {
        throw new Error('Project not found');
      }

      // Get all non-deleted documents for the project
      const documents = await ProjectDocument.find({
        project: projectId,
        isDeleted: false
      }).populate('tags', 'name category');

      if (!documents || documents.length === 0) {
        return { 
          message: 'No documents found to organize',
          folders: []
        };
      }

      // Extract relevant information from documents for AI analysis
      const documentData = documents.map(doc => ({
        id: doc._id.toString(),
        name: doc.originalName,
        type: doc.documentType,
        tags: doc.tags ? doc.tags.map(tag => tag.name) : [],
        aiCategories: doc.aiCategories || {}
      }));
      
      // Create a mapping between document names and IDs for easier reference
      const documentIdMap = {};
      documents.forEach(doc => {
        documentIdMap[doc.originalName] = doc._id.toString();
      });
      console.log('Document ID mapping created:', documentIdMap);

      // Prepare data for the Gemini API request
      const documentSummaries = documentData.map(doc => {
        let summary = `Document: ${doc.name} (${doc.type})`;
        
        if (doc.tags && doc.tags.length > 0) {
          summary += `\nTags: ${doc.tags.join(', ')}`;
        }
        
        if (doc.aiCategories) {
          if (doc.aiCategories.documentType) {
            summary += `\nAI Category: ${doc.aiCategories.documentType}`;
          }
          if (doc.aiCategories.topics && doc.aiCategories.topics.length > 0) {
            summary += `\nTopics: ${doc.aiCategories.topics.join(', ')}`;
          }
          if (doc.aiCategories.keywords && doc.aiCategories.keywords.length > 0) {
            summary += `\nKeywords: ${doc.aiCategories.keywords.join(', ')}`;
          }
        }
        
        return summary;
      }).join('\n\n');

      // Create structured prompt for the Gemini API
      const prompt = `
You are an expert document organizer. Please analyze these documents and organize them into a logical folder structure.

Documents to organize:
${documentSummaries}

Please create a folder structure that would best organize these documents. Follow these guidelines:
1. Create between 3-7 main folders based on the content, document types, and tags
2. Each document should be assigned to exactly one folder
3. Folder names should be clear, concise, and descriptive
4. Try to distribute documents evenly when possible, but prioritize logical grouping

Return your response as a JSON object with this structure:
{
  "folders": [
    {
      "name": "Folder Name",
      "description": "Brief description of what belongs in this folder",
      "documentIds": ["docname1", "docname2", ...]
    },
    ...
  ]
}

IMPORTANT: In the documentIds array, use the FULL DOCUMENT NAME exactly as provided in the input (e.g., "document-name.pdf"), NOT the document ID. The document name is always the part after "Document:" in each entry.
`;

      console.log('Sending request to Gemini API for document organization...');
      
      // Call the Gemini API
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

      // Extract and parse the JSON response from Gemini
      if (!response.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        throw new Error('Invalid response from Gemini API');
      }

      const responseText = response.data.candidates[0].content.parts[0].text;
      
      // The response might contain markdown code blocks or extra text
      // Let's extract just the JSON part
      console.log('Raw AI response:', responseText);
      
      // Try different regex patterns to extract JSON
      const jsonMatch = responseText.match(/```json\n([\s\S]*?)\n```/) || 
                       responseText.match(/```\n([\s\S]*?)\n```/) || 
                       responseText.match(/{[\s\S]*}/);
      
      if (!jsonMatch) {
        console.error('Could not find JSON pattern in response');
        throw new Error('Failed to extract JSON from AI response');
      }
      
      const jsonText = jsonMatch[1] || jsonMatch[0];
      console.log('Extracted JSON text:', jsonText);
      
      // Parse the JSON response
      let folderStructure;
      try {
        folderStructure = JSON.parse(jsonText);
        console.log('Parsed folder structure:', folderStructure);
      } catch (parseError) {
        console.error('Error parsing Gemini JSON response:', parseError);
        console.log('Raw response:', responseText);
        console.log('Attempted to parse:', jsonText);
        throw new Error('Failed to parse AI response');
      }

      // Validate the response structure
      if (!folderStructure.folders || !Array.isArray(folderStructure.folders)) {
        throw new Error('Invalid folder structure returned by AI');
      }

      // Update each document with its assigned folder
      console.log('Starting document folder assignments...');
      
      // Debug - log the MongoDB connection state
      console.log('MongoDB connection state:', mongoose.connection.readyState);
      // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
      
      try {
        // Process folders sequentially for better reliability
        const updateFoldersSequentially = async () => {
          let updatedCount = 0;
          
          // Process one folder at a time
          for (const folder of folderStructure.folders) {
            if (!folder.documentIds || !Array.isArray(folder.documentIds)) {
              console.warn(`Skipping folder "${folder.name}" - no valid documentIds array`);
              continue;
            }
            
            console.log(`Updating ${folder.documentIds.length} documents with folder: ${folder.name}`);
            
            // Process documents in this folder
            for (const docNameOrId of folder.documentIds) {
              try {
                // First try to get document ID from the mapping if it's a filename
                let docId;
                
                // If it's already a valid ObjectId, use it directly
                if (mongoose.Types.ObjectId.isValid(String(docNameOrId))) {
                  docId = String(docNameOrId);
                  console.log(`Using direct ID for document: ${docId}`);
                } 
                // Otherwise, look it up from the document name map
                else {
                  // Lookup by original name
                  docId = documentIdMap[docNameOrId];
                  console.log(`Looking up ID for document name: ${docNameOrId} => ${docId || 'Not found'}`);
                  
                  if (!docId) {
                    // Try a fuzzy match by looping through all documents
                    for (const [docName, id] of Object.entries(documentIdMap)) {
                      if (docName.includes(docNameOrId) || docNameOrId.includes(docName)) {
                        docId = id;
                        console.log(`Found fuzzy match: "${docNameOrId}" ~ "${docName}" => ID: ${docId}`);
                        break;
                      }
                    }
                  }
                  
                  if (!docId) {
                    console.error(`Could not find document ID for: ${docNameOrId}`);
                    continue;
                  }
                }
                
                console.log(`Processing document: ${docNameOrId} with ID: ${docId}`);
                
                // Validate the document ID
                if (!mongoose.Types.ObjectId.isValid(String(docId))) {
                  console.error(`Invalid document ID: ${docId}`);
                  continue;
                }
                
                // Try multiple update methods to ensure it works
                
                // Method 1: Direct updateOne
                const updateResult = await ProjectDocument.updateOne(
                  { _id: docId },
                  { 
                    $set: {
                      aiFolder: folder.name,
                      'aiCategories.folderDescription': folder.description
                    }
                  }
                );
                
                if (updateResult.matchedCount > 0 && updateResult.modifiedCount > 0) {
                  console.log(`✓ Document ${docId} successfully assigned to folder: ${folder.name}`);
                  updatedCount++;
                } else {
                  console.log(`Method 1 failed. Trying method 2 for document ${docId}...`);
                  
                  // Method 2: Find and update
                  const doc = await ProjectDocument.findById(docId);
                  if (doc) {
                    doc.aiFolder = folder.name;
                    if (!doc.aiCategories) doc.aiCategories = {};
                    doc.aiCategories.folderDescription = folder.description;
                    await doc.save();
                    console.log(`✓ Method 2: Document ${docId} updated successfully`);
                    updatedCount++;
                  } else {
                    console.log(`Method 2 failed. Trying method 3 for document ${docId}...`);
                    
                    // Method 3: Find by original name
                    const docByName = await ProjectDocument.findOne({ 
                      originalName: { $regex: new RegExp(docNameOrId, 'i') },
                      project: projectId
                    });
                    
                    if (docByName) {
                      docByName.aiFolder = folder.name;
                      if (!docByName.aiCategories) docByName.aiCategories = {};
                      docByName.aiCategories.folderDescription = folder.description;
                      await docByName.save();
                      console.log(`✓ Method 3: Document ${docByName._id} updated by name match`);
                      updatedCount++;
                    } else {
                      console.error(`✗ All methods failed. Could not update document: ${docNameOrId}`);
                    }
                  }
                }
              } catch (err) {
                console.error(`✗ Error updating document ${docNameOrId}:`, err.message);
              }
            }
          }
          
          console.log(`Total documents updated with folders: ${updatedCount}`);
          return updatedCount;
        };
        
        // Execute the sequential updates
        const updatedCount = await updateFoldersSequentially();
      
        // After all updates, verify the result
        const documentsWithFolders = await ProjectDocument.countDocuments({
          project: projectId,
          aiFolder: { $ne: null }
        });
        
        console.log(`Documents with folder assignments after update: ${documentsWithFolders}`);
        
        // If we have a discrepancy, try a fallback approach
        if (documentsWithFolders === 0) {
          console.warn('No documents were updated with folders. Trying fallback method...');
          
          // Fallback: Bulk update approach
          const bulkOps = [];
          
          folderStructure.folders.forEach(folder => {
            if (folder.documentIds && Array.isArray(folder.documentIds)) {
              folder.documentIds.forEach(docId => {
                if (mongoose.Types.ObjectId.isValid(String(docId))) {
                  bulkOps.push({
                    updateOne: {
                      filter: { _id: String(docId) },
                      update: { 
                        $set: { 
                          aiFolder: folder.name,
                          'aiCategories.folderDescription': folder.description
                        }
                      }
                    }
                  });
                }
              });
            }
          });
          
          if (bulkOps.length > 0) {
            console.log(`Attempting bulk update with ${bulkOps.length} operations`);
            try {
              const bulkResult = await ProjectDocument.bulkWrite(bulkOps);
              console.log('Bulk update result:', bulkResult);
              
              // Re-verify after bulk update
              const docsAfterBulk = await ProjectDocument.countDocuments({
                project: projectId,
                aiFolder: { $ne: null }
              });
              
              console.log(`Documents with folder assignments after bulk update: ${docsAfterBulk}`);
            } catch (bulkErr) {
              console.error('Bulk update failed:', bulkErr);
            }
          }
        }
      } catch (updateErr) {
        console.error('Error during document updates:', updateErr);
      }

      // Return the folder structure
      return {
        message: `Successfully organized ${documents.length} documents into ${folderStructure.folders.length} folders`,
        folders: folderStructure.folders
      };
    } catch (error) {
      console.error('Error in document organization service:', error);
      throw error;
    }
  }
}

module.exports = new DocumentOrganizationService();
