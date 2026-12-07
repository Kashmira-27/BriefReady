const { aiEnabled } = require('../config');
const { verifyFindings } = require('./quoteVerifier');

// Provider-neutral hook: pass an async function that returns candidate findings.
// AI candidates are suggestions only; quote verification is mandatory. This service
// never writes AI results into the final brief.
async function getVerifiedAiSuggestions(originalText, provider) {
  if (!aiEnabled || typeof provider !== 'function') return [];
  try {
    const candidates = await provider(originalText);
    if (!Array.isArray(candidates)) return [];
    const safeCandidates = candidates
      .filter((item) => item && ['CONFIRMED', 'UNCLEAR'].includes(item.label) && typeof item.text === 'string' && typeof item.quote === 'string')
      .map((item) => ({ ...item, source: 'ai' }));
    return verifyFindings(originalText, safeCandidates).accepted.filter((item) => item.verified);
  } catch {
    // An unavailable AI provider must not break rule-based analysis.
    return [];
  }
}

module.exports = { getVerifiedAiSuggestions };
