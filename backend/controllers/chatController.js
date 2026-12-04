
const { generateChatResponse } = require('../services/aiService');
const { getAiData } = require('../services/aiDataService');

async function chat(req, res) {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message is required',
      });
    }

    if (message.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Message is too long',
      });
    }

    if (!Array.isArray(history) || history.length > 10) {
      return res.status(400).json({
        success: false,
        message: 'Invalid conversation history',
      });
    }

    // Get authorized data using the authenticated backend user.
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const authorizedData = await getAiData(req.user);

    const reply = await generateChatResponse(
      message.trim(),
      history,
      authorizedData
    );

    return res.status(200).json({
      success: true,
      reply,
    });
  } catch (error) {
    console.error('Chat error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to generate a response right now',
    });
  }
}

module.exports = { chat };
