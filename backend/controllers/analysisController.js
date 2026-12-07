const { maxRequestTextLength } = require('../config');
const { analyzeText } = require('../services/textAnalyzer');
const { saveAnalysis, listAnalyses, getAnalysis, removeAnalysis } = require('../db/database');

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
    const saved = saveAnalysis(requestText, result);
    return res.status(200).json({ ...result, analysisId: saved.id, savedAt: saved.createdAt });
  }
  catch (error) {
    req.log?.error?.(error);
    return res.status(500).json({ success: false, error: { code: 'ANALYSIS_FAILED', message: 'The request could not be analyzed.' } });
  }
}

function getHistory(req, res) {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
  const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
  try { return res.json({ success: true, ...listAnalyses(limit, offset) }); }
  catch (error) { return res.status(500).json({ success: false, error: { code: 'HISTORY_READ_FAILED', message: 'Saved analyses could not be loaded.' } }); }
}

function getHistoryItem(req, res) {
  try {
    const item = getAnalysis(req.params.id);
    if (!item) return res.status(404).json({ success: false, error: { code: 'ANALYSIS_NOT_FOUND', message: 'Saved analysis was not found.' } });
    return res.json({ ...item.result, analysisId: item.id, savedAt: item.createdAt });
  } catch (error) { return res.status(500).json({ success: false, error: { code: 'HISTORY_READ_FAILED', message: 'Saved analysis could not be loaded.' } }); }
}

function deleteHistoryItem(req, res) {
  try {
    if (!removeAnalysis(req.params.id)) return res.status(404).json({ success: false, error: { code: 'ANALYSIS_NOT_FOUND', message: 'Saved analysis was not found.' } });
    return res.json({ success: true, deletedId: req.params.id });
  } catch (error) { return res.status(500).json({ success: false, error: { code: 'HISTORY_DELETE_FAILED', message: 'Saved analysis could not be deleted.' } }); }
}

module.exports = { analyzeRequest, getHistory, getHistoryItem, deleteHistoryItem };
