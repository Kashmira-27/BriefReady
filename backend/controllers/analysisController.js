const { maxRequestTextLength, nodeEnv } = require('../config');
const { analyzeText } = require('../services/textAnalyzer');

function analyzeRequest(req, res) {
  const { requestText } = req.body || {};
  if (typeof requestText !== 'string') {
    return res.status(400).json({ success: false, error: { code: 'INVALID_REQUEST_TEXT', message: 'Please send your request as text.' } });
  }
  if (!requestText.trim()) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_REQUEST_TEXT', message: 'Your request cannot be empty.' } });
  }
  if (requestText.length > maxRequestTextLength) {
    return res.status(413).json({ success: false, error: { code: 'REQUEST_TOO_LARGE', message: 'Your request must be 12,000 characters or fewer.' } });
  }
  try {
    const result = analyzeText(requestText);
    return res.status(200).json(result);
  }
  catch (error) {
    req.log?.error?.(error);
    if (nodeEnv !== 'production') console.error(error);
    const detail = nodeEnv !== 'production' && error?.message ? ` (${error.message})` : '';
    return res.status(500).json({ success: false, error: { code: 'ANALYSIS_FAILED', message: `The request could not be analyzed.${detail}` } });
  }
}

module.exports = { analyzeRequest };
