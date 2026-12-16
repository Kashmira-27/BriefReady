export const ALLOWED_FIELDS = [
  'deadline',
  'budget',
  'pages',
  'features',
  'content',
  'design',
  'revisions',
  'definition_of_done',
  'domain_hosting',
  'company_name',
  'usage',
  'file_formats',
  'concepts',
];

export const ALLOWED_TYPES = ['website', 'logo', 'generic'];
export const ALLOWED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

const ALLOWED_FIELDS_SET = new Set(ALLOWED_FIELDS);
const ALLOWED_TYPES_SET = new Set(ALLOWED_TYPES);
const ALLOWED_CURRENCIES_SET = new Set(ALLOWED_CURRENCIES);
const ANSWER_TYPES = new Set(['option', 'date', 'amount', 'text', 'unsure']);
const MAX_LINK_FIELDS = 12;
const MAX_LINK_LENGTH = 2000;
const MAX_ANSWERS = 20;
const MAX_AMOUNT = 100000000;

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function encodeBase64Url(text) {
  const bytes = encoder.encode(text);
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(payload) {
  if (typeof payload !== 'string' || payload === '') {
    throw new Error('The code is empty or invalid.');
  }
  if (!/^[A-Za-z0-9_-]*={0,2}$/.test(payload)) {
    throw new Error('The code contains characters that are not allowed.');
  }
  const core = payload.replace(/=+$/, '');
  if (core === '' || core.length % 4 === 1) {
    throw new Error('The code is not valid base64url.');
  }
  if (payload.includes('=') && payload.length % 4 !== 0) {
    throw new Error('The code is not valid base64url.');
  }
  const padded = core + '='.repeat((4 - (core.length % 4)) % 4);
  const standard = padded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(standard);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return decoder.decode(bytes);
}

function cleanFields(fields) {
  if (!Array.isArray(fields)) return [];
  const seen = new Set();
  const cleaned = [];
  for (const field of fields) {
    if (typeof field !== 'string') continue;
    if (!ALLOWED_FIELDS_SET.has(field)) continue;
    if (seen.has(field)) continue;
    seen.add(field);
    cleaned.push(field);
    if (cleaned.length >= MAX_LINK_FIELDS) break;
  }
  return cleaned;
}

export function encodeLink(input) {
  const type = input && typeof input === 'object' ? input.type : undefined;
  if (!ALLOWED_TYPES_SET.has(type)) {
    throw new Error(`Invalid link type. It must be one of: ${ALLOWED_TYPES.join(', ')}.`);
  }
  const fields = cleanFields(input.fields);
  if (fields.length === 0) {
    throw new Error('At least one valid field is required to create a link.');
  }
  const payload = { v: 1, type, fields };
  if (typeof input.currency === 'string') {
    const cur = input.currency.trim().toUpperCase();
    if (ALLOWED_CURRENCIES_SET.has(cur)) payload.currency = cur;
  }
  const json = JSON.stringify(payload);
  return `#/reply?d=${encodeBase64Url(json)}`;
}

export function decodeLink(hash) {
  try {
    if (typeof hash !== 'string' || hash === '') {
      return { ok: false, reason: 'The link is empty or invalid.' };
    }
    if (hash.length > MAX_LINK_LENGTH) {
      return { ok: false, reason: 'The link is too long.' };
    }
    let payload;
    if (hash.startsWith('#/reply?d=')) {
      payload = hash.slice('#/reply?d='.length);
    } else if (hash.startsWith('/reply?d=')) {
      payload = hash.slice('/reply?d='.length);
    } else if (hash.startsWith('reply?d=')) {
      payload = hash.slice('reply?d='.length);
    } else {
      return { ok: false, reason: 'The link does not start with #/reply?d=.' };
    }

    const text = decodeBase64Url(payload);
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return { ok: false, reason: 'The link contents are not valid JSON.' };
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, reason: 'The link contents are invalid.' };
    }
    if (data.v !== 1) {
      return { ok: false, reason: 'The link version is not supported.' };
    }
    if (!ALLOWED_TYPES_SET.has(data.type)) {
      return { ok: false, reason: 'The link type is not allowed.' };
    }
    const fields = cleanFields(data.fields);
    if (fields.length === 0) {
      return { ok: false, reason: 'The link has no valid questions.' };
    }
    const result = { ok: true, type: data.type, fields };
    if (typeof data.currency === 'string') {
      const cur = data.currency.trim().toUpperCase();
      if (ALLOWED_CURRENCIES_SET.has(cur)) result.currency = cur;
    }
    return result;
  } catch (err) {
    return { ok: false, reason: err && err.message ? String(err.message) : 'The link is invalid.' };
  }
}

