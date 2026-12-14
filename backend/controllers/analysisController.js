const { maxRequestTextLength } = require('../config');
const { analyzeText } = require('../services/textAnalyzer');
const { mergeAnswers } = require('../services/mergeService');
const { getAiResult } = require('../services/aiSuggestionService');
const { getOpenAiSuggestions } = require('../services/aiProvider');

async function analyzeRequest(req, res) {
  const { requestText, useAi = false } = req.body || {};
  if (typeof useAi !== 'boolean') {
    return res.status(400).json({ success: false, error: { code: 'INVALID_USE_AI', message: 'useAi must be a boolean.' } });
  }
  if (typeof requestText !== 'string') {
    return res.status(400).json({ success: false, error: { code: 'INVALID_REQUEST_TEXT', message: 'Please send your request as text.' } });
  }
  if (!requestText.trim()) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_REQUEST_TEXT', message: 'Your request cannot be empty.' } });
  }
  if (requestText.length > maxRequestTextLength) {
    return res.status(413).json({ success: false, error: { code: 'REQUEST_TOO_LARGE', message: `Your request must be ${maxRequestTextLength.toLocaleString('en-US')} characters or fewer.` } });
  }
  try {
    const analyzer = req.app.locals.analyzer || analyzeText;
    const result = analyzer(requestText);
    const provider = req.app.locals.aiProvider || getOpenAiSuggestions;
    const ai = await getAiResult(requestText, useAi, provider);
    result.ai = ai;
    if (ai.status === 'ok') {
      result.questions = result.questions.concat(ai.suggestions.map((suggestion, index) => ({
        question: suggestion.question,
        quote: suggestion.quote,
        reason: suggestion.reason,
        field: null,
        priority: result.questions.length + index + 1,
        source: 'ai',
        aiGenerated: true,
      })));
    }
    return res.status(200).json(result);
  }
  catch (error) {
    return res.status(500).json({ success: false, error: { code: 'ANALYSIS_FAILED', message: 'The request could not be analyzed.' } });
  }
}

module.exports = { analyzeRequest };

function mergeRequest(req, res) {
  const { requestText, answers } = req.body || {};
  if (typeof requestText !== 'string' || !requestText.trim()) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_REQUEST_TEXT', message: 'Please provide a non-empty requestText.' } });
  }
  if (requestText.length > maxRequestTextLength) {
    return res.status(413).json({ success: false, error: { code: 'REQUEST_TOO_LARGE', message: `Your request must be ${maxRequestTextLength.toLocaleString('en-US')} characters or fewer.` } });
  }
  if (!Array.isArray(answers)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_ANSWERS', message: 'Answers must be an array.' } });
  }
  try {
    return res.status(200).json(mergeAnswers(requestText, answers));
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ success: false, error: { code: error.code, message: error.message } });
    }
    return res.status(500).json({ success: false, error: { code: 'MERGE_FAILED', message: 'The answers could not be merged.' } });
  }
}

module.exports.mergeRequest = mergeRequest;
