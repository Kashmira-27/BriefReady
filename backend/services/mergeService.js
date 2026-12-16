const { analyzeText } = require('./textAnalyzer');
const { detectVagueWords } = require('./vagueWordDetector');

const OPTIONS = {
  deliverable: ['website', 'mobile app', 'web app', 'logo', 'dashboard', 'chatbot'],
  design: ['minimal', 'corporate', 'bold', 'playful', 'modern', 'clean'],
  content: ['client will provide', 'team will write', 'shared responsibility'],
  domain_hosting: ['client will provide', 'team will provide', 'not required'],
  revisions: ['1', '2', '3', 'unlimited'],
};

const ALLOWED_TYPES_BY_FIELD = {
  deadline: new Set(['date', 'text', 'unsure']),
  budget: new Set(['amount', 'text', 'unsure']),
  deliverable: new Set(['option', 'text', 'unsure']),
  design: new Set(['option', 'text', 'unsure']),
  content: new Set(['option', 'text', 'unsure']),
  domain_hosting: new Set(['option', 'text', 'unsure']),
  revisions: new Set(['option', 'text', 'unsure']),
};
const DEFAULT_ALLOWED_TYPES = new Set(['text', 'unsure']);

const VALID_TYPES = new Set(['option', 'date', 'amount', 'text', 'unsure']);
const MAX_ANSWERS = 20;
const MAX_AMOUNT = 100000000;
const MAX_TEXT_LENGTH = 500;
const ERROR = (code, message) => Object.assign(new Error(message), { status: 400, code });

const VAGUE_OR_HEDGED_TEXT_RE = /\b(?:maybe|perhaps|possibly|probably|might|not\s+sure|unsure|tbd|to\s+be\s+confirmed|don'?t\s+know|dont\s+know|undecided|not\s+decided|flexible|pending|unknown|asap|soon|later|quick(?:ly)?|modern|nice|simple|clean|attractive|beautiful|sleek|trendy|cool|awesome|amazing|great|best|fancy|elegant|catchy|unique|creative|premium|professional|jaldi|fatafat|turant|shayad|kadachit|kadhachit|pata\s+nahi|ho\s+sakta\s+hai|lavkar|chhan|achha|accha|acha|sundar|mast)\b/i;
const DEVANAGARI_VAGUE_TEXT_RE = /(?:शायद|पता\s*नहीं|कदाचित|माहित\s*नाही|जल्दी|लवकर|मॉडर्न|आधुनिक|सुंदर|छान|ठरलेले\s*नाही|तय\s*नहीं)/u;
const PAGE_NUMBER_WORDS_RE = /^(?:(?:about|total|around)\s+)?(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|एक|दो|तीन|चार|पांच|पाँच|पाच|छह|सहा|सात|आठ|नौ|नऊ|दस|दहा|\d+[०-९]*|[०-९]+)(?:\s*(?:-|to)\s*(?:\d+|[०-९]+))?(?:\s*\+?\s*(?:pages?|पेज|पृष्ठ|पाने|पानांची|पानांचे))?$/iu;

const CURRENCY_FORMATS = {
  INR: { symbol: '₹', locale: 'en-IN' },
  USD: { symbol: '$', locale: 'en-US' },
  EUR: { symbol: '€', locale: 'en-US' },
  GBP: { symbol: '£', locale: 'en-US' },
};

function parseAmount(value, currency = 'INR') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > MAX_AMOUNT) return null;
  const spec = CURRENCY_FORMATS[currency];
  if (!spec) return null;
  return `${spec.symbol}${new Intl.NumberFormat(spec.locale, { maximumFractionDigits: 2 }).format(value)}`;
}