function hasControlCharacters(text) {
  return /[\u0000-\u001f\u007f-\u009f]/.test(text);
}

function normalizeTextAnswerValue(value) {
  return value.replace(/[\r\n\t]+/g, ' ').trim();
}

function isRealCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1];
}

export function validateAnswers(answers) {
  if (!Array.isArray(answers) || answers.length < 1 || answers.length > MAX_ANSWERS) {
    return { ok: false, reason: 'Answers must be a list of 1 to 20 items.' };
  }

  const seen = new Set();
  const cleaned = [];

  for (const answer of answers) {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
      return { ok: false, reason: 'Each answer must be an object with field, type, and value.' };
    }
    const { field, type, value } = answer;
    if (typeof field !== 'string' || !ALLOWED_FIELDS_SET.has(field)) {
      return { ok: false, reason: 'An answer has a field that is not allowed.' };
    }
    if (seen.has(field)) {
      return { ok: false, reason: 'Each question can be answered only once.' };
    }
    seen.add(field);

    if (typeof type !== 'string' || !ANSWER_TYPES.has(type)) {
      return { ok: false, reason: 'An answer has a type that is not allowed.' };
    }

    if (type === 'option' || type === 'text') {
      if (typeof value !== 'string') {
        return { ok: false, reason: 'Text and option answers must be text.' };
      }
      const trimmed = normalizeTextAnswerValue(value);
      if (trimmed.length < 1 || trimmed.length > 500 || hasControlCharacters(trimmed)) {
        return { ok: false, reason: 'Text answers must be 1 to 500 characters without control characters.' };
      }
      cleaned.push({ field, type, value: trimmed });
    } else if (type === 'date') {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !isRealCalendarDate(value)) {
        return { ok: false, reason: 'Date answers must be a real date in YYYY-MM-DD format.' };
      }
      cleaned.push({ field, type, value });
    } else if (type === 'amount') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > MAX_AMOUNT) {
        return { ok: false, reason: 'Amount answers must be above zero.' };
      }
      const cleanedAmount = { field, type, value };
      if (answer.currency !== undefined) {
        if (typeof answer.currency !== 'string' || !ALLOWED_CURRENCIES_SET.has(answer.currency.trim().toUpperCase())) {
          return { ok: false, reason: 'Amount currency must be INR, USD, EUR, or GBP.' };
        }
        cleanedAmount.currency = answer.currency.trim().toUpperCase();
      }
      cleaned.push(cleanedAmount);
    } else if (type === 'unsure') {
      if (value !== undefined && value !== null && typeof value !== 'string') {
        return { ok: false, reason: 'Unsure answers must not have a value.' };
      }
      cleaned.push({ field, type, value: '' });
    }
  }

  return { ok: true, answers: cleaned };
}

export function encodeReply(answers) {
  const result = validateAnswers(answers);
  if (!result.ok) {
    throw new Error(`Invalid answers: ${result.reason}`);
  }
  const json = JSON.stringify({ v: 1, answers: result.answers });
  return `BR1.${encodeBase64Url(json)}`;
}

export function decodeReply(code) {
  try {
    if (typeof code !== 'string') {
      return { ok: false, reason: 'The reply code is empty or invalid.' };
    }
    const cleanedCode = code.replace(/\s+/g, '');
    if (!cleanedCode.startsWith('BR1.')) {
      return { ok: false, reason: 'The reply code must start with BR1.' };
    }
    const payload = cleanedCode.slice('BR1.'.length);
    const text = decodeBase64Url(payload);
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return { ok: false, reason: 'The reply code contents are not valid JSON.' };
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, reason: 'The reply code contents are invalid.' };
    }
    if (data.v !== 1) {
      return { ok: false, reason: 'The reply code version is not supported.' };
    }
    const result = validateAnswers(data.answers);
    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }
    return { ok: true, answers: result.answers };
  } catch (err) {
    return { ok: false, reason: err && err.message ? String(err.message) : 'The reply code is invalid.' };
  }
}
