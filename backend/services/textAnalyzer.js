const { classifyRequest } = require('./classificationEngine');
const { verifyFindings } = require('./quoteVerifier');
const { generateBrief } = require('./briefGenerator');
const { generateQuestions } = require('./questionGenerator');
const { detectVagueWords } = require('./vagueWordDetector');

function analyzeText(originalText) {
  const candidates = classifyRequest(originalText);
  const { accepted, rejected } = verifyFindings(originalText, candidates);
  const confirmed = accepted.filter((item) => item.label === 'CONFIRMED');
  const unclear = accepted.filter((item) => item.label === 'UNCLEAR');
  const missing = accepted.filter((item) => item.label === 'MISSING');
  const verifiedQuotes = accepted.filter((item) => item.verified).map(({ label, text, quote, start, end, source }) => ({ label, text, quote, start, end, source }));
  const totalFields = confirmed.length + unclear.length + missing.length + rejected.length;
  const completeFields = confirmed.length;
  const remainingFields = unclear.length + missing.length + rejected.length;
  return {
    success: true, originalText,
    analysis: { confirmed, unclear, missing }, verifiedQuotes, rejectedQuotes: rejected,
    brief: generateBrief(accepted), questions: generateQuestions(accepted),
    vagueWords: detectVagueWords(originalText),
    trustPanel: {
      totalExtractedFindings: candidates.length, verifiedQuotes: verifiedQuotes.length,
      rejectedQuotes: rejected.length, missingFields: missing.length, unclearFields: unclear.length,
      confirmedFields: confirmed.length, fieldsRequiringConfirmation: remainingFields
    },
    readiness: {
      completeFields, totalFields, remainingFields,
      percentage: totalFields ? Math.round((completeFields / totalFields) * 100) : 0,
      status: remainingFields === 0 && totalFields > 0 ? 'READY_FOR_REVIEW' : 'NEEDS_CLARIFICATION'
    }
  };
}

module.exports = { analyzeText };