function validFutureDate(value, now = new Date()) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T23:59:59.999Z`);
  if (!Number.isFinite(parsed.getTime())) return false;
  if (parsed.toISOString().slice(0, 10) !== value) return false;
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
  return value > today;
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

function isVagueOrHedgedText(own) {
  if (VAGUE_OR_HEDGED_TEXT_RE.test(own) || DEVANAGARI_VAGUE_TEXT_RE.test(own)) return true;
  if (detectVagueWords(own).length > 0) return true;
  return false;
}

function validateTextAnswer(field, own) {
  if (field === 'company_name') {
    return { field, type: 'text', value: own, label: 'CONFIRMED', text: own };
  }
  if (isVagueOrHedgedText(own)) {
    const analyzed = analyzeText(own);
    const unclear = analyzed.analysis.unclear.find((item) => item.field === field);
    return { field, type: 'text', value: own, label: 'UNCLEAR', text: unclear?.text || own };
  }
  if (field === 'pages') {
    if (PAGE_NUMBER_WORDS_RE.test(own)) {
      return { field, type: 'text', value: own, label: 'CONFIRMED', text: own };
    }
    const contextual = analyzeText(`website with ${own}`);
    const matchedPages = contextual.analysis.confirmed.find((item) => item.field === 'pages');
    if (matchedPages) {
      return { field, type: 'text', value: own, label: 'CONFIRMED', text: own };
    }
  }
  const result = analyzeText(own);
  const unclear = result.analysis.unclear.find((item) => item.field === field) || result.analysis.unclear[0];
  if (unclear && result.analysis.confirmed.every((item) => item.field !== field)) {
    return { field, type: 'text', value: own, label: 'UNCLEAR', text: unclear.text || own };
  }
  const matched = result.analysis.confirmed.find((item) => item.field === field);
  return { field, type: 'text', value: own, label: 'CONFIRMED', text: matched ? matched.text : own };
}

function validateAnswer(answer, availableFields) {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) throw ERROR('INVALID_ANSWER', 'Each answer must be an object.');
  const { field, type, value } = answer;
  if (typeof field !== 'string' || !availableFields.includes(field)) throw ERROR('UNKNOWN_FIELD', 'An answer contains an unknown or unavailable field.');
  if (!VALID_TYPES.has(type)) throw ERROR('INVALID_ANSWER_TYPE', 'Answer type must be option, date, amount, text, or unsure.');

  const allowedTypes = ALLOWED_TYPES_BY_FIELD[field] || DEFAULT_ALLOWED_TYPES;
  if (!allowedTypes.has(type)) {
    throw ERROR('INVALID_ANSWER_TYPE', 'That answer type is not allowed for this field.');
  }

  if (type === 'unsure') return { field, type, value: typeof value === 'string' && value.trim() ? value.trim() : 'Not sure', label: 'UNCLEAR', text: 'To be confirmed' };
  if (type === 'option') {
    if (typeof value !== 'string') throw ERROR('INVALID_OPTION', 'Option answers must be one of the allowed choices for that field.');
    const allowed = OPTIONS[field] || [];
    const selected = allowed.find((item) => item.toLowerCase() === value.trim().toLowerCase());
    if (!selected) throw ERROR('INVALID_OPTION', 'Option answers must be one of the allowed choices for that field.');
    return { field, type, value: selected, label: 'CONFIRMED', text: selected };
  }
  if (type === 'date') {
    if (!validFutureDate(value)) throw ERROR('INVALID_DATE', 'Date answers must be a valid future date in YYYY-MM-DD format.');
    return { field, type, value, label: 'CONFIRMED', text: value };
  }
  if (type === 'amount') {
    const rawCurrency = answer.currency === undefined ? 'INR' : answer.currency;
    if (typeof rawCurrency !== 'string' || !CURRENCY_FORMATS[rawCurrency.trim().toUpperCase()]) {
      throw ERROR('INVALID_AMOUNT', 'Currency must be INR, USD, EUR, or GBP.');
    }
    const currency = rawCurrency.trim().toUpperCase();
    const amount = parseAmount(value, currency);
    if (!amount) throw ERROR('INVALID_AMOUNT', `Amount answers must be a positive number up to ${MAX_AMOUNT.toLocaleString('en-US')}.`);
    return { field, type, value, label: 'CONFIRMED', text: amount };
  }
  if (typeof value !== 'string' || !value.trim()) throw ERROR('INVALID_TEXT_ANSWER', 'Text answers must contain non-empty text.');
  const own = value.trim();
  if (own.length > MAX_TEXT_LENGTH) {
    throw ERROR('INVALID_TEXT_ANSWER', `Text answers must be ${MAX_TEXT_LENGTH} characters or fewer.`);
  }
  return validateTextAnswer(field, own);
}

function mergeAnswers(requestText, answers) {
  if (!Array.isArray(answers)) {
    throw ERROR('INVALID_ANSWERS', 'Answers must be an array.');
  }
  if (answers.length > MAX_ANSWERS) {
    throw ERROR('INVALID_ANSWERS', `Submit at most ${MAX_ANSWERS} answers at a time.`);
  }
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

module.exports = { mergeAnswers, validateAnswer, validFutureDate, OPTIONS, ALLOWED_TYPES_BY_FIELD };
