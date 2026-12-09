const { detectVagueWords } = require('./vagueWordDetector');
const { normalizeWithMap } = require('../utils/normalizer');

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10,
};

const TYPE_FIELDS = {
  website: ['deliverable', 'pages', 'features', 'content', 'design', 'deadline', 'budget', 'revisions', 'definition_of_done', 'domain_hosting'],
  logo: ['deliverable', 'company_name', 'usage', 'file_formats', 'concepts', 'design', 'deadline', 'budget', 'revisions'],
  generic: ['deliverable', 'features', 'content', 'design', 'deadline', 'budget', 'revisions', 'definition_of_done'],
};

const FIELD_LABELS = {
  deliverable: 'Deliverable',
  pages: 'Number of pages',
  features: 'Features',
  content: 'Content',
  design: 'Design requirements',
  deadline: 'Deadline',
  budget: 'Budget',
  revisions: 'Revision rounds',
  definition_of_done: 'Definition of done',
  domain_hosting: 'Domain and hosting',
  company_name: 'Company name',
  usage: 'Usage',
  file_formats: 'File formats',
  concepts: 'Concepts',
};

// Informal / casual request phrases, kept as data (word lists) rather than hard-coded logic.
// Each phrase is matched case-insensitively with word boundaries; the matched slice is the exact client quote.
const FEATURE_PHRASES = [
  'see menu', 'view menu', 'book tables', 'table booking', 'book appointments', 'menu page',
  'contact form', 'order online', 'see menu and book tables',
];

const VAGUE_DEADLINE_PHRASES = [
  'end of january', 'end of february', 'end of march', 'end of april', 'end of may', 'end of june',
  'end of july', 'end of august', 'end of september', 'end of october', 'end of november', 'end of december',
  'mid january', 'mid february', 'mid march', 'mid april', 'mid may', 'mid june', 'mid july', 'mid august',
  'mid september', 'mid october', 'mid november', 'mid december',
  'start of january', 'start of february', 'start of march', 'start of april', 'start of may', 'start of june',
  'start of july', 'start of august', 'start of september', 'start of october', 'start of november', 'start of december',
  'this month', 'next month', 'next week', 'by diwali', 'by christmas'
];

const VAGUE_BUDGET_PHRASES = [
  'budget not decided', 'budget not decided yet', 'budget is flexible', 'flexible budget',
  'not sure about the budget', 'tight budget'
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function phraseMatches(text, phrases, category, field, subType) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const seenQuotes = new Set();
  for (const phrase of phrases) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi');
    for (const m of findAll(normalized, re)) {
      const spanKey = `${category}:${m.quote}:${m.start}:${m.end}`;
      if (seenQuotes.has(spanKey)) continue;
      seenQuotes.add(spanKey);
      findings.push({
        label: category === 'feature' || category === 'content' ? 'CONFIRMED' : 'UNCLEAR',
        text: m.quote, quote: m.quote, start: m.start, end: m.end,
        category, subType, field, source: 'rules', verified: false,
      });
    }
  }
  return findings;
}

function extractInformalFeatures(text) {
  return phraseMatches(text, FEATURE_PHRASES, 'feature', 'features', null);
}

function extractInformalContent(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  // "I can share/send/provide ... logo/photos/text/images", "I'll share ...", "I will send ...", including lists like "logo and photos"
  const re = /\b(i'?ll|i\s+can|i\s+will|we'?ll|we\s+can|we\s+will)\s+(?:share|send|provide|give)\s+(?:the\s+)?(?:logo|photos?|images?|text|copy)(?:\s+(?:and|&|,)\s+(?:logo|photos?|images?|text|copy))*\b/gi;
  const seenQuotes = new Set();
  for (const m of findAll(normalized, re)) {
    const spanKey = `content:${m.quote}:${m.start}:${m.end}`;
    if (seenQuotes.has(spanKey)) continue;
    seenQuotes.add(spanKey);
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }
  return findings;
}

function extractInformalDeadline(text) {
  return phraseMatches(text, VAGUE_DEADLINE_PHRASES, 'vague_deadline', 'deadline', 'deadline');
}

function extractInformalBudget(text) {
  return phraseMatches(text, VAGUE_BUDGET_PHRASES, 'vague_budget', 'budget', null);
}

function detectType(text) {
  if (/\b(?:website|web\s*site|landing\s*page)\b/iu.test(text)) return 'website';
  if (/\bsite\b/iu.test(text)) return 'website';
  if (/\blogo\b/iu.test(text)) return 'logo';
  return 'generic';
}

