const { detectVagueWords } = require('./vagueWordDetector');
const { normalizeWithMap, stripZeroWidthWithMap } = require('../utils/normalizer');
const { analyzeLocalizedText } = require('./languageProcessor');

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

const TYPE_FIELDS = {
  website: ['deliverable', 'pages', 'features', 'content', 'design', 'deadline', 'budget', 'revisions', 'definition_of_done', 'domain_hosting'],
  logo: ['deliverable', 'company_name', 'usage', 'file_formats', 'concepts', 'design', 'deadline', 'budget', 'revisions'],
  problem: ['company_name', 'offering', 'problems', 'deliverable', 'target_audience', 'deadline', 'budget', 'definition_of_done'],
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
  offering: 'Business / offering',
  problems: 'Problems / pain points',
  target_audience: 'Target audience',
};

// Informal / casual request phrases, kept as data (word lists) rather than hard-coded logic.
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
  'this month', 'next month', 'next week', 'by diwali', 'by christmas',
];

const VAGUE_BUDGET_PHRASES = [
  'budget not decided', 'budget not decided yet', 'budget is flexible', 'flexible budget',
  'not sure about the budget', 'not sure about budget', 'tight budget', 'low budget',
  'minimal budget', 'small budget', 'no fixed budget', 'budget is open', 'budget open',
  'budget tbd', 'depends on the quote', 'depends on quote', 'affordable', 'cheap',
];

const DELIVERABLE_NOUNS = [
  'e-?commerce\\s+website', 'e-?commerce\\s+site', 'e-?commerce\\s+store',
  'ecommerce\\s+website', 'ecommerce\\s+site', 'ecommerce\\s+store',
  'online\\s+store', 'online\\s+shop', 'shopify\\s+store', 'wordpress\\s+site',
  'website\\s+redesign', 'site\\s+redesign', 'app\\s+redesign',
  'landing\\s+page', 'web\\s*page', 'webpage', 'website', 'web\\s*site', 'site',
  'mobile\\s+app(?:lication)?', 'android\\s+app(?:lication)?', 'ios\\s+app(?:lication)?',
  'flutter\\s+app(?:lication)?', 'react\\s+native\\s+app(?:lication)?',
  'web\\s+app(?:lication)?', 'desktop\\s+app(?:lication)?', 'booking\\s+app(?:lication)?',
  'app(?:lication)?',
  'brand\\s+identity', 'logo',
  'admin\\s+panel', 'admin\\s+dashboard', 'dashboard',
  'web\\s+portal', 'client\\s+portal', 'portal',
  'platform', 'software', 'management\\s+system', 'booking\\s+system', 'inventory\\s+system',
  'system', 'tool', 'crm', 'erp', 'saas',
  'whatsapp\\s+bot', 'telegram\\s+bot', 'chatbot', 'bot',
  'python\\s+script', 'script', 'scraper', 'automation',
  'chrome\\s+extension', 'browser\\s+extension', 'extension', 'plugin',
  'api', 'backend',
  'portfolio', 'blog', 'newsletter',
  'ui\\/ux\\s+design', 'ui\\s+design', 'ux\\s+design', 'figma\\s+design', 'wireframes?', 'prototype',
  'brochure', 'poster', 'flyer', 'banner', 'pitch\\s+deck', 'presentation',
  'social\\s+media\\s+kit', 'packaging', 'illustration', 'video', 'animation',
];

const DELIVERABLE_MODIFIERS = [
  'e-?commerce', 'ecommerce', 'online', 'bakery', 'restaurant', 'cafe', 'business',
  'company', 'corporate', 'personal', 'portfolio', 'medical', 'clinic', 'dental',
  'school', 'college', 'education', 'real\\s+estate', 'travel', 'fitness', 'yoga',
  'salon', 'hotel', 'fashion', 'jewelry', 'food\\s+delivery', 'delivery', 'inventory',
  'booking', 'billing', 'invoice', 'analytics', 'hr', 'sales', 'social\\s+media',
  'event', 'wedding', 'custom', 'python', 'node', 'react', 'flutter', 'android',
  'ios', 'mobile', 'web', 'desktop', 'whatsapp', 'telegram', 'chrome', 'browser',
  'ai', 'ml', 'photography', 'agency', 'startup', 'saas',
];

const DELIVERABLE_NOUN_GROUP = `(?:${DELIVERABLE_NOUNS.join('|')})`;
const DELIVERABLE_MODIFIER_GROUP = `(?:${DELIVERABLE_MODIFIERS.join('|')})`;

const NON_DELIVERABLE_STOP_WORDS = new Set([
  'something', 'anything', 'everything', 'nothing', 'help', 'quote', 'estimate',
  'call', 'meeting', 'chat', 'it', 'this', 'that', 'one', 'work', 'project',
  'changes', 'updates', 'fixes', 'support', 'details', 'info', 'information',
  'advice', 'opinion', 'price', 'pricing', 'cost', 'question', 'questions',
  'answer', 'answers', 'freelancer', 'developer', 'designer', 'discussion',
  'clarification', 'confirmation', 'account', 'trust', 'time', 'money',
  'budget', 'deadline', 'tbd', 'n/a', 'na', 'none',
]);

const CONTENT_NOUN_STOP_WORDS = new Set([
  'photo', 'photos', 'image', 'images', 'picture', 'pictures', 'text', 'copy',
  'content', 'references', 'reference', 'logo', 'logos', 'assets', 'videos',
  'video', 'branding', 'details', 'data', 'descriptions', 'description',
]);

const VAGUE_SKIP_IN_FEATURES = new Set([
  'modern', 'simple', 'nice', 'good', 'attractive', 'professional', 'clean',
  'quickly', 'quick', 'beautiful', 'user-friendly', 'asap', 'soon', 'immediately',
  'urgent', 'later', 'fast', 'jaldi', 'fatafat', 'turant', 'achha', 'sundar',
  'accha', 'acha', 'mast', 'sleek', 'trendy', 'cool', 'awesome', 'amazing',
  'great', 'best', 'fancy', 'elegant', 'catchy', 'eye-catching', 'unique',
  'creative', 'premium',
]);

function maskWithSpaces(text, regex) {
  return text.replace(regex, (match) => ' '.repeat(match.length));
}

