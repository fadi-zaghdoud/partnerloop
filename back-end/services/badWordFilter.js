const axios = require('axios');

// List of common bad words (you can expand this)
const BAD_WORDS = [
  'badword1', 'badword2', 'badword3', // Add your list here
  'fuck', 'shit', 'bitch', 'ass', 'damn', 'hell',
  'piss', 'cock', 'dick', 'pussy', 'cunt', 'whore',
  'slut', 'bastard', 'motherfucker', 'fucker', 'fucking'
];

// Function to check if text contains bad words
const containsBadWords = (text) => {
  if (!text || typeof text !== 'string') return false;
  
  const lowerText = text.toLowerCase();
  const words = lowerText.split(/\s+/);
  
  for (const word of words) {
    // Check exact matches only
    if (BAD_WORDS.includes(word)) {
      return true;
    }
    
    // Check for exact bad word matches within the word (not partial matches)
    for (const badWord of BAD_WORDS) {
      if (word === badWord) {
        return true;
      }
    }
  }
  
  return false;
};

// Function to censor bad words
const censorText = (text) => {
  if (!text || typeof text !== 'string') return text;
  
  let censoredText = text;
  const words = text.split(/\s+/);
  
  words.forEach(word => {
    const lowerWord = word.toLowerCase();
    
    // Check for exact bad word matches only
    for (const badWord of BAD_WORDS) {
      if (lowerWord === badWord) {
        // Replace with asterisks
        const censored = '*'.repeat(word.length);
        censoredText = censoredText.replace(new RegExp(`\\b${word}\\b`, 'gi'), censored);
        break;
      }
    }
  });
  
  return censoredText;
};

// Function to check text using external API (optional)
const checkTextWithAPI = async (text) => {
  try {
    // You can integrate with services like:
    // - Perspective API (Google)
    // - Azure Content Moderator
    // - AWS Comprehend
    // - Custom API
    
    // Example with a hypothetical API
    const response = await axios.post('https://api.example.com/moderate', {
      text: text
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODERATION_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 5000
    });
    
    return {
      isAppropriate: response.data.isAppropriate,
      confidence: response.data.confidence,
      categories: response.data.categories
    };
  } catch (error) {
    console.error('Error checking text with API:', error);
    // Fallback to local check
    return {
      isAppropriate: !containsBadWords(text),
      confidence: 0.8,
      categories: containsBadWords(text) ? ['inappropriate'] : []
    };
  }
};

// Main function to moderate text
const moderateText = async (text, options = {}) => {
  const {
    useAPI = false,
    censor = false,
    throwError = false
  } = options;
  
  let result = {
    isAppropriate: true,
    confidence: 1.0,
    categories: [],
    censoredText: text
  };
  
  // Check with API if enabled
  if (useAPI && process.env.MODERATION_API_KEY) {
    result = await checkTextWithAPI(text);
  } else {
    // Use local check
    result.isAppropriate = !containsBadWords(text);
    result.confidence = 0.9;
    result.categories = containsBadWords(text) ? ['inappropriate'] : [];
  }
  
  // Censor text if requested
  if (censor && !result.isAppropriate) {
    result.censoredText = censorText(text);
  }
  
  // Throw error if requested and text is inappropriate
  if (throwError && !result.isAppropriate) {
    throw new Error('Message contains inappropriate content');
  }
  
  return result;
};

module.exports = {
  containsBadWords,
  censorText,
  checkTextWithAPI,
  moderateText,
  BAD_WORDS
}; 