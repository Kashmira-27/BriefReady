const { classifyRequest, FIELD_LABELS } = require('./classificationEngine');
const { verifyFindings } = require('./quoteVerifier');
const { generateBrief } = require('./briefGenerator');
const { generateQuestions } = require('./questionGenerator');
const { detectVagueWords } = require('./vagueWordDetector');
const { analyzeLocalizedText } = require('./languageProcessor');

const SINGLE_VALUED_FIELDS = ['deadline', 'pages', 'budget'];
const CORRECTION_CUE_RE = /\b(?:actually|no\s+wait|i\s+meant|change\s+it\s+to|scratch\s+that|nahi|nahin|nako|sorry)\b|नहीं|नाही|नको|सॉरी/iu;
const MONTH_NUMBER = {
  january: 1, jan: 1, 'जनवरी': 1, 'जानेवारी': 1,
  february: 2, feb: 2, 'फरवरी': 2, 'फेब्रुवारी': 2,
  march: 3, mar: 3, 'मार्च': 3,
  april: 4, apr: 4, 'अप्रैल': 4, 'एप्रिल': 4,
  may: 5, 'मई': 5, 'मे': 5,
  june: 6, jun: 6, 'जून': 6,
  july: 7, jul: 7, 'जुलाई': 7, 'जुलै': 7,
  august: 8, aug: 8, 'अगस्त': 8, 'ऑगस्ट': 8,
  september: 9, sept: 9, sep: 9, 'सितंबर': 9, 'सितम्बर': 9, 'सप्टेंबर': 9,
  october: 10, oct: 10, 'अक्टूबर': 10, 'ऑक्टोबर': 10,
  november: 11, nov: 11, 'नवंबर': 11, 'नवम्बर': 11, 'नोव्हेंबर': 11,
  december: 12, dec: 12, 'दिसंबर': 12, 'दिसम्बर': 12, 'डिसेंबर': 12,
};
const PAGE_NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'पाच': 5,
  'छह': 6, 'सहा': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'नऊ': 9, 'दस': 10, 'दहा': 10,
};

function asciiDigits(value) {
  const devanagariDigits = '०१२३४५६७८९';
  return String(value || '').replace(/[०-९]/g, (digit) => String(devanagariDigits.indexOf(digit)));
}

function exactValueKey(field, item) {
  const lower = asciiDigits(item.quote || item.text || '').toLowerCase();
  if (field === 'deadline') {
    const iso = lower.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if (iso) return `d:${iso[1]}-${Number(iso[2])}-${Number(iso[3])}`;
    const slash = lower.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/);
    if (slash) return `d:${Number(slash[1])}/${Number(slash[2])}/${slash[3]}`;
    const numbers = [...lower.matchAll(/\d+/g)].map((m) => m[0]);
    const day = numbers.find((n) => n.length <= 2);
    const year = numbers.find((n) => n.length === 4);
    for (const [name, month] of Object.entries(MONTH_NUMBER)) {
      if (lower.includes(name)) {
        return day ? `d:${month}-${Number(day)}${year ? `-${year}` : ''}` : null;
      }
    }
    return null;
  }
  if (field === 'pages') {
    const pageSource = asciiDigits(item.text || item.quote || '').toLowerCase();
    const range = pageSource.match(/(\d+)\s*(?:[-–—−]|to)\s*(\d+)/);
    if (range) return `p:${range[1]}-${range[2]}`;
    const digit = pageSource.match(/\d+\+?/);
    if (digit) return `p:${digit[0]}`;
    if (/\bsingle\b/.test(pageSource)) return 'p:1';
    if (/\bmulti\b/.test(pageSource)) return 'p:multi';
    for (const [word, num] of Object.entries(PAGE_NUMBER_WORDS)) {
      const found = /^[a-z]+$/.test(word) ? new RegExp(`\\b${word}\\b`).test(pageSource) : pageSource.includes(word);
      if (found) return `p:${num}`;
    }
    return null;
  }
  if (field === 'budget') {
    const matches = [...lower.matchAll(/\d[\d,]*(?:\.\d+)?/g)];
    if (!matches.length) return null;
    const amountOf = (match) => {
      let amount = Number.parseFloat(match[0].replace(/,/g, ''));
      const suffix = lower.slice(match.index + match[0].length, match.index + match[0].length + 10);
      if (/^\s*(?:k\b|lakh|lakhs)/.test(suffix)) amount *= suffix.includes('lakh') ? 100000 : 1000;
      return amount;
    };
    let currency = '';
    if (/€|\beur\b/.test(lower)) currency = 'EUR';
    else if (/£|\bgbp\b/.test(lower)) currency = 'GBP';
    else if (/\$|\busd\b/.test(lower)) currency = 'USD';
    else if (/₹|\binr\b|\brs\.?\b|rupees?|रुपये|रुपया/.test(lower)) currency = 'INR';
    if (matches.length > 1) {
      const between = lower.slice(matches[0].index + matches[0][0].length, matches[1].index);
      if (/^\s*(?:[-–—−]|to)\s*(?:[$₹€£]|usd|inr|eur|gbp|rs\.?)?\s*$/.test(between)) {
        return `b:${currency}:${amountOf(matches[0])}-${amountOf(matches[1])}`;
      }
    }
    return `b:${currency}:${amountOf(matches[0])}`;
  }
  return null;
}

