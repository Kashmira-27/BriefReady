const { classifyRequest, FIELD_LABELS } = require('./classificationEngine');
const { verifyFindings } = require('./quoteVerifier');
const { generateBrief } = require('./briefGenerator');
const { generateQuestions } = require('./questionGenerator');
const { detectVagueWords } = require('./vagueWordDetector');

function analyzeText(originalText) {
  const { findings, type, fields } = classifyRequest(originalText);
  const { accepted, rejected } = verifyFindings(originalText, findings);

  const confirmed = accepted.filter((item) => item.label === 'CONFIRMED');
  const unclear = accepted.filter((item) => item.label === 'UNCLEAR');
  const missing = accepted.filter((item) => item.label === 'MISSING');

  // Compute checklist from accepted findings, keyed by checklist field
  const fieldStatus = {};
  const confirmedValues = {};
  for (const field of fields) {
    fieldStatus[field] = { status: 'MISSING', value: 'To be confirmed' };
    confirmedValues[field] = [];
  }

  for (const item of accepted) {
    if (!item.field || !fieldStatus[item.field]) continue;
    if (item.label === 'CONFIRMED') {
      const list = confirmedValues[item.field];
      if (!list.some((existing) => existing.toLowerCase() === item.text.toLowerCase())) {
        list.push(item.text);
      }
      fieldStatus[item.field] = { status: 'CONFIRMED', value: list.join('; ') };
    } else if (item.label === 'UNCLEAR' && fieldStatus[item.field].status === 'MISSING') {
      fieldStatus[item.field] = { status: 'UNCLEAR', value: 'To be confirmed' };
    }
  }

  // Conflicting dates: two different confirmed deadline findings → deadline UNCLEAR
  const deadlineItems = accepted.filter((item) => item.label === 'CONFIRMED' && item.subType === 'deadline');
  if (deadlineItems.length > 1) {
    const uniqueDates = new Set(deadlineItems.map((d) => d.text));
    if (uniqueDates.size > 1 && fieldStatus.deadline) {
      fieldStatus.deadline = { status: 'UNCLEAR', value: 'To be confirmed' };
    }
  }

  // Safety net: report any Confirmed or Unclear finding that does not map to a checklist field
  const fieldSet = new Set(fields);
  const unmappedFindings = accepted
    .filter((item) => item.label !== 'MISSING' && (!item.field || !fieldSet.has(item.field)))
    .map((item) => ({
      label: item.label,
      category: item.category,
      text: item.text,
      quote: item.quote,
      start: item.start,
      end: item.end,
      field: item.field || null,
    }));

  const checklist = fields.map((key) => ({
    key,
    label: FIELD_LABELS[key] || key,
    status: fieldStatus[key].status,
    value: fieldStatus[key].value,
  }));

  const confirmedFields = checklist.filter((c) => c.status === 'CONFIRMED').length;
  const unclearFields = checklist.filter((c) => c.status === 'UNCLEAR').length;
  const missingFields = checklist.filter((c) => c.status === 'MISSING').length;
  const totalFields = checklist.length;
  const remainingFields = unclearFields + missingFields;

  const verifiedQuotes = accepted
    .filter((item) => item.verified && item.label !== 'MISSING')
    .map(({ label, text, quote, start, end, source }) => ({ label, text, quote, start, end, source }));

  const brief = generateBrief(accepted, type);
  const questions = generateQuestions(accepted, type, checklist);
  const vagueWords = detectVagueWords(originalText);

  return {
    success: true, originalText,
    analysis: { confirmed, unclear, missing },
    verifiedQuotes,
    rejectedQuotes: rejected,
    checklist,
    brief,
    questions,
    vagueWords,
    trustPanel: {
      totalExtractedFindings: findings.length,
      verifiedQuotes: verifiedQuotes.length,
      rejectedQuotes: rejected.length,
      missingFields,
      unclearFields,
      confirmedFields,
      fieldsRequiringConfirmation: remainingFields,
    },
    unmappedFindings,
    readiness: {
      completeFields: confirmedFields,
      totalFields,
      remainingFields,
      percentage: totalFields ? Math.round((confirmedFields / totalFields) * 100) : 0,
      status: remainingFields === 0 && totalFields > 0 ? 'READY_FOR_REVIEW' : 'NEEDS_CLARIFICATION',
    },
  };
}

module.exports = { analyzeText };
