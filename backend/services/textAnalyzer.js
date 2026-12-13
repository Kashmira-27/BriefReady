const { classifyRequest, FIELD_LABELS } = require('./classificationEngine');
const { verifyFindings } = require('./quoteVerifier');
const { generateBrief } = require('./briefGenerator');
const { generateQuestions } = require('./questionGenerator');
const { detectVagueWords } = require('./vagueWordDetector');
const { analyzeLocalizedText } = require('./languageProcessor');

function analyzeText(originalText, { additionalFindings = [], replaceFields = [] } = {}) {
  const classified = classifyRequest(originalText);
  const replaced = new Set(replaceFields);
  const findings = classified.findings
    .filter((item) => !item.field || !replaced.has(item.field))
    .concat(additionalFindings);
  const { type, fields } = classified;
  const { accepted, rejected } = verifyFindings(originalText, findings);

  const confirmed = accepted.filter((item) => item.label === 'CONFIRMED');
  const unclear = accepted.filter((item) => item.label === 'UNCLEAR');
  const missing = accepted.filter((item) => item.label === 'MISSING');
  const excluded = accepted.filter((item) => item.label === 'EXCLUDED');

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
      fieldStatus[item.field] = { status: 'UNCLEAR', value: item.text === 'Conflicting values' ? item.text : 'To be confirmed' };
    }
  }

  // Conflicting values: two different confirmed findings for deadline, budget, or pages → UNCLEAR
  for (const field of ['deadline', 'budget', 'pages']) {
    const items = accepted.filter((item) => item.label === 'CONFIRMED' && item.field === field);
    if (items.length > 1) {
      const uniqueValues = new Set(items.map((item) => item.text.toLowerCase()));
      if (uniqueValues.size > 1 && fieldStatus[field]) {
        fieldStatus[field] = { status: 'UNCLEAR', value: 'To be confirmed' };
      }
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
  // Exclusions are recorded for the brief, never used as question-generation context.
  const questions = generateQuestions(accepted.filter((item) => item.label !== 'EXCLUDED'), type, checklist);
  const localized = analyzeLocalizedText(originalText);
  const vagueWords = [...detectVagueWords(originalText), ...localized.vagueWords]
    .sort((a, b) => a.start - b.start)
    .filter((item, index, list) => list.findIndex((other) => other.start === item.start && other.end === item.end) === index);

  return {
    success: true, originalText, language: localized.language,
    analysis: { confirmed, unclear, missing, excluded },
    verifiedQuotes,
    rejectedQuotes: rejected,
    checklist,
    brief,
    questions,
    vagueWords,
    trustPanel: {
      // Count quoted points present in the request, not synthetic MISSING rows.
      totalExtractedFindings: verifiedQuotes.length,
      verifiedQuotes: verifiedQuotes.length,
      excludedItems: excluded.length,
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
