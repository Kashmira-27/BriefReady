const { maxRequestTextLength } = require('../config');
const { analyzeText } = require('../services/textAnalyzer');

function analyzeRequest(req, res) {
  const { requestText } = req.body || {};
  if (typeof requestText !== 'string' || !requestText.trim()) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_REQUEST_TEXT', message: 'requestText must be a non-empty string.' } });
  }
  if (requestText.length > maxRequestTextLength) {
    return res.status(413).json({ success: false, error: { code: 'REQUEST_TOO_LARGE', message: `requestText must be ${maxRequestTextLength} characters or fewer.` } });
  }
  try {
    const result = analyzeText(requestText);
    return res.status(200).json(result);
  }
  catch (error) {
    req.log?.error?.(error);
    return res.status(500).json({ success: false, error: { code: 'ANALYSIS_FAILED', message: 'The request could not be analyzed.' } });
  }
}

function getHistory(req, res) {
  return res.json({ success: true, items: [], total: 0 });
}

function getHistoryItem(req, res) {
  return res.status(404).json({ success: false, error: { code: 'ANALYSIS_NOT_FOUND', message: 'Analyses are not stored.' } });
}

function deleteHistoryItem(req, res) {
  return res.status(404).json({ success: false, error: { code: 'ANALYSIS_NOT_FOUND', message: 'Analyses are not stored.' } });
}

module.exports = { analyzeRequest, getHistory, getHistoryItem, deleteHistoryItem };
