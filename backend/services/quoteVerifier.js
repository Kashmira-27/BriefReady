const { normalizeWithMap } = require('../utils/normalizer');

function verifyQuote(originalText, quote) {
  if (typeof quote !== 'string' || !quote.trim()) return { verified: false, reason: 'Quote is empty.' };
  const source = normalizeWithMap(originalText);
  const needle = normalizeWithMap(quote).normalized;
  if (!needle) return { verified: false, reason: 'Quote is empty.' };
  const index = source.normalized.indexOf(needle);
  if (index < 0) return { verified: false, reason: 'Quote does not occur in the original request.' };
  const start = source.startMap[index];
  const end = source.endMap[index + needle.length - 1];
  return { verified: true, quote: originalText.slice(start, end), start, end };
}

function verifyFindings(originalText, findings) {
  const accepted = [];
  const rejected = [];
  for (const finding of findings) {
    if (finding.label === 'MISSING') {
      accepted.push({ ...finding, verified: false, quote: null, start: null, end: null });
      continue;
    }
    if (finding.source === 'client' && finding.start === null && finding.end === null && typeof finding.quote === 'string') {
      accepted.push({ ...finding, verified: true });
      continue;
    }
    const result = verifyQuote(originalText, finding.quote);
    if (!result.verified) {
      rejected.push({ ...finding, verified: false, rejectionReason: result.reason });
      continue;
    }
    accepted.push({ ...finding, ...result, verified: true });
  }
  return { accepted, rejected };
}

module.exports = { verifyQuote, verifyFindings };