function conflictTextFor(field) {
  return field === 'deadline' ? 'Conflicting dates: confirm which one' : 'Conflicting values: confirm which one';
}

function resolveSingleValuedConflicts(originalText, findings) {
  const conflictFields = new Set();
  const drop = new Set();
  const replacements = new Map();
  for (const field of SINGLE_VALUED_FIELDS) {
    const candidates = findings
      .filter((item) => item.field === field
        && (item.label === 'CONFIRMED' || item.label === 'UNCLEAR')
        && typeof item.start === 'number' && typeof item.end === 'number')
      .map((item) => ({ item, key: exactValueKey(field, item) }))
      .filter((candidate) => candidate.key !== null)
      .sort((a, b) => a.item.start - b.item.start);
    if (candidates.length < 2) continue;
    const distinct = new Set(candidates.map((candidate) => candidate.key));
    let cueConflict = false;
    for (let i = 1; i < candidates.length; i += 1) {
      const between = originalText.slice(candidates[i - 1].item.end, candidates[i].item.start);
      if (CORRECTION_CUE_RE.test(between)
        && String(candidates[i].item.quote || '').toLowerCase() !== String(candidates[i - 1].item.quote || '').toLowerCase()) {
        cueConflict = true;
      }
    }
    if (distinct.size > 1 || cueConflict) {
      conflictFields.add(field);
      for (const candidate of candidates) {
        replacements.set(candidate.item, { ...candidate.item, label: 'UNCLEAR', text: conflictTextFor(field) });
      }
    } else {
      let keptConfirmed = false;
      for (const candidate of candidates) {
        if (candidate.item.label !== 'CONFIRMED') continue;
        if (keptConfirmed) drop.add(candidate.item);
        else keptConfirmed = true;
      }
    }
  }
  return {
    findings: findings.filter((item) => !drop.has(item)).map((item) => replacements.get(item) || item),
    conflictFields,
  };
}

function analyzeText(originalText, { additionalFindings = [], replaceFields = [] } = {}) {
  const classified = classifyRequest(originalText);
  const replaced = new Set(replaceFields);
  const findings = classified.findings
    .filter((item) => !item.field || !replaced.has(item.field))
    .concat(additionalFindings);
  const { type, fields } = classified;
  const verified = verifyFindings(originalText, findings);
  const rejected = verified.rejected;
  const resolved = resolveSingleValuedConflicts(originalText, verified.accepted);
  const accepted = resolved.findings;
  const conflictFields = resolved.conflictFields;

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


  // Safety net: report any Confirmed or Unclear finding that does not map to a checklist field
  const fieldSet = new Set(fields);
  const unmappedFindings = accepted
    .filter((item) => (item.label === 'CONFIRMED' || item.label === 'UNCLEAR') && (!item.field || !fieldSet.has(item.field)))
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
  if (conflictFields.has('deadline')) brief.deadline = conflictTextFor('deadline');
  if (conflictFields.has('budget')) brief.budget = conflictTextFor('budget');
  if (conflictFields.has('pages')) brief.numberOfPages = conflictTextFor('pages');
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