function maskNonRequirementTokens(text, { maskHexAndUrls = true } = {}) {
  let masked = String(text);
  masked = maskWithSpaces(masked, /<script\b[^>]*>[\s\S]*?<\/script>/gi);
  masked = maskWithSpaces(masked, /<style\b[^>]*>[\s\S]*?<\/style>/gi);
  masked = maskWithSpaces(masked, /<\/?[a-zA-Z][^>]*>/g);
  masked = maskWithSpaces(masked, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g);
  if (maskHexAndUrls) {
    masked = maskWithSpaces(masked, /(?:https?:\/\/|www\.)[^\s<>"{}|\\^`\[\]]+/gi);
    masked = maskWithSpaces(masked, /(?:^|(?<=[\s(\["']))#[A-Za-z0-9_]+/g);
  } else {
    masked = maskWithSpaces(masked, /(?:^|(?<=[\s(\["']))#(?![0-9a-f]{3,6}\b)[A-Za-z0-9_]+/gi);
  }
  masked = maskWithSpaces(masked, /(?:^|(?<=[\s(\["']))@[A-Za-z0-9_.-]+/g);
  return masked;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeApostrophes(text) {
  const digits = '०१२३४५६७८९';
  return text.replace(/[०-९]/g, (digit) => String(digits.indexOf(digit)))
    .replace(/\u2019/g, "'").replace(/\u2018/g, "'");
}

function findAll(text, regex) {
  const results = [];
  regex.lastIndex = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    results.push({ quote: match[0], start: match.index, end: match.index + match[0].length, match });
  }
  return results;
}

function overlapsAny(list, start, end) {
  return list.some((f) => typeof f.start === 'number' && typeof f.end === 'number' && start < f.end && f.start < end);
}

function addFindingIfNonOverlapping(findings, item) {
  if (overlapsAny(findings, item.start, item.end)) return;
  findings.push(item);
}

function phraseMatches(text, phrases, category, field, subType) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const seenQuotes = new Set();
  for (const phrase of phrases) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi');
    for (const m of findAll(normalized, re)) {
      const exactQuote = text.slice(m.start, m.end);
      const spanKey = `${category}:${exactQuote}:${m.start}:${m.end}`;
      if (seenQuotes.has(spanKey)) continue;
      seenQuotes.add(spanKey);
      findings.push({
        label: category === 'feature' || category === 'content' ? 'CONFIRMED' : 'UNCLEAR',
        text: exactQuote, quote: exactQuote, start: m.start, end: m.end,
        category, subType, field, source: 'rules', verified: false,
      });
    }
  }
  return findings;
}

// Trim a matched phrase at connector words or punctuation, max ~6 words
function trimDeliverablePhrase(phrase) {
  const connectorRe = /\b(?:with|by|before|until|till|where|that|which|including|called|named|and|or)\b|[,.!?;]/i;
  const match = phrase.match(connectorRe);
  let trimmed = match ? phrase.slice(0, match.index).trimEnd() : phrase.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length > 7) trimmed = words.slice(0, 7).join(' ');
  return trimmed.trim();
}

function findOutOfScopePrefix(text, start) {
  const lineStart = Math.max(0, text.lastIndexOf('\n', start - 1) + 1);
  const sentenceStart = Math.max(
    lineStart,
    text.lastIndexOf('.', start - 1) + 1,
    text.lastIndexOf(';', start - 1) + 1,
    text.lastIndexOf('!', start - 1) + 1,
    text.lastIndexOf('?', start - 1) + 1
  );
  const sentencePrefix = text.slice(sentenceStart, start);
  const inlineMatch = sentencePrefix.match(/^\s*(?:out\s+of\s+scope|not\s+in\s+scope|outside\s+(?:the\s+)?scope|exclud(?:ed|ing|e)|exclusions?)\s*[:=-]\s*/i);
  if (inlineMatch) {
    const leadingWs = inlineMatch[0].match(/^\s*/)[0].length;
    return { quoteStart: sentenceStart + leadingWs, kind: 'inline' };
  }
  const currentLine = text.slice(lineStart, start);
  if (/^\s*(?:[-*•]|\d+[.)])\s+/.test(currentLine) && lineStart > 0) {
    let scanEnd = lineStart - 1;
    while (scanEnd > 0) {
      const prevLineStart = Math.max(0, text.lastIndexOf('\n', scanEnd - 1) + 1);
      const prevLine = text.slice(prevLineStart, scanEnd).trim();
      if (!prevLine) {
        scanEnd = prevLineStart - 1;
        continue;
      }
      if (/^(?:out\s+of\s+scope|not\s+in\s+scope|outside\s+(?:the\s+)?scope|exclusions?)\s*[:=-]?\s*$/i.test(prevLine)) {
        return { quoteStart: lineStart + currentLine.search(/\S/), kind: 'bullet' };
      }
      if (!/^(?:[-*•]|\d+[.)])\s+/.test(prevLine)) break;
      scanEnd = prevLineStart - 1;
    }
  }
  return null;
}

function isNegatedBefore(text, start) {
  if (findOutOfScopePrefix(text, start)) return true;
  const lineStart = Math.max(0, text.lastIndexOf('\n', start - 1) + 1);
  const clauseStart = Math.max(
    lineStart,
    text.lastIndexOf('.', start - 1) + 1,
    text.lastIndexOf(';', start - 1) + 1,
    text.lastIndexOf(',', start - 1) + 1
  );
  const prefix = text.slice(Math.max(clauseStart, start - 50), start);
  const negVerb = '(?:need|want|require|include|have|add|build|create|make|put|support|allow|enable|use|keep|show|offer|implement)';
  if (new RegExp(`\\b(?:not|no|never|without|bina|don'?t\\s+${negVerb}|do\\s+not\\s+${negVerb}|doesn'?t\\s+${negVerb}|does\\s+not\\s+${negVerb}|won'?t\\s+${negVerb}|will\\s+not\\s+${negVerb}|shouldn'?t\\s+${negVerb}|should\\s+not\\s+${negVerb}|mustn'?t\\s+${negVerb}|must\\s+not\\s+${negVerb}|can'?t\\s+(?:afford|do|spend)|cannot\\s+(?:afford|do|spend)|instead\\s+of|rather\\s+than|skip|exclude|excluding|except)\\s+(?:a|an|the|any|ek)?\\s*$`, 'i').test(prefix)) {
    return true;
  }
  if (new RegExp(`\\b(?:without|bina|no|not|don'?t\\s+${negVerb}|do\\s+not\\s+${negVerb}|doesn'?t\\s+${negVerb}|does\\s+not\\s+${negVerb}|shouldn'?t\\s+${negVerb}|should\\s+not\\s+${negVerb}|exclude|excluding|skip)\\b[^.!?\\n,;]*(?:\\bor\\b|\\band\\b)\\s+(?:a|an|the|any)?\\s*$`, 'i').test(prefix)) {
    return true;
  }
  return false;
}

const ROMAN_POST_NEG_RE = /^\s*(?:(?:ki|chi)\s+(?:zaroorat|jarurat|garaj)\s+)?(?:nahi|nahin|nako|mat)(?:\s+(?:chahiye|chahie|banana|banani|banwana|havi|have|hava|pahije|karna|karni|hai|aahe))?\b/i;

function isNegatedFeature(text, start, end) {
  if (isNegatedBefore(text, start)) return true;
  const suffix = text.slice(end, Math.min(text.length, end + 45));
  if (/^\s*(?:(?:is|are|was|were|be|being|been)\s+)?(?:not|never|isn't|aren't|wasn't|weren't)\s+(?:needed|required|wanted|included|supported|available|necessary|used)\b/i.test(suffix)) {
    return true;
  }
  return ROMAN_POST_NEG_RE.test(suffix);
}

function isHedgedFeature(text, start, end) {
  const clauseStart = Math.max(
    text.lastIndexOf('.', start - 1),
    text.lastIndexOf('!', start - 1),
    text.lastIndexOf('?', start - 1),
    text.lastIndexOf(';', start - 1),
    text.lastIndexOf('\n', start - 1)
  ) + 1;
  const commaStart = text.lastIndexOf(',', start - 1) + 1;
  const prefixStart = Math.max(clauseStart, commaStart, start - 45);
  const before = text.slice(prefixStart, start);
  const rest = text.slice(end, Math.min(text.length, end + 35));
  const stopIdx = rest.search(/[.!?\n;]/);
  const after = stopIdx >= 0 ? rest.slice(0, stopIdx) : rest;

  if (/\b(?:maybe|perhaps|possibly|might|not\s+sure(?:\s+(?:if|about))?|unsure(?:\s+(?:if|about))?|shayad|kadachit|kadhachit|pata\s+nahi|ho\s+sakta\s+hai)\b[^.!?\n;]*$/i.test(before)) {
    return true;
  }
  if (/^\s*(?:,\s*)?(?:maybe\s+not|maybe|perhaps|or\s+not|not\s+sure|shayad|kadachit|kadhachit|pata\s+nahi|ho\s+sakta\s+hai)\b/i.test(after)) {
    return true;
  }
  return false;
}

function isAbsenceStatement(text, start, end) {
  const prefix = text.slice(Math.max(0, start - 70), start);
  const suffix = text.slice(end, Math.min(text.length, end + 50));
  return /\b(?:nothing|anything)\s+about\s+(?:(?:the|any)\s+)?$/i.test(prefix) ||
    /\bno\s+mention\s+of\s+(?:(?:the|any)\s+)?$/i.test(prefix) ||
    /^\s*(?:(?:is|was|were)\s+)?(?:not\s+mentioned|not\s+specified|not\s+requested|never\s+mentioned)\b/i.test(suffix);
}

function excludedFinding(text, start, end, category, field) {
  const outOfScope = findOutOfScopePrefix(text, start);
  if (outOfScope) {
    const quote = text.slice(outOfScope.quoteStart, end).trim();
    if (!quote) return null;
    return {
      label: 'EXCLUDED', text: text.slice(start, end), quote,
      start: outOfScope.quoteStart, end: outOfScope.quoteStart + quote.length,
      category, subType: null, field, source: 'rules', verified: false,
    };
  }
  const clauseStart = Math.max(
    text.lastIndexOf('.', start - 1),
    text.lastIndexOf(',', start - 1),
    text.lastIndexOf(';', start - 1),
    text.lastIndexOf('\n', start - 1)
  ) + 1;
  const prefix = text.slice(clauseStart, start);
  const negatorRe = /\b(?:no|without|bina|not|never|exclude(?:d|s)?|skip|don't|do\s+not|doesn't|does\s+not|didn't|did\s+not|won't|will\s+not|shouldn't|should\s+not|mustn't|must\s+not|can't|cannot)\b(?:\s+(?:need|want|require|include|have|add|build|create|make|put|support|allow|enable|use|keep|show|offer|implement))?\b/gi;
  let negator;
  let found;
  while ((found = negatorRe.exec(prefix)) !== null) negator = found;
  if (!isNegatedFeature(text, start, end)) return null;
  if (!negator) {
    const suffix = text.slice(end).match(/^\s*(?:(?:is|are|was|were)\s+)?(?:not|never|isn't|aren't|wasn't|weren't)\s+(?:needed|required|wanted|included|supported|available|necessary|used)\b/i)
      || text.slice(end).match(ROMAN_POST_NEG_RE);
    if (!suffix) return null;
    const quote = text.slice(start, end + suffix[0].length).trim();
    return {
      label: 'EXCLUDED', text: text.slice(start, end), quote,
      start, end: start + quote.length,
      category, subType: null, field, source: 'rules', verified: false,
    };
  }
  let quoteStart = clauseStart + negator.index;
  if (/^(?:don't|do\s+not|doesn't|does\s+not|didn't|did\s+not|won't|will\s+not|can't|cannot)$/i.test(negator[0])) {
    const beforeNegator = text.slice(clauseStart, quoteStart);
    if (/\bi\s*$/i.test(beforeNegator)) quoteStart = beforeNegator.search(/\bi\s*$/i) + clauseStart;
  }
  let quoteEnd = end;
  const trailingNeed = text.slice(end).match(/^\s*(?:is\s+)?(?:not\s+)?(?:needed|required|wanted|included|supported|available|necessary)\b/i)
    || text.slice(end).match(/^\s*ke\b/i);
  if (trailingNeed) quoteEnd += trailingNeed[0].length;
  const quote = text.slice(quoteStart, quoteEnd).trim();
  if (!quote) return null;
  return {
    label: 'EXCLUDED', text: text.slice(start, end), quote,
    start: quoteStart, end: quoteStart + quote.length,
    category, subType: null, field, source: 'rules', verified: false,
  };
}

function wordsCount(str) {
  return str.trim().split(/\s+/).filter(Boolean).length;
}

function detectType(text, contentSpans = []) {
  const normalized = normalizeApostrophes(text);

  // Track spans like "logo for my website" where "website" is only the usage target of a logo request
  const logoForWebsiteSpans = [];
  for (const m of findAll(normalized, /\blogo\s+for\s+(?:(?:my|our|the|a|an|this)\s+)?(?:existing\s+)?(?:website|web\s*site|site)\b/gi)) {
    if (!isNegatedFeature(normalized, m.start, m.end)) logoForWebsiteSpans.push(m);
  }

  // If a non-website primary deliverable is requested and "website" is only an existing/integration context, stay generic
  const nonWebPrimaryRe = /\b(?:mobile\s+app(?:lication)?|android\s+app(?:lication)?|ios\s+app(?:lication)?|flutter\s+app|desktop\s+app(?:lication)?|chatbot|whatsapp\s+bot|telegram\s+bot|bot|python\s+script|script|scraper|chrome\s+extension|browser\s+extension|api|brochure|poster|flyer|banner|video|animation)\b/gi;
  let hasNonWebPrimary = false;
  for (const m of findAll(normalized, nonWebPrimaryRe)) {
    if (/^api$/i.test(m.quote) && /^\s+(?:keys?|tokens?|secrets?|credentials?|limits?|quotas?|errors?)\b/i.test(normalized.slice(m.end))) {
      continue;
    }
    if (!isNegatedFeature(normalized, m.start, m.end)) {
      hasNonWebPrimary = true;
      break;
    }
  }

  const websiteRe = /\b(?:website|web\s*site|web\s*page|webpage|landing\s*page|online\s+store|e-?commerce\s+(?:store|site|website)|ecommerce\s+(?:store|site|website)|shopify\s+store|wordpress\s+site|site)\b/gi;
  for (const m of findAll(normalized, websiteRe)) {
    if (isNegatedFeature(normalized, m.start, m.end)) continue;
    if (overlapsAny(logoForWebsiteSpans, m.start, m.end)) continue;
    if (hasNonWebPrimary) {
      const ctx = normalized.slice(Math.max(0, m.start - 30), m.start);
      if (/\b(?:existing|current|our|on\s+(?:the|our)|with\s+(?:the|our)|sync\s+with)\s*$/i.test(ctx)) {
        continue;
      }
    }
    return 'website';
  }
  for (const m of findAll(normalized, /\blogo\b/gi)) {
    if (overlapsAny(contentSpans, m.start, m.end)) continue;
    if (!isNegatedFeature(normalized, m.start, m.end)) return 'logo';
  }

  // Detect business problem / case-study briefs when no software/website/logo deliverable is requested
  const problemSignalRe = /\b(?:complaints?\s+(?:about|regarding|of|on)|(?:sales|revenue|traffic|orders?|conversions?|retention)\s+(?:have\s+|has\s+)?(?:dropped|fallen|declined|decreased|plummeted)|dropped\s+by\s+\d+%|facing\s+(?:issues?|challenges?|problems?)|struggling\s+with|user\s+churn|pain\s+points?|declining\s+sales)\b/i;
  if (!hasNonWebPrimary && problemSignalRe.test(normalized)) {
    return 'problem';
  }
  return 'generic';
}

function extractDeliverable(text, type, contentSpans = [], rawSource = text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // 1. Hinglish shop rule (preserves S3 exact quote and text: "apni dukaan ke liye ek simple website")
  for (const noun of findAll(normalized, /\b(?:dukaan|dukan|shop|business|store)\b/gi)) {
    const rest = normalized.slice(noun.end);
    const websiteMatch = rest.match(/\bwebsite\b/iu);
    if (!websiteMatch) continue;
    const websiteEnd = noun.end + websiteMatch.index + websiteMatch[0].length;
    const before = normalized.slice(0, noun.start);
    const determinerMatch = before.match(/\b(?:apni|my|the|a|an|our|this|that|his|her)\s*$/iu);
    const start = determinerMatch ? determinerMatch.index : noun.start;
    if (isNegatedFeature(normalized, start, websiteEnd)) {
      const excluded = excludedFinding(rawSource, start, websiteEnd, 'deliverable', 'deliverable');
      if (excluded && !overlapsAny(findings, excluded.start, excluded.end)) findings.push(excluded);
      continue;
    }
    const quote = rawSource.slice(start, websiteEnd);
    findings.push({
      label: 'CONFIRMED', text: 'website for a shop', quote, start, end: websiteEnd,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // 2. "<deliverable noun> for <target>" (works with or without my/our/the/a and at end of string)
  const nounForTargetRe = new RegExp(
    `\\b(?:${DELIVERABLE_MODIFIER_GROUP}\\s+)?${DELIVERABLE_NOUN_GROUP}\\s+for\\s+(?!(?:me|us|you|now|free|example|around\\s+(?:[$₹€£]|\\d)|under\\s+(?:[$₹€£]|\\d)|[$₹€£]|\\d+\\s*(?:days?|weeks?|months?|pages?|products?|k|usd|inr|eur|gbp|dollars?|rupees?))\\b)(?:(?:my|our|the|a|an)\\s+)?[^\\n,.!?;]{1,120}`,
    'gi'
  );
  for (const m of findAll(normalized, nounForTargetRe)) {
    if (isNegatedFeature(normalized, m.start, m.end)) {
      const excluded = excludedFinding(rawSource, m.start, m.end, 'deliverable', 'deliverable');
      if (excluded && !overlapsAny(findings, excluded.start, excluded.end)) findings.push(excluded);
      continue;
    }
    const phrase = trimDeliverablePhrase(m.quote);
    if (!phrase || /\bfor\s*$/i.test(phrase)) continue;
    const start = m.start;
    const end = start + phrase.length;
    if (overlapsAny(findings, start, end)) continue;
    const quote = rawSource.slice(start, end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start, end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // 3. Modified deliverable noun without "for" (e.g. "bakery website", "mobile app", "e-commerce store")
  const modifiedNounRe = new RegExp(
    `\\b(?:${DELIVERABLE_MODIFIER_GROUP}\\s+){1,2}${DELIVERABLE_NOUN_GROUP}\\b`,
    'gi'
  );
  for (const m of findAll(normalized, modifiedNounRe)) {
    if (isNegatedFeature(normalized, m.start, m.end)) {
      const excluded = excludedFinding(rawSource, m.start, m.end, 'deliverable', 'deliverable');
      if (excluded && !overlapsAny(findings, excluded.start, excluded.end)) findings.push(excluded);
      continue;
    }
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = rawSource.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // 4. Standalone deliverable nouns ("website", "site", "logo", "landing page", "dashboard", "mobile app", etc.)
  const standaloneNounRe = new RegExp(`\\b${DELIVERABLE_NOUN_GROUP}\\b`, 'gi');
  for (const m of findAll(normalized, standaloneNounRe)) {
    if (/^api$/i.test(m.quote) && /^\s+(?:keys?|tokens?|secrets?|credentials?|limits?|quotas?|errors?)\b/i.test(normalized.slice(m.end))) {
      continue;
    }
    if (isNegatedFeature(normalized, m.start, m.end)) {
      const excluded = excludedFinding(rawSource, m.start, m.end, 'deliverable', 'deliverable');
      if (excluded && !overlapsAny(findings, excluded.start, excluded.end)) findings.push(excluded);
      continue;
    }
    if (overlapsAny(contentSpans, m.start, m.end)) continue;
    if (overlapsAny(findings, m.start, m.end)) continue;
    // On a website request, a blog is usually a content feature rather than a
    // second deliverable. The feature extractor below will classify it there.
    if (/^blog$/i.test(m.quote) && findings.some((item) => /\b(?:website|web\s*site|site|store|shop)\b/i.test(item.text))) continue;
    const quote = rawSource.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // 4b. Key-value header fallback ("Project: Attendance Tracker", "Deliverable: Inventory Tool")
  if (findings.length === 0) {
    const headerRe = /(?:^|\n)\s*(?:project|deliverable|task|title|product)\s*:\s*([^\n.;!?]{2,80})/gi;
    for (const m of findAll(normalized, headerRe)) {
      const captured = m.match[1].trim();
      const stripped = captured.replace(/^(?:a|an|the|my|our|your|some)\s+/i, '').toLowerCase();
      if (!captured || NON_DELIVERABLE_STOP_WORDS.has(stripped)) continue;
      const offsetInMatch = m.quote.indexOf(m.match[1]);
      if (offsetInMatch < 0) continue;
      const start = m.start + offsetInMatch;
      const end = start + captured.length;
      if (overlapsAny(findings, start, end)) continue;
      const quote = text.slice(start, end);
      findings.push({
        label: 'CONFIRMED', text: quote, quote, start, end,
        category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
      });
    }
  }

  // 5. General verb-object fallback if no known deliverable noun was found (handles novel project ideas)
  if (findings.length === 0 && type !== 'problem') {
    const verbFallbackRe = /\b(?:i|we|that|which|it|startup|company|app|platform|product|service)?\s*(?:need|needs|want|wants|would\s+like|require|requires|looking\s+for|build|builds|create|creates|make|makes|design|designs|develop|develops|redesign|revamp)\s+(?:to\s+(?:build|create|make|design|develop)\s+)?(?:(?:a|an|the|my|our)\s+)?([a-z0-9][a-z0-9\s\/-]{2,80}?)(?=\s+(?:with|by|before|until|till|that|which|where|including|asap|soon|quickly|quick|urgent|immediately|jaldi|budget|deadline|and\s+(?:i|we|it|make|need|want|deliver|include|provide))|[,.!?;]|$)/gi;
    for (const m of findAll(normalized, verbFallbackRe)) {
      if (isNegatedBefore(normalized, m.start)) continue;
      const captured = m.match[1].trim();
      const lower = captured.toLowerCase();
      const stripped = lower.replace(/^(?:a|an|the|my|our|your|some|any|good|great|nice|new|better|clear)\s+/i, '');
      if (!captured || NON_DELIVERABLE_STOP_WORDS.has(lower) || NON_DELIVERABLE_STOP_WORDS.has(stripped)) continue;
      if (/^(?:to|you|me|us|them|him|her|someone|anyone|somebody|anybody|everyone|nobody|freelancer|developer|designer|agency|team|person|sure|sense|it|this|that|these|those|what|how|why|when|where|whether|if|more|less)\b/i.test(lower)) continue;
      if (/^(?:modern|simple|nice|good|clean|fast|quick|new|small|big|thinking)\b/i.test(lower) && wordsCount(lower) <= 2) continue;
      if (/\b(?:help|call|meeting|quote|estimate|freelancer|developer|designer|advice|opinion|pricing|question|problem|problems|issue|issues|bug|bugs|error|errors|world|life|future|difference|impact|reply|response|discount|discounts|experience|sense|decision|progress|success|profit|growth|revenue|effort|care|note|break|rest|mistake|mistakes|trouble|confusion|rework|solution|services?)\b/i.test(lower)) continue;
      if (/^(?:\$|₹|€|£|\d)/.test(captured)) continue;
      if (wordsCount(captured) > 12) continue;
      const offsetInMatch = m.quote.indexOf(m.match[1]);
      if (offsetInMatch < 0) continue;
      const start = m.start + offsetInMatch;
      const end = start + captured.length;
      if (overlapsAny(findings, start, end)) continue;
      const quote = text.slice(start, end);
      findings.push({
        label: 'CONFIRMED', text: quote, quote, start, end,
        category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
      });
    }
  }

  // 6. Hinglish fallback when still nothing matched
  if (findings.length === 0) {
    const hinglishFallbackRe = /\b(?:mujhe|hume|humko|mere\s+ko)\s+(?:ek\s+)?([a-z0-9][a-z0-9\s-]{2,50}?)\s+(?:chahiye|banana\s+hai|banwana\s+hai)\b/gi;
    for (const m of findAll(normalized, hinglishFallbackRe)) {
      const captured = m.match[1].trim();
      const stripped = captured.toLowerCase().replace(/^(?:ek|kuch)\s+/i, '');
      if (!captured || NON_DELIVERABLE_STOP_WORDS.has(stripped)) continue;
      const offsetInMatch = m.quote.indexOf(m.match[1]);
      if (offsetInMatch < 0) continue;
      const start = m.start + offsetInMatch;
      const end = start + captured.length;
      const quote = text.slice(start, end);
      findings.push({
        label: 'CONFIRMED', text: quote, quote, start, end,
        category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
      });
    }
  }

  return findings;
}

function extractPages(text, fields) {
  if (!fields.includes('pages')) return [];
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // "5 to 7 pages", "5-7 pages", "5 – 7 pages"
  for (const m of findAll(normalized, /\b\d+\s*(?:[-–—−]|to)\s*\d+\s*-?\s*pages?\b/gi)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
    });
  }

  // "5 pages", "5-page", "10+ pages", "6 existing pages", "5 main pages"
  for (const m of findAll(normalized, /\b\d+\+?\s*(?:(?:existing|static|main|key|total|separate|custom|basic|core|inner|sub)\s+)?-?\s*pages?\b/gi)) {
    if (isNegatedBefore(normalized, m.start)) continue;
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
    });
  }

  // "single-page", "single page", "one-page", "multi-page"
  for (const m of findAll(normalized, /\b(?:single|one|multi)\s*-?\s*page\b/gi)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
    });
  }

  // "five pages", "five-page" (word number)
  for (const [word, num] of Object.entries(NUMBER_WORDS)) {
    if (num === 0) continue;
    const re = new RegExp(`\\b${word}\\s*-?\\s*pages?\\b`, 'gi');
    for (const m of findAll(normalized, re)) {
      const quote = text.slice(m.start, m.end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
      });
    }
  }

  // "Pages: 5", "Total pages: 4", "Number of pages: 6", "Pages: 5 – 7"
  for (const m of findAll(normalized, /\b(?:number\s+of\s+pages|total\s+pages|pages)\s*[:=-]\s*(?:\d+\s*(?:[-–—−]|to)\s*\d+|\d+)\b/gi)) {
    if (isNegatedBefore(normalized, m.start)) continue;
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
    });
  }

  // Named page lists: "Pages: Home, Menu, Contact" or "Pages needed: Home, About, Contact"
  const namedPagesRe = /\b(?:number\s+of\s+pages|total\s+pages|pages(?:\s+needed|\s+required)?|key\s+pages|site\s+pages)\s*[:=-]\s*([^\n.!?;]{2,180})/gi;
  for (const m of findAll(normalized, namedPagesRe)) {
    if (isNegatedBefore(normalized, m.start) || overlapsAny(findings, m.start, m.end)) continue;
    const rawList = m.match[1].trim();
    if (!rawList) continue;
    if (/^(?:tbd|n\/a|na|unknown|not\s+(?:sure|decided|set|fixed)|flexible|open|none)$/i.test(rawList)) {
      const quote = text.slice(m.start, m.end);
      addFindingIfNonOverlapping(findings, {
        label: 'UNCLEAR', text: `Pages need confirmation: ${quote}`, quote, start: m.start, end: m.end,
        category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
      });
      continue;
    }
    const items = rawList
      .split(/\s*(?:,|&|\/|\band\b)\s*/i)
      .map((item) => item.trim())
      .filter((item) => item.length >= 2 && wordsCount(item) <= 4);
    if (items.length === 0 || items.every((item) => /^\d+$/.test(item))) continue;
    const quote = text.slice(m.start, m.start + m.quote.trimEnd().length);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED',
      text: `${items.length} ${items.length === 1 ? 'page' : 'pages'} (${items.join(', ')})`,
      quote, start: m.start, end: m.start + quote.length,
      category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
    });
  }

  return findings;
}

function isNonFeatureChunk(chunk, text, start, end, reservedSpans) {
  const lower = chunk.toLowerCase().trim();
  if (!lower || lower.length < 2) return true;
  const words = lower.split(/\s+/);
  if (words.length > 6) return true;
  if (CONTENT_NOUN_STOP_WORDS.has(lower)) return true;
  if (VAGUE_SKIP_IN_FEATURES.has(lower)) return true;
  if (words.every((w) => VAGUE_SKIP_IN_FEATURES.has(w) || CONTENT_NOUN_STOP_WORDS.has(w))) return true;
  if (/^\d+\+?\s*-?\s*pages?$/i.test(lower)) return true;
  if (/^\d+\s+(?:revision|revisions|rounds?)/i.test(lower)) return true;
  if (/(?:[$₹€£]|\b(?:inr|usd|eur|gbp|budget|deadline|rupees?|dollars?)\b)/i.test(lower)) return true;
  if (/^(?:my|our|your|the|this|that|it|them|us|me|you|i|we|he|she|they|please)\b/i.test(lower)) return true;
  if (/^(?:by|before|until|till|on|in|within|after|for)\s+/i.test(lower)) return true;
  if (/^(?:maybe(?:\s+not)?|perhaps|possibly|or\s+not|not\s+sure|unsure|shayad|kadachit|kadhachit|pata\s+nahi|ho\s+sakta\s+hai)$/i.test(lower)) return true;
  if (/\b(?:maybe\s+not|pata\s+nahi|ho\s+sakta\s+hai)\b/i.test(lower)) return true;
  if (/\b(?:chahiye|banana|look|feel|design|colou?rs?|palette|fonts?|typography|aesthetic)\b/i.test(lower)) return true;
  if (overlapsAny(reservedSpans, start, end)) return true;
  return false;
}

function isQuestionInquiry(text, start, end) {
  const prevEnd = Math.max(
    text.lastIndexOf('.', start - 1),
    text.lastIndexOf('!', start - 1),
    text.lastIndexOf('?', start - 1),
    text.lastIndexOf('\n', start - 1)
  );
  const sentenceStart = prevEnd + 1;
  const rest = text.slice(end);
  const nextPunct = rest.search(/[.!?\n]/);
  if (nextPunct < 0 || rest[nextPunct] !== '?') return false;
  const sentence = text.slice(sentenceStart, end + nextPunct + 1).trim();
  return /^(?:does|do|did|is|are|will|would|could|have|has|can\s+(?:it|this|the|your|we)|what|which|how|why)\b/i.test(sentence);
}

function extractFeatures(text, reservedSpans = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // 1. "online order form" / "order form" (keeps subType: 'order_form' for S1 question trigger)
  for (const m of findAll(normalized, /\b(?:online\s+)?order\s+form\b/gi)) {
    if (isNegatedFeature(normalized, m.start, m.end) || isQuestionInquiry(normalized, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    const hedged = isHedgedFeature(normalized, m.start, m.end);
    findings.push({
      label: hedged ? 'UNCLEAR' : 'CONFIRMED',
      text: hedged ? `Not certain: ${quote}` : quote,
      quote, start: m.start, end: m.end,
      category: 'feature', subType: hedged ? null : 'order_form', field: 'features', source: 'rules', verified: false,
    });
  }

  // 2. Expanded known feature dictionary
  const knownFeaturePatterns = [
    /\b(?:online\s+ordering(?:\s+system)?|pay\s+online|shopping\s+cart|add\s+to\s+cart|cart|upi\s+payments?|payment\s+gateway|payment\s+integration|online\s+payments?|payments?|razorpay|stripe|paypal|checkout|wishlist|coupons?|discounts?|invoicing|invoice\s+generation|billing|subscriptions?|subscription\s+management|product\s+catalog|browse\s+products?)\b/gi,
    /\b(?:user\s+login|social\s+login|google\s+login|login|sign\s*-?\s*up|signup|sign\s*-?\s*in|join\s+online|registration|user\s+accounts?|user\s+profiles?|user\s+management|authentication|two-?factor\s+authentication|2fa|sso|otp(?:\s+login|\s+verification)?|email\s+verification|role-?based\s+access|user\s+roles?)\b/gi,
    /\b(?:appointment\s+booking|table\s+booking|book\s+slots?|slots?\s+booking|reservations?|booking|scheduling|calendar(?:\s+integration)?|contact\s+form|contact\s+us|inquiry\s+form|enquiry\s+form|lead\s+form|feedback\s+form|email\s+signup)\b/gi,
    /\b(?:photo\s+gallery|gallery|blog|blogging|cms|testimonials?|reviews?|ratings?|faqs?|pricing\s+(?:table|section|page)|newsletter)\b/gi,
    /\b(?:search(?:\s+bar)?|filters?|sorting|dark\s+mode|multi-?language|multilingual|multi-?vendor|google\s+maps?|maps?|location\s+tracking|responsive(?:\s+design)?|mobile-?friendly|seo(?:\s+optimization)?)\b/gi,
    /\b(?:push\s+notifications?|push\s+alerts?|email\s+notifications?|notifications?|email\s+alerts?|sms(?:\s+alerts)?|whatsapp\s+integration|live\s+chat|live\s+support|customer\s+support|chatbot|chat|escalate\s+to\s+(?:a\s+)?(?:human\s+)?agent)\b/gi,
    /\b(?:admin\s+panel|admin\s+dashboard|analytics\s+dashboard|dashboard|analytics|charts?|sales\s+reports?|reports?|reporting|csv\s+export|pdf\s+export|pdf\s+generation|export|live\s+order\s+tracking|live\s+tracking|order\s+tracking|track\s+orders?|order\s+status|tracking|inventory\s+management|patient\s+records|prescriptions|qr\s+code|barcode|file\s+upload|upload|api\s+integration|crm\s+integration)\b/gi,
  ];

  for (const re of knownFeaturePatterns) {
    for (const m of findAll(normalized, re)) {
      if (isQuestionInquiry(normalized, m.start, m.end) || overlapsAny(reservedSpans, m.start, m.end)) continue;
      if (isAbsenceStatement(normalized, m.start, m.end)) continue;
      if (isNegatedFeature(normalized, m.start, m.end)) {
        const excluded = excludedFinding(text, m.start, m.end, 'feature', 'features');
        if (excluded) {
          const existing = findings.find((item) => item.label === 'EXCLUDED' && overlapsAny([item], excluded.start, excluded.end));
          if (!existing) {
            findings.push(excluded);
          } else {
            const parts = existing.text.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
            if (!parts.some((p) => p.toLowerCase() === excluded.text.toLowerCase())) {
              parts.push(excluded.text);
              existing.text = parts.join(', ');
            }
            const nextStart = Math.min(existing.start, excluded.start);
            const nextEnd = Math.max(existing.end, excluded.end);
            if (nextStart !== existing.start || nextEnd !== existing.end) {
              existing.start = nextStart;
              existing.end = nextEnd;
              existing.quote = text.slice(nextStart, nextEnd);
            }
          }
        }
        continue;
      }
      if (overlapsAny(findings, m.start, m.end)) continue;
      // Promotional copy about a business is not a requested feature.
      const promoContext = normalized.slice(Math.max(0, m.start - 40), Math.min(normalized.length, m.end + 40));
      if (/\boffers?\b[^.!?;]*\b(?:coupons?|discounts?)\b[^.!?;]*\bon\s+(?:our\s+)?[\w-]+/i.test(promoContext)) continue;
      const quote = text.slice(m.start, m.end);
      const hedged = isHedgedFeature(normalized, m.start, m.end);
      findings.push({
        label: hedged ? 'UNCLEAR' : 'CONFIRMED',
        text: hedged ? `Not certain: ${quote}` : quote,
        quote, start: m.start, end: m.end,
        category: 'feature', subType: null, field: 'features', source: 'rules', verified: false,
      });
    }
  }

  // 3. Clause-based feature extractor for custom capabilities ("with X, Y, and Z", "users can ...", "should handle ...", "products include ...")
  const clauseIntroRe = /\b(?:with|should\s+(?:have|handle|support|allow|include|offer|provide)|must\s+(?:have|handle|support)|needs?\s+to\s+(?:have|handle|support)|including|featuring|features?\s*(?:like|such\s+as|include|:)|(?:products?|services?|solutions?)\s+include|include|includes|supports?|able\s+to|(?:users?|customers?|clients?|visitors?|members?|admins?|doctors?|students?|patients?|people|ppl)\s+(?:can|shld\s+b\s+able\s+to|should\s+be\s+able\s+to|will\s+be\s+able\s+to|must\s+be\s+able\s+to)|allow(?:s|ing)?\s+(?:users?|customers?|admins?|people)\s+to)\s+([^.!?\n;]{1,300})/gi;
  for (const m of findAll(normalized, clauseIntroRe)) {
    if (isNegatedFeature(normalized, m.start, m.end)) continue;
    if (/^(?:include|includes|supports?)\b/i.test(m.quote) && /^\s*\?/.test(normalized.slice(m.end))) continue;

    const clauseText = m.match[1];
    const clauseOffset = m.start + m.quote.indexOf(clauseText);

    // Split clause linearly on commas, "&", "and", "aur" while preserving exact character offsets
    const delimRe = /\s*(?:,|&|\band\b|\baur\b)\s*/gi;
    let cursor = 0;
    let delimMatch;
    delimRe.lastIndex = 0;
    const segments = [];
    while ((delimMatch = delimRe.exec(clauseText)) !== null) {
      if (delimMatch.index > cursor) {
        segments.push({ raw: clauseText.slice(cursor, delimMatch.index), relStart: cursor });
      }
      cursor = delimMatch.index + delimMatch[0].length;
    }
    if (cursor < clauseText.length) {
      segments.push({ raw: clauseText.slice(cursor), relStart: cursor });
    }

    for (const seg of segments) {
      let raw = seg.raw;
      let relStart = seg.relStart;
      let relEnd = relStart + raw.length;

      const leadStrip = raw.match(/^(?:\s+|(?:and|aur|also|a|an|the)\s+)+/i);
      if (leadStrip) {
        relStart += leadStrip[0].length;
        raw = raw.slice(leadStrip[0].length);
      }
      const trailTrim = raw.match(/\s+$/);
      if (trailTrim) {
        relEnd -= trailTrim[0].length;
        raw = raw.slice(0, raw.length - trailTrim[0].length);
      }

      if (!raw) continue;
      const absStart = clauseOffset + relStart;
      const absEnd = clauseOffset + relEnd;

      if (isNegatedFeature(normalized, absStart, absEnd) || overlapsAny(findings, absStart, absEnd)) continue;
      if (isNonFeatureChunk(raw, text, absStart, absEnd, reservedSpans)) continue;

      const quote = text.slice(absStart, absEnd);
      const hedged = isHedgedFeature(normalized, absStart, absEnd);
      findings.push({
        label: hedged ? 'UNCLEAR' : 'CONFIRMED',
        text: hedged ? `Not certain: ${quote}` : quote,
        quote, start: absStart, end: absEnd,
        category: 'feature', subType: null, field: 'features', source: 'rules', verified: false,
      });
    }
  }

  // 4. Bulleted feature lists after "Features:", "Requirements:", "Scope:" (never "Out of scope:")
  const bulletHeaderRe = /\b(?:features|requirements|scope|functionality)\s*:\s*\n((?:\s*(?:[-*•]|\d+[.)])\s+[^\n]+\n?){1,15})/gi;
  for (const m of findAll(normalized, bulletHeaderRe)) {
    const beforeHeader = normalized.slice(Math.max(0, m.start - 20), m.start);
    if (/\b(?:out\s+of|not\s+in|outside(?:\s+the)?)\s+$/i.test(beforeHeader)) continue;
    const block = m.match[1];
    const blockOffset = m.start + m.quote.indexOf(block);
    const lineRe = /(?:^|\n)\s*(?:[-*•]|\d+[.)])\s+([^\n]+)/g;
    let lm;
    lineRe.lastIndex = 0;
    while ((lm = lineRe.exec(block)) !== null) {
      const itemText = lm[1].trim();
      const itemOffset = lm[0].indexOf(lm[1]);
      if (!itemText || itemOffset < 0) continue;
      const absStart = blockOffset + lm.index + itemOffset;
      const absEnd = absStart + itemText.length;
      if (isNegatedFeature(normalized, absStart, absEnd) || overlapsAny(findings, absStart, absEnd)) continue;
      if (isNonFeatureChunk(itemText, text, absStart, absEnd, reservedSpans)) continue;
      const quote = text.slice(absStart, absEnd);
      const hedged = isHedgedFeature(normalized, absStart, absEnd);
      findings.push({
        label: hedged ? 'UNCLEAR' : 'CONFIRMED',
        text: hedged ? `Not certain: ${quote}` : quote,
        quote, start: absStart, end: absEnd,
        category: 'feature', subType: null, field: 'features', source: 'rules', verified: false,
      });
    }
  }

  return findings;
}

function extractInformalFeatures(text, existingFeatures = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const seenQuotes = new Set();
  for (const phrase of FEATURE_PHRASES) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi');
    for (const m of findAll(normalized, re)) {
      if (isNegatedFeature(normalized, m.start, m.end)) {
        const excluded = excludedFinding(text, m.start, m.end, 'feature', 'features');
        if (excluded) {
          const existing = findings.find((item) => item.label === 'EXCLUDED' && overlapsAny([item], excluded.start, excluded.end));
          if (!existing) {
            findings.push(excluded);
          } else {
            const parts = existing.text.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
            if (!parts.some((p) => p.toLowerCase() === excluded.text.toLowerCase())) {
              parts.push(excluded.text);
              existing.text = parts.join(', ');
            }
            const nextStart = Math.min(existing.start, excluded.start);
            const nextEnd = Math.max(existing.end, excluded.end);
            if (nextStart !== existing.start || nextEnd !== existing.end) {
              existing.start = nextStart;
              existing.end = nextEnd;
              existing.quote = text.slice(nextStart, nextEnd);
            }
          }
        }
        continue;
      }
      const exactQuote = text.slice(m.start, m.end);
      const spanKey = `feature:${exactQuote}:${m.start}:${m.end}`;
      if (seenQuotes.has(spanKey)) continue;
      const overlaps = existingFeatures.filter((item) => m.start < item.end && item.start < m.end);
      const containsExisting = overlaps.every((item) => m.start <= item.start && item.end <= m.end);
      if (overlaps.length > 0 && !containsExisting) continue;
      seenQuotes.add(spanKey);
      findings.push({
        label: 'CONFIRMED', text: exactQuote, quote: exactQuote, start: m.start, end: m.end,
        category: 'feature', subType: null, field: 'features', source: 'rules', verified: false,
      });
    }
  }
  return findings;
}

function extractContent(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const contentNoun = '(?:(?:website|page|site|app|product)\\s+)?(?:content|copy|text|photos?|images?|pictures?|videos?|assets?|descriptions?|materials?|menu|data)';
  const contentList = `${contentNoun}(?:\\s*(?:,|&|and)\\s*${contentNoun})*`;

  // 1. Provider writes content ("your team will write the page content") — kept first to preserve brief ordering
  const providerRe = new RegExp(
    `\\b(?:your\\s+team|the\\s+developer|you|agency)\\s+(?:will\\s+|need\\s+to\\s+|should\\s+|can\\s+)?(?:write|create|provide|prepare|draft|source)\\s+(?:the\\s+)?${contentList}\\b`,
    'gi'
  );
  for (const m of findAll(normalized, providerRe)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // 2. Client provides text/content/copy (with optional photos/images/descriptions)
  for (const m of findAll(normalized, /\b(?:i'?ll|i\s+will|we'?ll|we\s+will|we\s+can|i\s+can|client\s+will)\s+(?:send|provide|supply|give|share|upload)\s+(?:you\s+)?(?:(?:the|all|our)\s+)?(?:(?:website|page|site|product)\s+)?(?:content|copy|text|descriptions?|details|materials?|menu)(?:\s+(?:and|&|,)\s+(?:photos?|images?|pictures?|videos?|assets?|descriptions?|details|materials?))*\b/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const after = normalized.slice(m.end, Math.min(normalized.length, m.end + 25));
    const isLater = /^\s+(?:later|next\s+\w+|soon|eventually)\b/i.test(after);
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: isLater ? 'UNCLEAR' : 'CONFIRMED',
      text: isLater ? `Content timing unclear: ${quote}` : quote,
      quote, start: m.start, end: m.end,
      category: isLater ? 'content_unclear' : 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // 3. Client provides photos/images (with optional text/copy/content/descriptions)
  for (const m of findAll(normalized, /\b(?:i'?ll|i\s+will|we'?ll|we\s+will|we\s+can|i\s+can|client\s+will)\s+(?:send|provide|supply|give|share|upload)\s+(?:you\s+)?(?:(?:the|all|our)\s+)?(?:(?:website|page|site|product)\s+)?(?:photos?|images?|pictures?|videos?|assets?)(?:\s+(?:and|&|,)\s+(?:content|copy|text|photos?|images?|descriptions?|details|materials?))*\b/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const after = normalized.slice(m.end, Math.min(normalized.length, m.end + 25));
    const isLater = /^\s+(?:later|next\s+\w+|soon|eventually)\b/i.test(after);
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: isLater ? 'UNCLEAR' : 'CONFIRMED',
      text: isLater ? `Content timing unclear: ${quote}` : quote,
      quote, start: m.start, end: m.end,
      category: isLater ? 'content_unclear' : 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // 4. Client already has content ("we already have the photos", "I have the text and images")
  const hasContentRe = new RegExp(
    `\\b(?:i|we)\\s+(?:already\\s+)?have\\s+(?:all\\s+)?(?:the\\s+)?${contentList}\\b`,
    'gi'
  );
  for (const m of findAll(normalized, hasContentRe)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // 5. Provider requested via imperative ("need you to write the copy", "please write the content")
  const askProviderRe = new RegExp(
    `\\b(?:please|need\\s+you\\s+to|want\\s+you\\s+to)\\s+(?:write|create|provide|prepare|draft)\\s+(?:the\\s+)?${contentList}\\b`,
    'gi'
  );
  for (const m of findAll(normalized, askProviderRe)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // 6. Unclear content ("don't have photos yet", "content is not ready")
  const unclearContentRe = /\b(?:(?:don'?t|do\s+not|haven'?t|have\s+not)\s+have\s+(?:the\s+)?(?:photos?|images?|content|copy|text)(?:\s+yet)?|(?:photos?|images?|content|copy|text)\s+(?:is|are)\s+(?:not\s+ready|pending|tbd)|no\s+(?:photos?|images?|content|copy|text)\s+yet)\b/gi;
  for (const m of findAll(normalized, unclearContentRe)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'UNCLEAR', text: `Content needs confirmation: ${quote}`, quote, start: m.start, end: m.end,
      category: 'content_unclear', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractInformalContent(text, existingContent = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const re = /\b(?:i'?ll|i\s+can|i\s+will|we'?ll|we\s+can|we\s+will)\s+(?:share|send|provide|give)\s+(?:the\s+)?(?:logo|photos?|images?|text|copy|videos?|assets?)(?:\s+(?:and|&|,)\s+(?:logo|photos?|images?|text|copy|videos?|assets?))*\b/gi;
  const seenQuotes = new Set();
  for (const m of findAll(normalized, re)) {
    const exactQuote = text.slice(m.start, m.end);
    const spanKey = `content:${exactQuote}:${m.start}:${m.end}`;
    if (seenQuotes.has(spanKey) || overlapsAny(existingContent, m.start, m.end)) continue;
    seenQuotes.add(spanKey);
    findings.push({
      label: 'CONFIRMED', text: exactQuote, quote: exactQuote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }
  return findings;
}

const MONTH_INDEX = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4,
  may: 5, june: 6, jun: 6, july: 7, jul: 7, august: 8, aug: 8,
  september: 9, sep: 9, sept: 9, october: 10, oct: 10, november: 11, nov: 11, december: 12, dec: 12,
};

function daysInMonth(month) {
  if (month === 2) return 29;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

function isValidCalendarDate(quote) {
  // Exact-date matches may include a leading phrase such as "by" or "before".
  // Remove it before parsing so it cannot be mistaken for a month name.
  const dateText = quote.replace(/^(?:(?:by|on|before|until|till)\s+|due(?:\s+on)?\s+|deadline(?:\s+is|:)?\s+|launch(?:\s+on|\s+date)?\s+)/i, '');
  const iso = dateText.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    const month = Number.parseInt(iso[2], 10);
    const day = Number.parseInt(iso[3], 10);
    return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(month);
  }
  const slash = dateText.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/);
  if (slash) {
    const a = Number.parseInt(slash[1], 10);
    const b = Number.parseInt(slash[2], 10);
    const dmyValid = b >= 1 && b <= 12 && a >= 1 && a <= daysInMonth(b);
    const mdyValid = a >= 1 && a <= 12 && b >= 1 && b <= daysInMonth(a);
    return dmyValid || mdyValid;
  }
  const named = dateText.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\b|\b([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (named) {
    const day = Number.parseInt(named[1] || named[4], 10);
    const monthName = (named[2] || named[3] || '').toLowerCase();
    const month = MONTH_INDEX[monthName];
    if (!month) return false;
    return day >= 1 && day <= daysInMonth(month);
  }
  return true;
}

function isHedgedDate(text, start, end) {
  const before = text.slice(Math.max(0, start - 25), start);
  const after = text.slice(end, Math.min(text.length, end + 20));
  if (/\b(?:maybe|perhaps|possibly|probably|hopefully|tentatively?|roughly|around|approx(?:imately)?|not\s+sure(?:\s+(?:about|if))?|if\s+possible)\s*$/i.test(before)) {
    return true;
  }
  if (/^\s*,?\s*(?:if\s+possible|maybe|perhaps|or\s+so|tentative(?:ly)?)\b/i.test(after)) {
    return true;
  }
  return false;
}

function extractDeadline(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  const MONTHS = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)';
  const DAY = '\\d{1,2}(?:st|nd|rd|th)?';
  const YEAR = '(?:,?\\s*\\d{4})?';
  const PREP = '(?:(?:by|on|before|until|till|due(?:\\s+on)?|deadline(?:\\s+is|:)?|launch(?:\\s+on|\\s+date)?)\\s+)?';

  // Exact dates with optional preposition: "by 15 March", "15th March 2026", "before 10 Jan", "20/12/2026", "2026-05-20"
  const exactDateRe = new RegExp(
    `\\b${PREP}(?:${DAY}\\s+${MONTHS}${YEAR}|${MONTHS}\\s+${DAY}${YEAR}|\\d{1,2}[\\/-]\\d{1,2}[\\/-]\\d{2,4}|\\d{4}-\\d{1,2}-\\d{1,2})(?:\\s+tak)?\\b`,
    'gi'
  );
  for (const m of findAll(normalized, exactDateRe)) {
    if (isNegatedBefore(normalized, m.start)) continue;
    const quote = text.slice(m.start, m.end);
    if (!isValidCalendarDate(quote) || isHedgedDate(normalized, m.start, m.end)) {
      addFindingIfNonOverlapping(findings, {
        label: 'UNCLEAR', text: `Deadline needs confirmation: ${quote}`, quote, start: m.start, end: m.end,
        category: 'vague_deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
      });
      continue;
    }
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractVagueDeadline(text, exactDeadlines = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  const vagueDeadlineRe = /\b(?:as\s+soon\s+as\s+possible|as\s+early\s+as\s+possible|at\s+the\s+earliest|asap|soon|quick(?:ly)?|immediately|urgent(?:ly)?|later|fast|jaldi|fatafat|turant|right\s+away|(?:before|by)\s+(?:Diwali|Christmas(?:\s+\d{4})?|Eid|Holi|New\s+Year|Navratri|Pongal|Onam)|(?:by\s+(?:the\s+)?)?(?:end|start|beginning|mid|middle)\s+of\s+(?:the\s+|this\s+|next\s+)?(?:week|month|year|quarter|q[1-4](?:\s+\d{4})?)|(?:within|in)\s+(?:a\s+few|few|a\s+couple\s+of|several|a|one|two|three|four|five|six|\d+(?:\s*(?:-|to)\s*\d+)?)\s+(?:days?|weeks?|months?)|(?:this|next)\s+(?:week|weekend|month|year|quarter|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:by|on)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|q[1-4](?:\s+\d{4})?|(?:flexible|open|tentative)\s+(?:timeline|deadline)|(?:timeline|deadline)\s+is\s+flexible|(?:deadline|timeline|delivery(?:\s+date)?)\s*[:=-]\s*(?:tbd|n\/a|na|unknown|not\s+(?:sure|decided|set|fixed)|flexible|open)|no\s+rush)\b/gi;
  const matches = findAll(normalized, vagueDeadlineRe);
  const seenWords = new Set();
  for (const m of matches) {
    if (overlapsAny(exactDeadlines, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    const key = quote.toLowerCase();
    if (seenWords.has(key)) continue;
    seenWords.add(key);
    findings.push({
      label: 'UNCLEAR', text: `Deadline needs an exact date: ${quote}`, quote, start: m.start, end: m.end,
      category: 'vague_deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractInformalDeadline(text, existingDeadlines = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const seenQuotes = new Set();
  for (const phrase of VAGUE_DEADLINE_PHRASES) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi');
    for (const m of findAll(normalized, re)) {
      if (overlapsAny(existingDeadlines, m.start, m.end)) continue;
      const exactQuote = text.slice(m.start, m.end);
      const spanKey = `vague_deadline:${exactQuote}:${m.start}:${m.end}`;
      if (seenQuotes.has(spanKey)) continue;
      seenQuotes.add(spanKey);
      findings.push({
        label: 'UNCLEAR', text: exactQuote, quote: exactQuote, start: m.start, end: m.end,
        category: 'vague_deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
      });
    }
  }
  return findings;
}

function extractBudget(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // 1. Currency codes before number: "INR 50,000", "USD 1500", "Rs. 25,000", "Rs 8000"
  const currencyRe = /\b(?:INR|USD|EUR|GBP|CAD|AUD|Rs\.?)\s?\d+(?:,\d+)*(?:\.\d{1,2})?(?:\s?(?:k|lakh|lakhs))?(?:\s?(?:[-–—−]|to)\s?(?:INR|USD|EUR|GBP|CAD|AUD|Rs\.?)?\s?\d+(?:,\d+)*(?:\.\d{1,2})?(?:\s?(?:k|lakh|lakhs))?)?\b/gi;
  for (const m of findAll(normalized, currencyRe)) {
    if (isNegatedBefore(normalized, m.start)) continue;
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  // 2. Currency symbols before number (NO \b before symbol so "$2000" and "₹50,000" match!): "$2000", "₹50,000", "$1,000 - $2,000", "€2,500 – €3,000"
  const symbolRe = /(?:[$₹€£])\s?\d+(?:,\d+)*(?:\.\d{1,2})?(?:\s?(?:k|K|M|lakh|lakhs|cr|crore))?(?:\s?(?:[-–—−]|to)\s?(?:[$₹€£])?\s?\d+(?:,\d+)*(?:\.\d{1,2})?(?:\s?(?:k|K|M|lakh|lakhs))?)?/g;
  for (const m of findAll(normalized, symbolRe)) {
    if (isNegatedBefore(normalized, m.start)) continue;
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  // 3. Number followed by currency/unit: "50000 INR", "20k USD", "2 lakhs", "500 dollars", "2,500 - 3,000 EUR"
  const suffixRe = /\b\d+(?:,\d+)*(?:\.\d{1,2})?(?:\s?(?:[-–—−]|to)\s?\d+(?:,\d+)*(?:\.\d{1,2})?)?\s?(?:k\s+(?:INR|USD|EUR|GBP|CAD|AUD|rupees?|dollars?)|lakh|lakhs|INR|USD|EUR|GBP|CAD|AUD|dollars?|rupees?)\b/gi;
  for (const m of findAll(normalized, suffixRe)) {
    if (isNegatedBefore(normalized, m.start)) continue;
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  // 4. "budget is 30k", "budget 1.5L", "budget around 40-50k" (ignore non-money units like "budget 2 weeks" or "cost of 1 item")
  const budgetWordRe = /\b(?:budget|price|cost)\s*(?:is|of|:)?\s*(?:around|about|approx\.?|under|up\s+to|max)?\s*(\d+(?:,\d+)*(?:\.\d{1,2})?\s?[kl]|\d+(?:,\d+)*(?:\.\d{1,2})?)(?:\s?(?:[-–—−]|to)\s?\d+(?:,\d+)*(?:\.\d{1,2})?\s?[kl]?)?(?!\s*(?:days?|weeks?|months?|years?|pages?|items?|products?|users?|people|mistakes?|revisions?|rounds?|concepts?|stars?|%))\b/gi;
  for (const m of findAll(normalized, budgetWordRe)) {
    if (isNegatedBefore(normalized, m.start) || overlapsAny(findings, m.start, m.end)) continue;
    const numToken = m.match[1].replace(/,/g, '').toLowerCase();
    const hasMultiplier = /[kl]\b/i.test(m.quote);
    if (!hasMultiplier && Number.parseFloat(numToken) < 10) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractInformalBudget(text, exactBudgets = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const seenQuotes = new Set();
  for (const phrase of VAGUE_BUDGET_PHRASES) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi');
    for (const m of findAll(normalized, re)) {
      if (overlapsAny(exactBudgets, m.start, m.end)) continue;
      const exactQuote = text.slice(m.start, m.end);
      const spanKey = `vague_budget:${exactQuote}:${m.start}:${m.end}`;
      if (seenQuotes.has(spanKey)) continue;
      seenQuotes.add(spanKey);
      findings.push({
        label: 'UNCLEAR', text: exactQuote, quote: exactQuote, start: m.start, end: m.end,
        category: 'vague_budget', subType: null, field: 'budget', source: 'rules', verified: false,
      });
    }
  }
  const kvVagueBudgetRe = /\b(?:budget|price|cost)\s*[:=-]\s*(?:tbd|n\/a|na|unknown|not\s+(?:sure|decided|set|fixed)|flexible|open)\b/gi;
  for (const m of findAll(normalized, kvVagueBudgetRe)) {
    if (overlapsAny(exactBudgets, m.start, m.end) || overlapsAny(findings, m.start, m.end)) continue;
    const exactQuote = text.slice(m.start, m.end);
    findings.push({
      label: 'UNCLEAR', text: exactQuote, quote: exactQuote, start: m.start, end: m.end,
      category: 'vague_budget', subType: null, field: 'budget', source: 'rules', verified: false,
    });
  }
  return findings;
}

function extractRevisions(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const countToken = `(?:unlimited|\\d+|${Object.keys(NUMBER_WORDS).filter((w) => NUMBER_WORDS[w] > 0).join('|')})`;
  const revRe = new RegExp(
    `\\b(?:${countToken}\\s+(?:revision\\s+rounds?|rounds?\\s+of\\s+(?:revisions?|edits?|changes?|iterations?)|revisions?|edits?)|revisions?\\s*:\\s*(?:\\d+|unlimited))\\b`,
    'gi'
  );

  for (const m of findAll(normalized, revRe)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'revisions', subType: 'revisions', field: 'revisions', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractDefinitionOfDone(text, fields) {
  if (!fields.includes('definition_of_done')) return [];
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // "Acceptance criteria: live on my domain bakery.com" / "Definition of done: ..."
  const headerValueRe = /\b(?:definition\s+of\s+done|acceptance\s+criteria|success\s+criteria)\s*[:=-]\s*((?:[^\n.!?;]|\.(?=[a-z0-9])){3,180})/gi;
  for (const m of findAll(normalized, headerValueRe)) {
    const captured = m.match[1].trim();
    if (!captured || /^(?:tbd|n\/a|na|unknown|not\s+(?:sure|decided)|none)$/i.test(captured)) continue;
    const offset = m.quote.indexOf(m.match[1]);
    if (offset < 0) continue;
    const start = m.start + offset;
    const end = start + captured.length;
    const quote = text.slice(start, end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start, end,
      category: 'definition_of_done', subType: 'definition_of_done', field: 'definition_of_done', source: 'rules', verified: false,
    });
  }

  for (const m of findAll(normalized, /\b(?:definition of done|acceptance criteria|success criteria)\b/gi)) {
    const after = normalized.slice(m.end);
    if (/^\s*[:=-]\s*\S/.test(after)) continue;
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'definition_of_done', subType: 'definition_of_done', field: 'definition_of_done', source: 'rules', verified: false,
    });
  }

  for (const m of findAll(normalized, /\b(?:success\s+means|done\s+when|ready\s+when|complete\s+when|launch\s+ready\s+when|goal\s+is)\s+(?:[^\n.!?;]|\.(?=[a-z0-9]))+/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end).trim();
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.start + quote.length,
      category: 'definition_of_done', subType: 'definition_of_done', field: 'definition_of_done', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractDomainHosting(text, fields) {
  if (!fields.includes('domain_hosting')) return [];
  const findings = [];
  const normalized = normalizeApostrophes(text);

  const unclearRe = /\b(?:(?:don'?t|do\s+not|no|haven'?t)\s+(?:have\s+)?(?:a\s+)?(?:domain|hosting)(?:\s+(?:and|or)\s+(?:domain|hosting))?(?:\s+yet)?|need\s+(?:help\s+with\s+)?(?:a\s+)?(?:domain|hosting)(?:\s+(?:and|or)\s+(?:domain|hosting))?)\b/gi;
  for (const m of findAll(normalized, unclearRe)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'UNCLEAR', text: `Domain/hosting needs confirmation: ${quote}`, quote, start: m.start, end: m.end,
      category: 'domain_hosting', subType: null, field: 'domain_hosting', source: 'rules', verified: false,
    });
  }

  for (const m of findAll(normalized, /\b(?:(?:my|our|the)\s+)?domain(?:\s+name)?(?:\s*(?:is|:)\s*|\s+)(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'domain_hosting', subType: null, field: 'domain_hosting', source: 'rules', verified: false,
    });
  }

  for (const m of findAll(normalized, /\b(?:domain(?:\s+name)?|hosting|vercel|netlify|hostinger|godaddy|bluehost|cloudflare)\b/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'domain_hosting', subType: null, field: 'domain_hosting', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractLogoFields(text, fields) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  if (fields.includes('company_name')) {
    const nameRe = /\b(?:(?:company|brand|business|startup|app|project)\s+name\s*(?:is|:)|called|named)\s+["']?([A-Za-z0-9&][A-Za-z0-9&\s'.-]{1,40}?)["']?(?=[,.!?\n]|$|\s+(?:and|with|for|by|budget|use|need)\b)/gi;
    for (const m of findAll(normalized, nameRe)) {
      const captured = m.match[1].trim();
      if (!captured) continue;
      const offset = m.quote.indexOf(m.match[1]);
      if (offset < 0) continue;
      const start = m.start + offset;
      const end = start + captured.length;
      const quote = text.slice(start, end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start, end,
        category: 'company_name', subType: null, field: 'company_name', source: 'rules', verified: false,
      });
    }

    // Capitalized subject at sentence start: "ZeroGravity is a newly launched luxury clothing startup..."
    const subjectNameRe = /(?:^|[.!?\n]\s*)([A-Z][A-Za-z0-9&.-]{1,30})\s+is\s+(?:a|an)\s+(?:newly\s+launched\s+)?(?:[a-z]+\s+){0,3}(?:startup|company|brand|business|agency|platform|store|studio|firm|cloud\s+kitchen|app)\b/g;
    for (const m of findAll(text, subjectNameRe)) {
      const captured = m.match[1].trim();
      if (!captured || /^(?:It|This|That|There|Here|Our|My|The|We|They)$/i.test(captured)) continue;
      const offset = m.quote.indexOf(m.match[1]);
      if (offset < 0) continue;
      const start = m.start + offset;
      const end = start + captured.length;
      const quote = text.slice(start, end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start, end,
        category: 'company_name', subType: null, field: 'company_name', source: 'rules', verified: false,
      });
    }
  }

  if (fields.includes('usage')) {
    const useClauseRe = /\b(?:use(?:\s+it)?|used|using)\s+(?:on|for|in)\s+([^.!?\n]+?)(?=\s+(?:by|before|budget|send|provide|deliver)|[.!?\n]|$)/gi;
    for (const m of findAll(normalized, useClauseRe)) {
      const captured = m.match[1].trim();
      if (!captured) continue;
      const offset = m.quote.indexOf(m.match[1]);
      if (offset < 0) continue;
      const start = m.start + offset;
      const end = start + captured.length;
      const quote = text.slice(start, end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start, end,
        category: 'usage', subType: null, field: 'usage', source: 'rules', verified: false,
      });
    }

    const usageWordsRe = /\b(?:packaging|merchandise|t-?shirts?|business\s+cards?|signage|social\s+media|instagram|print\s+and\s+web|web\s+and\s+print|app\s+icon|letterhead)\b/gi;
    for (const m of findAll(normalized, usageWordsRe)) {
      if (overlapsAny(findings, m.start, m.end)) continue;
      const quote = text.slice(m.start, m.end);
      findings.push({
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'usage', subType: null, field: 'usage', source: 'rules', verified: false,
      });
    }
  }

  if (fields.includes('file_formats')) {
    const formatRe = /\b(?:SVG|PNG|PDF|AI|EPS|PSD|JPG|JPEG|WebP|vector\s+files?|source\s+files?)(?:\s*(?:,|and|&|\/)\s*(?:SVG|PNG|PDF|AI|EPS|PSD|JPG|JPEG|WebP|vector\s+files?|source\s+files?))*\b/gi;
    for (const m of findAll(normalized, formatRe)) {
      const quote = text.slice(m.start, m.end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'file_formats', subType: null, field: 'file_formats', source: 'rules', verified: false,
      });
    }
  }

  if (fields.includes('concepts')) {
    const conceptsRe = /\b(?:\d+|one|two|three|four|five|six|multiple)\s+(?:logo\s+)?(?:concepts?|options?|variations?|directions?|drafts?)\b/gi;
    for (const m of findAll(normalized, conceptsRe)) {
      const quote = text.slice(m.start, m.end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'concepts', subType: null, field: 'concepts', source: 'rules', verified: false,
      });
    }
  }

  return findings;
}

function extractOffering(text, fields) {
  if (!fields.includes('offering')) return [];
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // "is a newly launched luxury clothing startup operating in Pune"
  const isARe = /\bis\s+(?:a|an)\s+([^.!?\n]{3,90}?)(?=[.!?\n]|$)/gi;
  for (const m of findAll(normalized, isARe)) {
    const captured = m.match[1].trim();
    const offset = m.quote.indexOf(m.match[1]);
    if (!captured || offset < 0) continue;
    const start = m.start + offset;
    const end = start + captured.length;
    const quote = text.slice(start, end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start, end,
      category: 'offering', subType: null, field: 'offering', source: 'rules', verified: false,
    });
  }

  // "The company sells premium designer clothing" / "develops smart indoor gardening kits"
  const sellsRe = /\b(?:the\s+company|the\s+startup|the\s+brand|it|we|they)\s+(?:sells|offers|provides|develops|manufactures|builds|creates|makes|runs|operates)\s+([^.,;!?\n]{3,80})/gi;
  for (const m of findAll(normalized, sellsRe)) {
    const captured = m.match[1].trim();
    const offset = m.quote.indexOf(m.match[1]);
    if (!captured || offset < 0) continue;
    const start = m.start + offset;
    const end = start + captured.length;
    const quote = text.slice(start, end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start, end,
      category: 'offering', subType: null, field: 'offering', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractProblems(text, fields) {
  if (!fields.includes('problems')) return [];
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // 1. Metric drops / churn ("sales have dropped by 85% in the last three months", "40% user churn")
  const metricPatterns = [
    /\b(?:sales|revenue|traffic|orders?|conversions?|engagement|retention|users?|customers?)\s+(?:have\s+|has\s+)?(?:dropped|fallen|declined|decreased|plummeted|shrunk|gone\s+down)(?:\s+by)?\s+[^.,;!?\n]{1,60}/gi,
    /\b\d+%\s+(?:user\s+|customer\s+)?(?:churn|drop|decline|bounce\s+rate|cancellation\s+rate)\b/gi,
  ];
  for (const re of metricPatterns) {
    for (const m of findAll(normalized, re)) {
      const quote = text.slice(m.start, m.end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'problems', subType: null, field: 'problems', source: 'rules', verified: false,
      });
    }
  }

  // 2. Lists of complaints / issues / challenges ("complaints about X, Y, and Z", "facing issues with X, Y")
  const complaintClauseRe = /\b(?:complaints?\s+(?:about|regarding|of|on)|facing\s+(?:issues?\s+(?:with|like)|challenges?\s+(?:with|like))?|struggling\s+with|issues?\s+(?:with|like|include)|problems?\s+(?:with|like|include)|pain\s+points?\s*(?:are|include|:))\s+([^.!?\n;]{1,250})/gi;
  for (const m of findAll(normalized, complaintClauseRe)) {
    const clauseText = m.match[1];
    const clauseOffset = m.start + m.quote.indexOf(clauseText);
    const delimRe = /\s*(?:,|&|\band\b)\s*/gi;
    let cursor = 0;
    let dm;
    delimRe.lastIndex = 0;
    const segments = [];
    while ((dm = delimRe.exec(clauseText)) !== null) {
      if (dm.index > cursor) segments.push({ raw: clauseText.slice(cursor, dm.index), relStart: cursor });
      cursor = dm.index + dm[0].length;
    }
    if (cursor < clauseText.length) segments.push({ raw: clauseText.slice(cursor), relStart: cursor });

    for (const seg of segments) {
      let raw = seg.raw;
      let relStart = seg.relStart;
      let relEnd = relStart + raw.length;
      const leadStrip = raw.match(/^(?:\s+|(?:and|also)\s+)+/i);
      if (leadStrip) {
        relStart += leadStrip[0].length;
        raw = raw.slice(leadStrip[0].length);
      }
      const trailTrim = raw.match(/\s+$/);
      if (trailTrim) {
        relEnd -= trailTrim[0].length;
        raw = raw.slice(0, raw.length - trailTrim[0].length);
      }
      if (!raw || raw.length < 3 || wordsCount(raw) > 8) continue;
      const absStart = clauseOffset + relStart;
      const absEnd = clauseOffset + relEnd;
      if (overlapsAny(findings, absStart, absEnd)) continue;
      const quote = text.slice(absStart, absEnd);
      findings.push({
        label: 'CONFIRMED', text: quote, quote, start: absStart, end: absEnd,
        category: 'problems', subType: null, field: 'problems', source: 'rules', verified: false,
      });
    }
  }

  // 3. Standalone problem phrases when not captured above
  const standaloneProblemRe = /\b(?:high\s+(?:order\s+)?cancellation\s+rates?|slow\s+delivery(?:\s+times?)?|delayed\s+deliveries|poor\s+(?:fabric\s+)?quality|low\s+repeat\s+customers?|user\s+churn|declining\s+sales|misleading\s+advertisements?|expensive\s+products?)\b/gi;
  for (const m of findAll(normalized, standaloneProblemRe)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'problems', subType: null, field: 'problems', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractTargetAudience(text, fields) {
  if (!fields.includes('target_audience')) return [];
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const audienceRe = /\b(?:target\s+(?:audience|customers?|users?|market)|audience)\s*(?:are|is|:)\s*([^.!?\n;]{2,80})/gi;
  for (const m of findAll(normalized, audienceRe)) {
    const captured = m.match[1].trim();
    const offset = m.quote.indexOf(m.match[1]);
    if (!captured || offset < 0) continue;
    const start = m.start + offset;
    const end = start + captured.length;
    const quote = text.slice(start, end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start, end,
      category: 'target_audience', subType: null, field: 'target_audience', source: 'rules', verified: false,
    });
  }
  return findings;
}

const DEADLINE_VAGUE_WORDS = new Set([
  'asap', 'as soon as possible', 'soon', 'quickly', 'quick', 'immediately',
  'urgent', 'later', 'fast', 'jaldi', 'fatafat', 'turant',
]);

function extractStyle(text, type) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // Skip design-word flagging on business-problem statements unless design/UI/branding is explicitly discussed
  if (type === 'problem' && !/\b(?:design|look|feel|style|ui|ux|layout|theme|brand(?:ing)?|colou?rs?|visual|logo|website|app)\b/i.test(normalized)) {
    return findings;
  }

  // Concrete design specifications (CONFIRMED)
  const concreteDesignPatterns = [
    /#[0-9a-f]{3,6}\b/gi,
    /\b(?:dark\s+mode|light\s+mode|dark\s+theme|light\s+theme|material\s+design|flat\s+design)\b/gi,
    /\b(?:blue|red|green|black|white|gold|purple|orange|pink|navy|yellow|teal|pastel|warm|cool|neutral|monochrome|vibrant|muted|earth\s+tones?)(?:\s+(?:and|&|,)\s+(?:blue|red|green|black|white|gold|purple|orange|pink|navy|yellow|teal|grey|gray|cream|beige|warm|cool|neutral))*\s+(?:colou?rs?|palette|theme|scheme|tones?)\b/gi,
    /\b(?:follow\s+(?:our|the)\s+brand\s+guidelines|match\s+(?:our|the)\s+existing\s+brand|already\s+have\s+figma(?:\s+(?:designs?|files?))?|figma\s+(?:designs?|files?))\b/gi,
    /\b(?:like|similar\s+to|inspired\s+by|reference(?:s|\s+sites?)?(?:\s*(?:is|are|:))?|inspiration(?:\s*(?:is|:))?)\s+(?:https?:\/\/[^\s,;]+|(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s,;]*)?)/gi,
    /\bhttps?:\/\/[^\s,]+/gi,
  ];
  for (const re of concreteDesignPatterns) {
    for (const m of findAll(normalized, re)) {
      if (isNegatedFeature(normalized, m.start, m.end) || isHedgedFeature(normalized, m.start, m.end)) continue;
      const quote = text.slice(m.start, m.end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'design', subType: null, field: 'design', source: 'rules', verified: false,
      });
    }
  }

  // Vague style words (UNCLEAR) — mask URLs/emails/tags so domain words are not flagged
  const vagueSource = normalizeApostrophes(maskNonRequirementTokens(text, { maskHexAndUrls: true }));
  const vague = detectVagueWords(vagueSource);
  const seenWords = new Set();
  for (const v of vague) {
    const word = v.word.toLowerCase();
    // Skip time words - they are handled by extractVagueDeadline
    if (DEADLINE_VAGUE_WORDS.has(word)) continue;
    if (isNegatedBefore(vagueSource, v.start)) continue;
    // Skip "premium" when describing physical goods/clothing rather than visual design
    if (word === 'premium' && /^\s+(?:designer\s+)?(?:clothing|apparel|fashion|food|coffee|tea|fabric|quality|products?|goods|ingredients|service|tier|plan|membership)\b/i.test(normalized.slice(v.end))) {
      continue;
    }
    if (seenWords.has(word)) continue;
    seenWords.add(word);
    const quote = text.slice(v.start, v.end);
    findings.push({
      label: 'UNCLEAR', text: word, quote, start: v.start, end: v.end,
      category: 'vague', subType: null, field: 'design', source: 'rules', verified: false,
    });
  }

  return findings;
}

function extractOutOfScope(text, existingExcluded = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  const addSegment = (rawSeg, absStart, absEnd) => {
    const cleaned = rawSeg.trim();
    if (!cleaned || /^(?:none|nothing|n\/a|na|tbd)$/i.test(cleaned)) return;
    if (overlapsAny(existingExcluded, absStart, absEnd) || overlapsAny(findings, absStart, absEnd)) return;
    const quote = text.slice(absStart, absEnd);
    findings.push({
      label: 'EXCLUDED', text: quote, quote, start: absStart, end: absEnd,
      category: 'out_of_scope', subType: null, field: null, source: 'rules', verified: false,
    });
  };

  const inlineRe = /(?:^|\n|[.!?;]\s*)\s*(?:out\s+of\s+scope|not\s+in\s+scope|outside\s+(?:the\s+)?scope|exclusions?)\s*[:=-]\s*([^\n.!?;]{2,250})/gi;
  for (const m of findAll(normalized, inlineRe)) {
    const body = m.match[1];
    const bodyOffset = m.start + m.quote.indexOf(body);
    const delimRe = /\s*(?:,|&|\band\b)\s*/gi;
    let cursor = 0;
    let dm;
    delimRe.lastIndex = 0;
    const segs = [];
    while ((dm = delimRe.exec(body)) !== null) {
      if (dm.index > cursor) segs.push({ raw: body.slice(cursor, dm.index), relStart: cursor });
      cursor = dm.index + dm[0].length;
    }
    if (cursor < body.length) segs.push({ raw: body.slice(cursor), relStart: cursor });
    for (const seg of segs) {
      const lead = seg.raw.match(/^\s*/)[0].length;
      const trail = seg.raw.match(/\s*$/)[0].length;
      const absStart = bodyOffset + seg.relStart + lead;
      const absEnd = bodyOffset + seg.relStart + seg.raw.length - trail;
      if (absEnd > absStart) addSegment(seg.raw, absStart, absEnd);
    }
  }

  const bulletRe = /(?:^|\n)\s*(?:out\s+of\s+scope|not\s+in\s+scope|outside\s+(?:the\s+)?scope|exclusions?)\s*[:=-]?\s*\n((?:\s*(?:[-*•]|\d+[.)])\s+[^\n]+\n?){1,15})/gi;
  for (const m of findAll(normalized, bulletRe)) {
    const block = m.match[1];
    const blockOffset = m.start + m.quote.indexOf(block);
    const lineRe = /(?:^|\n)\s*(?:[-*•]|\d+[.)])\s+([^\n]+)/g;
    let lm;
    lineRe.lastIndex = 0;
    while ((lm = lineRe.exec(block)) !== null) {
      const itemText = lm[1].trim();
      const itemOffset = lm[0].indexOf(lm[1]);
      if (!itemText || itemOffset < 0) continue;
      const absStart = blockOffset + lm.index + itemOffset;
      const absEnd = absStart + itemText.length;
      addSegment(itemText, absStart, absEnd);
    }
  }

  return findings;
}

function remapFinding(item, zw, originalText) {
  if (!item || typeof item.start !== 'number' || typeof item.end !== 'number' || item.end <= item.start) {
    return item;
  }
  const origStart = zw.startMap[item.start];
  const origEnd = zw.endMap[item.end - 1];
  if (typeof origStart !== 'number' || typeof origEnd !== 'number') return item;
  const origQuote = originalText.slice(origStart, origEnd);
  return {
    ...item,
    text: item.text === item.quote ? origQuote : item.text,
    quote: origQuote,
    start: origStart,
    end: origEnd,
  };
}

function classifyRequest(text) {
  const localized = analyzeLocalizedText(text);
  const zw = stripZeroWidthWithMap(text);
  const workingText = zw.stripped;
  const maskedCore = maskNonRequirementTokens(workingText, { maskHexAndUrls: true });
  const maskedStyle = maskNonRequirementTokens(workingText, { maskHexAndUrls: false });

  const content = extractContent(maskedCore);
  const informalContent = extractInformalContent(maskedCore, content);
  const contentSpans = [...content, ...informalContent];

  const detectedType = detectType(maskedCore, contentSpans);
  const hasLocalizedDeliverable = localized.findings.some((item) => item.category === 'deliverable' && item.label === 'CONFIRMED');
  const hasDevanagari = /\p{Script=Devanagari}/u.test(workingText);
  const mixedScriptRequest = hasDevanagari && /\b(?:website|web\s*site|logo)\b/i.test(maskedCore) && /(?:चाहिए|हवी|हवा|हवे|पाहिजे)/u.test(workingText);
  const type = hasDevanagari && !hasLocalizedDeliverable && !mixedScriptRequest
    ? 'generic'
    : detectedType === 'generic' && localized.type !== 'generic' ? localized.type : detectedType;
  const fields = [...TYPE_FIELDS[type]];
  for (const localField of localized.findings.map((item) => item.field)) {
    if (localField && !fields.includes(localField)) fields.push(localField);
  }

  const deliverables = extractDeliverable(maskedCore, type, contentSpans, workingText);
  const pages = extractPages(maskedCore, fields);
  const exactDeadlines = extractDeadline(maskedCore);
  const vagueDeadlines = extractVagueDeadline(maskedCore, exactDeadlines);
  const informalDeadlines = extractInformalDeadline(maskedCore, [...exactDeadlines, ...vagueDeadlines]);
  const budgets = extractBudget(maskedCore);
  const informalBudgets = extractInformalBudget(maskedCore, budgets);
  const revisions = extractRevisions(maskedCore);
  const definitionOfDone = extractDefinitionOfDone(maskedCore, fields);
  const domainHosting = extractDomainHosting(maskedCore, fields);
  const logoFields = extractLogoFields(maskedCore, fields);
  const offering = extractOffering(maskedCore, fields);
  const problems = extractProblems(maskedCore, fields);
  const targetAudience = extractTargetAudience(maskedCore, fields);
  const style = extractStyle(maskedStyle, type);

  const reservedForFeatures = [
    ...deliverables, ...pages, ...content, ...informalContent,
    ...exactDeadlines, ...vagueDeadlines, ...informalDeadlines,
    ...budgets, ...informalBudgets, ...revisions, ...domainHosting,
    ...definitionOfDone, ...logoFields, ...offering, ...problems, ...targetAudience, ...style,
  ];
  const features = type === 'problem' ? [] : extractFeatures(maskedCore, reservedForFeatures);
  const informalFeatures = type === 'problem' ? [] : extractInformalFeatures(maskedCore, features);
  const existingExcluded = [...deliverables, ...features, ...informalFeatures].filter((item) => item.label === 'EXCLUDED');
  const outOfScope = extractOutOfScope(maskedCore, existingExcluded);

  const coreFindings = [
    ...deliverables,
    ...pages,
    ...features,
    ...content,
    ...informalFeatures,
    ...informalContent,
    ...exactDeadlines,
    ...budgets,
    ...revisions,
    ...definitionOfDone,
    ...domainHosting,
    ...logoFields,
    ...offering,
    ...problems,
    ...targetAudience,
    ...vagueDeadlines,
    ...informalDeadlines,
    ...informalBudgets,
    ...style,
    ...outOfScope,
  ].map((item) => remapFinding(item, zw, text));

  const allFindings = [
    ...localized.findings,
    ...coreFindings,
  ];

  // Dedupe: same field + normalized phrase → keep first occurrence
  const seen = new Set();
  const deduped = [];
  for (const f of allFindings) {
    const key = `${f.category}:${normalizeApostrophes(f.text).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(f);
  }

  // Safeguard 1: same field + identical quote+offsets → keep the longer/more specific text
  const seenSpan = new Set();
  const spanDeduped = [];
  for (const f of deduped) {
    if (f.label === 'MISSING') { spanDeduped.push(f); continue; }
    const spanKey = `${f.field || f.category}:${f.quote}:${f.start}:${f.end}`;
    if (seenSpan.has(spanKey)) {
      const idx = spanDeduped.findIndex((g) => (g.field || g.category) === (f.field || f.category) && g.quote === f.quote && g.start === f.start && g.end === f.end);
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
