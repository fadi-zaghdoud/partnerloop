const express = require('express');
const router = express.Router();

const Message = require('../models/Message'); // import your Message model
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const xlsx = require('xlsx'); // <-- NEW: Import XLSX
const { extractText } = require('../utils/textExtractor');

// ———— New independent summarize route ————
router.post('/conversations/:conversationId/summarize', async (req, res) => {
  const { conversationId } = req.params;
  const { text } = req.body;

  try {
    // If no text provided, fetch all messages in the conversation and concat content
    let textToSummarize = text;
    if (!textToSummarize || textToSummarize.trim().length === 0) {
      const messages = await Message.find({ conversation: conversationId }).sort({ createdAt: 1 });
      textToSummarize = messages.map(m => m.content).filter(Boolean).join('\n\n');
    }

    if (!textToSummarize || textToSummarize.trim().length === 0) {
      return res.status(400).json({ message: 'No text found to summarize' });
    }

    const geminiRequestBody = {
      contents: [
        {
          parts: [
            {
              text: `Please summarize the following text:\n\n${textToSummarize}`
            }
          ]
        }
      ]
    };

    const geminiResponse = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
      geminiRequestBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': process.env.GEMINI_API_KEY,
        }
      }
    );

    const summary = geminiResponse.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No summary generated';

    return res.status(200).json({ summary });
  } catch (error) {
    console.error('Summarization error:', error.response?.data || error.message);
    return res.status(500).json({ message: 'Failed to generate summary' });
  }
});

module.exports = router;
