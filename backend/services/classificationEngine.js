const { detectVagueWords } = require('./vagueWordDetector');
const { normalizeWithMap } = require('../utils/normalizer');

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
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

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeApostrophes(text) {
  return text.replace(/\u2019/g, "'").replace(/\u2018/g, "'");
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

function detectType(text) {
  if (/\b(?:website|web\s*site|web\s*page|webpage|landing\s*page|online\s+store|e-?commerce\s+(?:store|site|website)|ecommerce\s+(?:store|site|website)|shopify\s+store|wordpress\s+site)\b/iu.test(text)) {
    return 'website';
  }
  if (/\bsite\b/iu.test(text)) return 'website';
  if (/\blogo\b/iu.test(text)) return 'logo';
  return 'generic';
}

function extractDeliverable(text, type) {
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
    const quote = text.slice(start, websiteEnd);
    findings.push({
      label: 'CONFIRMED', text: 'website for a shop', quote, start, end: websiteEnd,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // 2. "<deliverable noun> for <target>" (works with or without my/our/the/a and at end of string)
  const nounForTargetRe = new RegExp(
    `\\b(?:${DELIVERABLE_MODIFIER_GROUP}\\s+)?${DELIVERABLE_NOUN_GROUP}\\s+for\\s+(?!(?:me|us|you|now|free|example|around\\s+(?:[$₹€£]|\\d)|under\\s+(?:[$₹€£]|\\d)|[$₹€£]|\\d+\\s*(?:days?|weeks?|months?|pages?|products?|k|usd|inr|eur|gbp|dollars?|rupees?))\\b)(?:(?:my|our|the|a|an)\\s+)?[^\\n,.!?;]+`,
    'gi'
  );
  for (const m of findAll(normalized, nounForTargetRe)) {
    const phrase = trimDeliverablePhrase(m.quote);
    if (!phrase || /\bfor\s*$/i.test(phrase)) continue;
    const start = m.start;
    const end = start + phrase.length;
    if (overlapsAny(findings, start, end)) continue;
    const quote = text.slice(start, end);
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
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // 4. Standalone deliverable nouns ("website", "site", "logo", "landing page", "dashboard", "mobile app", etc.)
  const standaloneNounRe = new RegExp(`\\b${DELIVERABLE_NOUN_GROUP}\\b`, 'gi');
  for (const m of findAll(normalized, standaloneNounRe)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  // 5. General verb-object fallback if no known deliverable noun was found (handles novel project ideas)
  if (findings.length === 0) {
    const verbFallbackRe = /\b(?:i|we|that|which|it|startup|company|app|platform|product|service)?\s*(?:need|needs|want|wants|would\s+like|require|requires|looking\s+for|build|builds|create|creates|make|makes|design|designs|develop|develops|offer|offers|provide|provides|redesign|revamp)\s+(?:to\s+(?:build|create|make|design|develop)\s+)?(?:a|an|the|my|our)?\s*([a-z0-9][a-z0-9\s\/-]{2,80}?)(?=\s+(?:with|by|before|until|till|that|which|where|including|asap|soon|quickly|quick|urgent|immediately|jaldi|budget|deadline|and\s+(?:i|we|it|make|need|want|deliver|include|provide))|[,.!?;]|$)/gi;
    for (const m of findAll(normalized, verbFallbackRe)) {
      const captured = m.match[1].trim();
      const lower = captured.toLowerCase();
      if (!captured || NON_DELIVERABLE_STOP_WORDS.has(lower)) continue;
      if (/^(?:modern|simple|nice|good|clean|fast|quick|new|small|big)\s*$/i.test(lower)) continue;
      if (/^(?:\$|₹|€|£|\d)/.test(captured)) continue;
      const words = captured.split(/\s+/);
      if (words.length > 12) continue;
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
      if (!captured || NON_DELIVERABLE_STOP_WORDS.has(captured.toLowerCase())) continue;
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

  // "5 to 7 pages", "5-7 pages"
  for (const m of findAll(normalized, /\b\d+\s*(?:-|to)\s*\d+\s*-?\s*pages?\b/gi)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'pages', subType: 'pages', field: 'pages', source: 'rules', verified: false,
    });
  }

  // "5 pages", "5-page", "10+ pages"
  for (const m of findAll(normalized, /\b\d+\+?\s*-?\s*pages?\b/gi)) {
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
  if (/\b(?:chahiye|banana|look|feel|design)\b/i.test(lower)) return true;
  if (overlapsAny(reservedSpans, start, end)) return true;
  return false;
}

function extractFeatures(text, reservedSpans = []) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // 1. "online order form" / "order form" (keeps subType: 'order_form' for S1 question trigger)
  for (const m of findAll(normalized, /\b(?:online\s+)?order\s+form\b/gi)) {
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'feature', subType: 'order_form', field: 'features', source: 'rules', verified: false,
    });
  }

  // 2. Expanded known feature dictionary
  const knownFeaturePatterns = [
    /\b(?:online\s+ordering(?:\s+system)?|shopping\s+cart|cart|upi\s+payments?|payment\s+gateway|payment\s+integration|online\s+payments?|payments?|razorpay|stripe|paypal|checkout|wishlist|coupons?|discounts?|invoicing|billing|subscriptions?|product\s+catalog)\b/gi,
    /\b(?:user\s+login|login|sign\s*-?\s*up|signup|sign\s*-?\s*in|registration|user\s+accounts?|user\s+profiles?|authentication|otp(?:\s+login|\s+verification)?|role-?based\s+access|user\s+roles?)\b/gi,
    /\b(?:appointment\s+booking|table\s+booking|reservations?|booking|scheduling|calendar(?:\s+integration)?|contact\s+form|inquiry\s+form|enquiry\s+form|lead\s+form|feedback\s+form|email\s+signup)\b/gi,
    /\b(?:photo\s+gallery|gallery|blog|testimonials?|reviews?|ratings?|faq|pricing\s+(?:table|section|page)|newsletter)\b/gi,
    /\b(?:search(?:\s+bar)?|filters?|sorting|dark\s+mode|multi-?language|multilingual|google\s+maps?|maps?|location\s+tracking|responsive(?:\s+design)?|mobile-?friendly|seo)\b/gi,
    /\b(?:push\s+notifications?|email\s+notifications?|notifications?|email\s+alerts?|sms(?:\s+alerts)?|whatsapp\s+integration|live\s+chat|chatbot|chat)\b/gi,
    /\b(?:admin\s+panel|admin\s+dashboard|dashboard|analytics|charts?|reports?|reporting|csv\s+export|pdf\s+export|export|live\s+tracking|order\s+tracking|tracking|file\s+upload|upload|api\s+integration|crm\s+integration)\b/gi,
  ];

  for (const re of knownFeaturePatterns) {
    for (const m of findAll(normalized, re)) {
      if (overlapsAny(findings, m.start, m.end) || overlapsAny(reservedSpans, m.start, m.end)) continue;
      const quote = text.slice(m.start, m.end);
      findings.push({
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'feature', subType: null, field: 'features', source: 'rules', verified: false,
      });
    }
  }

  // 3. Clause-based feature extractor for custom capabilities ("with X, Y, and Z", "should have ...", "including ...", "products include ...")
  const clauseIntroRe = /\b(?:with|should\s+have|must\s+have|needs?\s+to\s+have|including|featuring|features?\s*(?:like|such\s+as|include|:)|(?:products?|services?|solutions?)\s+include|include|includes|supports?)\s+([^.!?\n;]+)/gi;
  for (const m of findAll(normalized, clauseIntroRe)) {
    const clauseText = m.match[1];
    const clauseOffset = m.start + m.quote.indexOf(clauseText);

    // Split clause on commas, " and ", " & " while preserving exact character offsets
    const partRe = /[^,&]+?(?=\s*(?:,|&|\band\b|\baur\b)\s*|$)/gi;
    let partMatch;
    partRe.lastIndex = 0;
    while ((partMatch = partRe.exec(clauseText)) !== null) {
      if (partMatch[0].length === 0) {
        partRe.lastIndex += 1;
        continue;
      }
      let raw = partMatch[0];
      let relStart = partMatch.index;
      let relEnd = relStart + raw.length;

      // Trim leading whitespace and connectors/articles ("and ", "a ", "an ", "the ", "also ")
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

      // Skip if this span already overlaps a known feature or reserved span (deadline/budget/deliverable/content)
      if (overlapsAny(findings, absStart, absEnd)) continue;
      if (isNonFeatureChunk(raw, text, absStart, absEnd, reservedSpans)) continue;

      const quote = text.slice(absStart, absEnd);
      findings.push({
        label: 'CONFIRMED', text: quote, quote, start: absStart, end: absEnd,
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
      const exactQuote = text.slice(m.start, m.end);
      const spanKey = `feature:${exactQuote}:${m.start}:${m.end}`;
      if (seenQuotes.has(spanKey)) continue;
      if (overlapsAny(existingFeatures, m.start, m.end)) continue;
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

  // 2. Client provides text/content/copy (with optional photos/images)
  for (const m of findAll(normalized, /\b(?:i'?ll|i\s+will|we'?ll|we\s+will|client\s+will)\s+(?:send|provide|supply|give|share|upload)\s+(?:you\s+)?(?:the\s+)?(?:(?:website|page|site|product)\s+)?(?:content|copy|text)(?:\s+(?:and|&|,)\s+(?:photos?|images?|pictures?|videos?|assets?))*\b/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
    });
  }

  // 3. Client provides photos/images (with optional text/copy/content)
  for (const m of findAll(normalized, /\b(?:i'?ll|i\s+will|we'?ll|we\s+will|client\s+will)\s+(?:send|provide|supply|give|share|upload)\s+(?:you\s+)?(?:the\s+)?(?:photos?|images?|pictures?|videos?|assets?)(?:\s+(?:and|&|,)\s+(?:content|copy|text|photos?|images?))*\b/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'content', subType: null, field: 'content', source: 'rules', verified: false,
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
    const quote = text.slice(m.start, m.end);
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

  const vagueDeadlineRe = /\b(?:as\s+soon\s+as\s+possible|asap|soon|quick(?:ly)?|immediately|urgent(?:ly)?|later|fast|jaldi|fatafat|turant|right\s+away|(?:before|by)\s+(?:Diwali|Christmas(?:\s+\d{4})?|Eid|Holi|New\s+Year|Navratri|Pongal|Onam)|(?:by\s+(?:the\s+)?)?(?:end|start|beginning|mid|middle)\s+of\s+(?:the\s+|this\s+|next\s+)?(?:week|month|year|quarter)|(?:within|in)\s+(?:a\s+few|few|a\s+couple\s+of|several|a|one|two|three|four|five|six|\d+)\s+(?:days?|weeks?|months?)|(?:this|next)\s+(?:week|weekend|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:by|on)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|q[1-4](?:\s+\d{4})?|(?:flexible|open|tentative)\s+(?:timeline|deadline)|(?:timeline|deadline)\s+is\s+flexible|no\s+rush)\b/gi;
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
  const currencyRe = /\b(?:INR|USD|EUR|GBP|CAD|AUD|Rs\.?)\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?(?:k|lakh|lakhs))?(?:\s?(?:-|to)\s?(?:INR|USD|EUR|GBP|CAD|AUD|Rs\.?)?\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?(?:k|lakh|lakhs))?)?\b/gi;
  for (const m of findAll(normalized, currencyRe)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  // 2. Currency symbols before number (NO \b before symbol so "$2000" and "₹50,000" match!): "$2000", "₹50,000", "$1,000 - $2,000"
  const symbolRe = /(?:[$₹€£])\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?(?:k|K|M|lakh|lakhs|cr|crore))?(?:\s?(?:-|to)\s?(?:[$₹€£])?\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?(?:k|K|M|lakh|lakhs))?)?/g;
  for (const m of findAll(normalized, symbolRe)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  // 3. Number followed by currency/unit: "50000 INR", "20k USD", "2 lakhs", "500 dollars"
  const suffixRe = /\b\d[\d,]*(?:\.\d{1,2})?\s?(?:k\s+(?:INR|USD|EUR|GBP|CAD|AUD|rupees?|dollars?)|lakh|lakhs|INR|USD|EUR|GBP|CAD|AUD|dollars?|rupees?)\b/gi;
  for (const m of findAll(normalized, suffixRe)) {
    const quote = text.slice(m.start, m.end);
    addFindingIfNonOverlapping(findings, {
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'budget', subType: 'budget', field: 'budget', source: 'rules', verified: false,
    });
  }

  // 4. "budget is 30k", "budget around 50,000", "price: 15k"
  const budgetWordRe = /\b(?:budget|price|cost)\s*(?:is|of|:)?\s*(?:around|about|approx\.?|under|up\s+to|max)?\s*(?:\d[\d,]*(?:\.\d{1,2})?\s?k|\d[\d,]*(?:\.\d{1,2})?)(?:\s?(?:-|to)\s?\d[\d,]*(?:\.\d{1,2})?\s?k?)?\b/gi;
  for (const m of findAll(normalized, budgetWordRe)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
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
  return findings;
}

function extractRevisions(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);
  const countToken = `(?:unlimited|\\d+|${Object.keys(NUMBER_WORDS).filter((w) => NUMBER_WORDS[w] > 0).join('|')})`;
  const revRe = new RegExp(
    `\\b(?:${countToken}\\s+(?:revision\\s+rounds?|rounds?\\s+of\\s+(?:revisions?|edits?)|revisions?|edits?)|revisions?\\s*:\\s*(?:\\d+|unlimited))\\b`,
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

  for (const m of findAll(normalized, /\b(?:definition of done|acceptance criteria|success criteria)\b/gi)) {
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
      category: 'definition_of_done', subType: 'definition_of_done', field: 'definition_of_done', source: 'rules', verified: false,
    });
  }

  for (const m of findAll(normalized, /\b(?:success\s+means|done\s+when|ready\s+when|complete\s+when|launch\s+ready\s+when|goal\s+is)\s+[^.!?\n]+/gi)) {
    if (overlapsAny(findings, m.start, m.end)) continue;
    const quote = text.slice(m.start, m.end);
    findings.push({
      label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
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

const DEADLINE_VAGUE_WORDS = new Set([
  'asap', 'as soon as possible', 'soon', 'quickly', 'quick', 'immediately',
  'urgent', 'later', 'fast', 'jaldi', 'fatafat', 'turant',
]);

function extractStyle(text) {
  const findings = [];
  const normalized = normalizeApostrophes(text);

  // Concrete design specifications (CONFIRMED)
  const concreteDesignPatterns = [
    /#[0-9a-f]{3,6}\b/gi,
    /\b(?:dark\s+mode|light\s+mode|dark\s+theme|light\s+theme)\b/gi,
    /\b(?:blue|red|green|black|white|gold|purple|orange|pink|navy|yellow|teal|pastel|earth\s+tones?)(?:\s+(?:and|&|,)\s+(?:blue|red|green|black|white|gold|purple|orange|pink|navy|yellow|teal|grey|gray|cream|beige))*\s+(?:colou?rs?|palette|theme|scheme)\b/gi,
    /\b(?:follow\s+(?:our|the)\s+brand\s+guidelines|match\s+(?:our|the)\s+existing\s+brand)\b/gi,
    /\bhttps?:\/\/[^\s,]+/gi,
  ];
  for (const re of concreteDesignPatterns) {
    for (const m of findAll(normalized, re)) {
      const quote = text.slice(m.start, m.end);
      addFindingIfNonOverlapping(findings, {
        label: 'CONFIRMED', text: quote, quote, start: m.start, end: m.end,
        category: 'design', subType: null, field: 'design', source: 'rules', verified: false,
      });
    }
  }

  // Vague style words (UNCLEAR)
  const vague = detectVagueWords(normalized);
  const seenWords = new Set();
  for (const v of vague) {
    const word = v.word.toLowerCase();
    // Skip time words - they are handled by extractVagueDeadline
    if (DEADLINE_VAGUE_WORDS.has(word)) continue;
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

function classifyRequest(text) {
  const type = detectType(text);
  const fields = TYPE_FIELDS[type];

  const deliverables = extractDeliverable(text, type);
  const pages = extractPages(text, fields);
  const content = extractContent(text);
  const informalContent = extractInformalContent(text, content);
  const exactDeadlines = extractDeadline(text);
  const vagueDeadlines = extractVagueDeadline(text, exactDeadlines);
  const informalDeadlines = extractInformalDeadline(text, [...exactDeadlines, ...vagueDeadlines]);
  const budgets = extractBudget(text);
  const informalBudgets = extractInformalBudget(text, budgets);
  const revisions = extractRevisions(text);
  const definitionOfDone = extractDefinitionOfDone(text, fields);
  const domainHosting = extractDomainHosting(text, fields);
  const logoFields = extractLogoFields(text, fields);
  const style = extractStyle(text);

  const reservedForFeatures = [
    ...deliverables, ...pages, ...content, ...informalContent,
    ...exactDeadlines, ...vagueDeadlines, ...informalDeadlines,
    ...budgets, ...informalBudgets, ...revisions, ...domainHosting,
    ...definitionOfDone, ...logoFields, ...style,
  ];
  const features = extractFeatures(text, reservedForFeatures);
  const informalFeatures = extractInformalFeatures(text, features);

  const allFindings = [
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
    ...vagueDeadlines,
    ...informalDeadlines,
    ...informalBudgets,
    ...style,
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
