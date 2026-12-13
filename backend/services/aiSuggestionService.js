const config = require('../config');
const { getOpenAiSuggestions } = require('./aiProvider');

const MAX_AI_LENGTH = 4000;
const MAX_SUGGESTIONS = 6;

function aiFailure(status) {
  return { used: false, status, suggestions: [], setAside: 0 };
}

async function getAiResult(originalText, enabled, provider = getOpenAiSuggestions) {
  if (!enabled) return aiFailure('off');
  if (originalText.length > MAX_AI_LENGTH) return aiFailure('too_long');
  if (!config.aiEnabled && provider === getOpenAiSuggestions) return aiFailure('unavailable');
  let candidates;
  try {
    candidates = await provider(originalText);
  } catch (error) {
    const status = ['timeout', 'unavailable', 'invalid'].includes(error?.code) ? error.code : 'unavailable';
    return aiFailure(status);
  }
  if (!Array.isArray(candidates)) return aiFailure('invalid');

  let setAside = Math.max(0, candidates.length - MAX_SUGGESTIONS);
  const suggestions = [];
  for (const candidate of candidates.slice(0, MAX_SUGGESTIONS)) {
    if (!candidate || typeof candidate.quote !== 'string' || typeof candidate.reason !== 'string' || typeof candidate.question !== 'string') {
      setAside += 1;
      continue;
    }
    // AI quotes are checked as literal source substrings. Normalized or fuzzy
    // quote matching is intentionally not used for this trust boundary.
    if (!candidate.quote || !originalText.includes(candidate.quote)) {
      setAside += 1;
      continue;
    }
    const secret = config.aiApiKey;
    if (secret && [candidate.reason, candidate.question].some((value) => value.includes(secret))) {
      setAside += 1;
      continue;
    }
    suggestions.push({
      quote: candidate.quote,
      reason: candidate.reason.slice(0, 500),
      question: candidate.question.slice(0, 500),
      label: 'UNCLEAR',
      source: 'ai',
    });
  }
  return { used: true, status: setAside ? 'invalid' : 'ok', suggestions, setAside };
}

module.exports = { getAiResult, MAX_AI_LENGTH, MAX_SUGGESTIONS };