function normalizeApostrophes(text) {
  return text.replace(/\u2019/g, "'").replace(/\u2018/g, "'");
}

// Trim a matched phrase at connector words or punctuation, max ~6 words
function trimDeliverablePhrase(phrase) {
  const connectorRe = /\b(?:with|by|before|and|or)\b|[,.!?;]/;
  const match = phrase.match(connectorRe);
  if (match) {
    const idx = phrase.indexOf(match[0]);
    return phrase.slice(0, idx).trimEnd();
  }
  const words = phrase.trim().split(/\s+/);
  if (words.length > 6) return words.slice(0, 6).join(' ');
  return phrase.trim();
}

function findAll(text, regex) {
  const results = [];
  regex.lastIndex = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    results.push({ quote: match[0], start: match.index, end: match.index + match[0].length });
  }
  return results;
}

function extractDeliverable(text, type) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // "website for my bakery", "website for my yoga studio"
  for (const m of findAll(normalized, /\b(?:website|site)\s+for\s+(?:my|our|the)\s+(?:\S+\s+){1,6}/gi)) {
    let phrase = trimDeliverablePhrase(m.quote);
    if (!phrase) continue;
    const start = m.start;
    const end = start + phrase.length;
    const quote = text.slice(start, end);
    findings.push({
      label: 'CONFIRMED', text: phrase, quote, start, end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // "a bakery website", "bakery website"
  for (const m of findAll(normalized, /\b(?:a\s+)?(?:bakery|restaurant|business|portfolio|company|personal|my|our|the)\s+(?:website|site)\b/gi)) {
    const phrase = m.quote.trim();
    const start = m.start;
    const end = start + phrase.length;
    const quote = text.slice(start, end);
    findings.push({
      label: 'CONFIRMED', text: phrase, quote, start, end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // "logo for my startup"
  for (const m of findAll(normalized, /\b(?:logo)\s+for\s+(?:my|our|the)\s+(?:\S+\s+){1,6}/gi)) {
    let phrase = trimDeliverablePhrase(m.quote);
    if (!phrase) continue;
    const start = m.start;
    const end = start + phrase.length;
    const quote = text.slice(start, end);
    findings.push({
      label: 'CONFIRMED', text: phrase, quote, start, end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // standalone "website", "site", "logo"
  if (type === 'website') {
    for (const m of findAll(normalized, /\b(?:website|site)\b/gi)) {
      if (findings.some((f) => m.start >= f.start && m.start < f.end)) continue;
      findings.push({
        label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
        category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
      });
    }
  } else if (type === 'logo') {
    for (const m of findAll(normalized, /\b(?:logo)\b/gi)) {
      if (findings.some((f) => m.start >= f.start && m.start < f.end)) continue;
      findings.push({
        label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
        category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
      });
    }
  }

  // Hinglish: "<determiner> <noun> ke liye ... website" → capture the whole phrase from the
  // determiner/noun through "website", e.g. "apni dukaan ke liye ek simple website"
  for (const noun of findAll(normalized, /\b(?:dukaan|dukan|shop|business|store)\b/gi)) {
    const rest = normalized.slice(noun.end);
    const websiteMatch = rest.match(/\bwebsite\b/iu);
    if (!websiteMatch) continue;
    const websiteEnd = noun.end + websiteMatch.index + websiteMatch[0].length;
    const before = normalized.slice(0, noun.start);
    const determinerMatch = before.match(/\b(?:apni|my|the|a|an|our|this|that|his|her)\s*$/iu);
    const start = determinerMatch ? determinerMatch.index : noun.start;
    const quote = text.slice(start, websiteEnd);
    findings.push({
      label: 'CONFIRMED', text: 'website for a shop', quote, start, end: websiteEnd,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractPages(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // "5 pages", "5-page"
  for (const m of findAll(normalized, /\b\d+\s*-?\s*pages?\b/gi)) {
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
    });
  }

  // "five pages" (word number)
  for (const [word, num] of Object.entries(NUMBER_WORDS)) {
    if (num === 0) continue;
    const re = new RegExp(`\\b${word}\\s+pages?\\b`, 'gi');
    for (const m of findAll(normalized, re)) {
      findings.push({
        label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
        category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
      });
    }
  }

  return findings;
}

function extractFeatures(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // "online order form"
  for (const m of findAll(normalized, /\b(?:online\s+)?order\s+form\b/gi)) {
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'feature', subType: 'order_form', field: 'features', source: 'rules', verified: false,
    });
  }

  // "online ordering", "shopping cart", "upi payments", "checkout", "booking"
  for (const m of findAll(normalized, /\b(?:online\s+ordering|shopping\s+cart|upi\s+payments?|checkout|booking|appointment\s+booking|contact\s+form|user\s+accounts?|chat|analytics|filters?)\b/gi)) {
    if (findings.some((f) => m.start < f.end && f.start < m.end)) continue;
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'feature', subType: null, field: 'features', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractContent(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // "I will provide the text and photos" → confirms content (mentions text)
  for (const m of findAll(normalized, /\b(?:i'?ll|i\s+will|we'?ll|we\s+will)\s+(?:send|provide|supply|give)\s+(?:you\s+)?(?:the\s+)?(?:(?:website|page)\s+)?(?:content|copy|text)(?:\s+and\s+photos?\b)?/gi)) {
    if (findings.some((f) => m.start < f.end && f.start < m.end)) continue;
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // "your team will write/create/provide the content/text" → confirms content
  for (const m of findAll(normalized, /\b(?:your\s+team|the\s+developer|you)\s+(?:will\s+)?(?:write|create|provide)\s+(?:the\s+)?(?:(?:website|page)\s+)?(?:content|copy|text)\b/gi)) {
    if (findings.some((f) => m.start < f.end && f.start < m.end)) continue;
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // "I'll send the photos" (photos only) → confirms content (client supplies images)
  for (const m of findAll(normalized, /\b(?:i'?ll|i\s+will|we'?ll|we\s+will)\s+(?:send|provide|supply|give)\s+(?:you\s+)?(?:the\s+)?(?:photos?|images?)\b/gi)) {
    if (findings.some((f) => m.start < f.end && f.start < m.end)) continue;
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractDeadline(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // Exact dates: "by 15 March", "on 15 March", "15 March 2027", "15/03/2027", "March 15"
  const exactDateRe = /\b(?:by|on)\s+(?:\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+\d{4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/gi;
  for (const m of findAll(normalized, exactDateRe)) {
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
    });
  }

  // "March 15" (month day, no preposition)
  for (const m of findAll(normalized, /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}\b/gi)) {
    if (findings.some((f) => m.start >= f.start && m.start < f.end)) continue;
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractVagueDeadline(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // Vague deadline words classified as deadline Unclear
  const vagueDeadlineRe = /\b(?:asap|soon|quickly|immediately|urgent(?:ly)?|jaldi|before\s+(?:Diwali|Christmas)|by\s+(?:the\s+)?end\s+of\s+(?:the\s+)?(?:month|week)|within\s+\d+\s+(?:days?|weeks?)|in\s+(?:a|one|two|three|\d+)\s+(?:weeks?|months?)|next\s+(?:week|month))\b/gi;
  const matches = findAll(normalized, vagueDeadlineRe);
  const seenWords = new Set();
  for (const m of matches) {
    const key = m.quote.toLowerCase();
    if (seenWords.has(key)) continue;
    seenWords.add(key);
    findings.push({
      label: 'UNCLEAR', text: `Deadline needs an exact date: ${m.quote}`, quote: m.quote, start: m.start, end: m.end,
      category: 'vague_deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractBudget(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  const budgetRe = /\b(?:budget|price|cost)\s*(?:of|is|:)?\s*(?:[$₹€£]\s?\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*(?:\.\d{1,2})?\s?(?:k|lakh|lakhs|USD|INR|EUR|GBP|dollars?|rupees?))\b/gi;
  for (const m of findAll(normalized, budgetRe)) {
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  const currencyRe = /\b(?:INR|USD|EUR|GBP)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi;
  for (const m of findAll(normalized, currencyRe)) {
    if (findings.some((f) => m.start >= f.start && m.start < f.end)) continue;
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  const symbolRe = /\b(?:\$|₹|€|£)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi;
  for (const m of findAll(normalized, symbolRe)) {
    if (findings.some((f) => m.start >= f.start && m.start < f.end)) continue;
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractRevisions(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  for (const m of findAll(normalized, /\b\d+\s+revision\s+rounds?\b/gi)) {
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'revisions', subType: 'revisions', field: 'revisions', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractDefinitionOfDone(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  for (const m of findAll(normalized, /\b(?:definition of done|acceptance criteria|success criteria)\b/gi)) {
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'definition_of_done', subType: 'definition_of_done', field: 'definition_of_done', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractDomainHosting(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  for (const m of findAll(normalized, /\b(?:domain|hosting)\b/gi)) {
    findings.push({
      label: 'CONFIRMED', text: m.quote, quote: m.quote, start: m.start, end: m.end,
      category: 'domain_hosting', subType: null, field: 'domain_hosting', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractStyle(text, type) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  const vague = detectVagueWords(normalized);
  const seenWords = new Set();
  for (const v of vague) {
    const word = v.word.toLowerCase();
    // Skip time words - they are handled by extractVagueDeadline
    if (['asap', 'soon', 'quickly', 'immediately', 'urgent', 'jaldi'].includes(word)) continue;
    if (seenWords.has(word)) continue;
    seenWords.add(word);
    findings.push({
      label: 'UNCLEAR', text: word, quote: v.quote, start: v.start, end: v.end,
      category: 'vague', subType: null, field: 'design', source: 'rules', verified: false,
    });
  }

  return findings;
}

function findOriginalQuote(originalText, normalizedText, normalizedQuote) {
  // Find the normalized quote in normalized text, then map back to original
  const source = normalizeWithMap(normalizedText);
  const needle = normalizeWithMap(normalizedQuote).normalized;
  if (!needle) return null;
  const index = source.normalized.indexOf(needle);
  if (index < 0) return null;
  const start = source.startMap[index];
  const end = source.endMap[index + needle.length - 1];
  return normalizedText.slice(start, end);
}

function classifyRequest(text) {
  const normalized = normalizeApostrophes(text);
  const type = detectType(text);
  const fields = TYPE_FIELDS[type];

  const allFindings = [
    ...extractDeliverable(text, type),
    ...extractPages(text),
    ...extractFeatures(text),
    ...extractContent(text),
    ...extractInformalFeatures(text),
    ...extractInformalContent(text),
    ...extractDeadline(text),
    ...extractBudget(text),
    ...extractRevisions(text),
    ...extractDefinitionOfDone(text),
    ...extractDomainHosting(text),
    ...extractVagueDeadline(text),
    ...extractInformalDeadline(text),
    ...extractInformalBudget(text),
    ...extractStyle(text, type),
  ];

  // Dedupe: same category + normalized phrase → keep first occurrence
  const seen = new Set();
  const deduped = [];
  for (const f of allFindings) {
    const key = `${f.category}:${normalizeApostrophes(f.text).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(f);
  }

  // Safeguard 1: same category + identical quote+offsets → keep the longer/more specific text
  const seenSpan = new Set();
  const spanDeduped = [];
  for (const f of deduped) {
    if (f.label === 'MISSING') { spanDeduped.push(f); continue; }
    const spanKey = `${f.category}:${f.quote}:${f.start}:${f.end}`;
    if (seenSpan.has(spanKey)) {
      const idx = spanDeduped.findIndex((g) => g.category === f.category && g.quote === f.quote && g.start === f.start && g.end === f.end);
      if (idx >= 0 && f.text.length > spanDeduped[idx].text.length) {
        spanDeduped[idx] = f;
      }
      continue;
    }
    seenSpan.add(spanKey);
    spanDeduped.push(f);
  }

  // Safeguard 2: same category, one span contained in another → keep the wider one
  const narrowed = [];
  for (const f of spanDeduped) {
    if (f.label === 'MISSING') { narrowed.push(f); continue; }
    const contained = spanDeduped.some((g) =>
      g !== f && g.label !== 'MISSING' && g.category === f.category &&
      typeof g.start === 'number' && typeof f.start === 'number' &&
      g.start <= f.start && f.end <= g.end &&
      (g.start < f.start || f.end < g.end)
    );
    if (!contained) narrowed.push(f);
  }

  // Determine which fields have confirmed or unclear findings
  const coveredFields = new Set();
  for (const f of narrowed) {
    if (f.label === 'CONFIRMED' || f.label === 'UNCLEAR') {
      coveredFields.add(f.field);
    }
  }

  // Add MISSING findings for fields not covered
  for (const field of fields) {
    if (coveredFields.has(field)) continue;
    narrowed.push({
      label: 'MISSING', text: FIELD_LABELS[field] || field, quote: null, start: null, end: null,
      category: 'missing', subType: null, field, source: 'rules', verified: false,
    });
  }

  return { findings: narrowed, type, fields };
}

module.exports = { classifyRequest, detectType, TYPE_FIELDS, FIELD_LABELS };
