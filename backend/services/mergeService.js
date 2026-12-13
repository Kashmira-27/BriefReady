const { analyzeText } = require('./textAnalyzer');

const OPTIONS = {
  deliverable: ['website', 'mobile app', 'web app', 'logo', 'dashboard', 'chatbot', 'other'],
  design: ['minimal', 'corporate', 'bold', 'playful', 'modern', 'clean', 'other'],
  content: ['client will provide', 'team will write', 'shared responsibility', 'other'],
  domain_hosting: ['client will provide', 'team will provide', 'not required', 'other'],
  revisions: ['1', '2', '3', 'unlimited', 'other'],
};
const VALID_TYPES = new Set(['option', 'date', 'amount', 'text', 'unsure']);
const ERROR = (code, message) => Object.assign(new Error(message), { status: 400, code });

function parseAmount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value)}`;
}

function validFutureDate(value, now = new Date()) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return false;
  // Date-only values are compared as calendar dates in UTC to avoid timezone drift.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T23:59:59.999Z`)
    : parsed;
  if (normalized.toISOString().slice(0, 10) !== (value.match(/^\d{4}-\d{2}-\d{2}$/) ? value : normalized.toISOString().slice(0, 10))) return false;
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
  return normalized.toISOString().slice(0, 10) > today;
}

function equivalent(field, left, right) {
  const a = String(left || '').trim().toLocaleLowerCase('en-US');
  const b = String(right || '').trim().toLocaleLowerCase('en-US');
  if (a === b) return true;
  if (field === 'budget') {
    const currency = (value) => {
      if (/[€]|\bEUR\b/i.test(value)) return 'EUR';
      if (/[£]|\bGBP\b/i.test(value)) return 'GBP';
      if (/[$]|\bUSD\b/i.test(value)) return 'USD';
      if (/[₹]|\bINR\b|\b(?:rupees?|रुपये?|रुपया)\b/i.test(value)) return 'INR';
      return null;
    };
    const leftCurrency = currency(a);
    const rightCurrency = currency(b);
    if (leftCurrency && rightCurrency && leftCurrency !== rightCurrency) return false;
    const digits = (value) => value.replace(/[^\d.]/g, '');
    return digits(a) !== '' && digits(a) === digits(b);
  }
  return false;
}

function validateAnswer(answer, availableFields) {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) throw ERROR('INVALID_ANSWER', 'Each answer must be an object.');
  const { field, type, value } = answer;
  if (typeof field !== 'string' || !availableFields.includes(field)) throw ERROR('UNKNOWN_FIELD', 'An answer contains an unknown or unavailable field.');
  if (!VALID_TYPES.has(type)) throw ERROR('INVALID_ANSWER_TYPE', 'Answer type must be option, date, amount, text, or unsure.');
  if (type === 'unsure') return { field, type, value: typeof value === 'string' && value.trim() ? value.trim() : 'Not sure', label: 'UNCLEAR', text: 'To be confirmed' };
  if (type === 'option') {
    if (typeof value !== 'string') throw ERROR('INVALID_OPTION', 'Option answers must be one of the allowed choices for that field.');
    const allowed = OPTIONS[field] || [];
    const selected = allowed.find((item) => item.toLowerCase() === value.trim().toLowerCase());
    if (!selected) throw ERROR('INVALID_OPTION', 'Option answers must be one of the allowed choices for that field.');
    return { field, type, value: selected, label: 'CONFIRMED', text: selected };
  }
  if (type === 'date') {
    if (!validFutureDate(value)) throw ERROR('INVALID_DATE', 'Date answers must be a valid future date.');
    return { field, type, value, label: 'CONFIRMED', text: value };
  }
  if (type === 'amount') {
    const amount = parseAmount(value);
    if (!amount) throw ERROR('INVALID_AMOUNT', 'Amount answers must be a positive number in Indian rupees.');
    return { field, type, value, label: 'CONFIRMED', text: amount };
  }
  if (typeof value !== 'string' || !value.trim()) throw ERROR('INVALID_TEXT_ANSWER', 'Text answers must contain non-empty text.');
  const own = value.trim();
  if (field === 'company_name') return { field, type, value: own, label: 'CONFIRMED', text: own };
  const result = analyzeText(own);
  const matched = result.analysis.confirmed.find((item) => item.field === field);
  if (matched) return { field, type, value: own, label: 'CONFIRMED', text: matched.text };
  const unclear = result.analysis.unclear.find((item) => item.field === field);
  return { field, type, value: own, label: 'UNCLEAR', text: unclear?.text || own };
}

function mergeAnswers(requestText, answers) {
  const base = analyzeText(requestText);
  if (!answers.length) return base;
  const availableFields = base.checklist.map((item) => item.key);
  const normalized = answers.map((answer) => validateAnswer(answer, availableFields));
  if (new Set(normalized.map((answer) => answer.field)).size !== normalized.length) {
    throw ERROR('DUPLICATE_FIELD', 'Submit only one answer for each field.');
  }
  const findings = [];
  const replaceFields = [];

  for (const answer of normalized) {
    const existing = base.checklist.find((item) => item.key === answer.field);
    const conflict = existing?.status === 'CONFIRMED' && !equivalent(answer.field, existing.value, answer.text);
    const label = conflict ? 'UNCLEAR' : answer.label;
    const text = conflict ? 'Conflicting values' : answer.text;
    const quote = String(answer.value);
    findings.push({
      label,
      text,
      quote,
      start: null,
      end: null,
      category: answer.field,
      subType: answer.field === 'deadline' ? 'deadline' : null,
      field: answer.field,
      source: 'client',
      verified: false,
    });
    replaceFields.push(answer.field);
  }
  return analyzeText(requestText, { additionalFindings: findings, replaceFields });
}

module.exports = { mergeAnswers, validateAnswer, validFutureDate, OPTIONS };
