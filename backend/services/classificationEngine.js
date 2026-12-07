const { detectVagueWords } = require('./vagueWordDetector');

const EXTRACTORS = [
  { category: 'deliverable', patterns: [
    /\b(?:bakery|restaurant|business|portfolio|company|personal)\s+(?:website|site)\b/giu,
    /\b(?:e[- ]commerce|online\s+store|web\s+store)\s+(?:website|site|platform)?\b/giu,
    /\b(?:website|web\s+site|web\s+app|mobile\s+app|mobile\s+application|android\s+app|ios\s+app|application|app|logo|brand\s+identity|software|platform|dashboard|landing\s+page|e-?commerce\s+(?:site|store))\b/giu,
    /\b(?:website|site)\s+for\s+(?:my|our|the)\s+[\p{L}\p{N}'-]+/giu
  ] },
  { category: 'feature', patterns: [
    /\b(?:online\s+order(?:ing)?\s+form|online\s+ordering|order\s+form|ordering\s+system|shopping\s+cart|add\s+to\s+cart)\b/giu,
    /\b(?:login|log\s*in|sign\s*up|registration|register|payment(?:\s+gateway)?|checkout|admin\s+panel|dashboard|search(?:\s+bar)?|(?:push\s+|email\s+)?notifications?|booking|appointment\s+booking|contact\s+form|user\s+accounts?|chat|analytics|filters?)\b/giu,
    /\b(?:upi|paypal|stripe|razorpay|credit\s+cards?|debit\s+cards?)(?:\s+payments?)?\b/giu
  ] },
  { category: 'responsibility_images', patterns: [
    /\b(?:i'?ll|i\s+will|we'?ll|we\s+will|client\s+will)\s+(?:send|provide|supply|give)\s+(?:you\s+)?(?:the\s+)?(?:photos?|images?|pictures?|assets?)\b/giu,
    /\b(?:photos?|images?|pictures?|assets?)\s+(?:will\s+be\s+)?provided\s+by\s+(?:me|us|the\s+client|you|developer)\b/giu
  ] },
  { category: 'responsibility_content', patterns: [
    /\b(?:i'?ll|i\s+will|we'?ll|we\s+will|client\s+will)\s+(?:send|provide|supply|write|create|give)\s+(?:you\s+)?(?:the\s+)?(?:(?:website|page)\s+)?(?:content|copy|text)\b/giu,
    /\b(?:developer|you|your\s+team)\s+(?:will\s+)?(?:write|create|provide)\s+(?:the\s+)?(?:(?:website|page)\s+)?(?:content|copy|text)\b/giu,
    /\b(?:content|copy|text)\s+(?:will\s+be\s+)?provided\s+by\s+(?:me|us|the\s+client|you|developer)\b/giu
  ] },
  { category: 'responsibility_references', patterns: [
    /\b(?:i'?ll|i\s+will|we'?ll|we\s+will|client\s+will)\s+(?:send|provide|supply|share)\s+(?:you\s+)?(?:the\s+)?(?:design\s+)?references?\b/giu,
    /\breferences?\s+(?:will\s+be\s+)?provided\s+by\s+(?:me|us|the\s+client|you|developer)\b/giu
  ] },
  { category: 'constraint', patterns: [
    /\b(?:before|by|on)\s+(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December|Diwali|Christmas|New Year)(?:\s+\d{4})?)\b/giu,
    /\b\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/giu,
    /\b\d+\s+(?:pages?|screens?|products?|items?|weeks?|days?)\b/giu,
    /\b(?:budget|price|cost)\s*(?:of|is|:)?\s*(?:[$₹€£]\s?\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*(?:\.\d{1,2})?\s?(?:k|lakh|lakhs|USD|INR|EUR|GBP|dollars?|rupees?))\b/giu,
    /\b(?:INR|USD|EUR|GBP)\s?\d[\d,]*(?:\.\d{1,2})?\b/giu,
    /\b(?:\$|₹|€|£)\s?\d[\d,]*(?:\.\d{1,2})?\b/giu,
    /\b\d[\d,]*(?:\.\d{1,2})?\s?(?:k|lakhs?|dollars?|rupees?)\b/giu,
    /\b(?:deliver|delivery|deadline|finish|complete)\s+(?:it\s+)?(?:by|before|on)\s+[^,.!?;\n]{1,40}/giu
  ] },
  { category: 'revision', patterns: [/\b\d+\s+revision\s+rounds?\b/giu] }
];

const MISSING_FIELDS = [
  ['number_of_pages', 'Number of pages'], ['budget', 'Budget'], ['deadline', 'Exact deadline'], ['payment_method', 'Payment method'],
  ['content_responsibility', 'Content responsibility'], ['revision_rounds', 'Revision rounds'],
  ['target_audience', 'Target audience'], ['design_style', 'Design style'], ['definition_of_done', 'Definition of done']
];

function collectMatches(text) {
  const points = [];
  for (const extractor of EXTRACTORS) {
    for (const pattern of extractor.patterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const quote = match[0].trim();
        if (quote) points.push({ text: quote, quote, startHint: match.index, category: extractor.category });
        if (match[0].length === 0) pattern.lastIndex += 1;
      }
    }
  }
  for (const vague of detectVagueWords(text)) {
    points.push({ text: `Design/style preference: ${vague.word}`, quote: vague.quote, startHint: vague.start, category: 'vague', label: 'UNCLEAR' });
  }
  const vagueDeadlines = /\b(?:asap|soon|quickly|immediately|urgent(?:ly)?|jaldi|before\s+(?:Diwali|Christmas)|by\s+(?:the\s+)?end\s+of\s+(?:the\s+)?(?:month|week)|within\s+\d+\s+(?:days?|weeks?)|in\s+(?:a|one|two|three|\d+)\s+(?:weeks?|months?)|next\s+(?:week|month))\b/giu;
  for (const match of text.matchAll(vagueDeadlines)) {
    points.push({ text: `Deadline needs an exact date: ${match[0]}`, quote: match[0], startHint: match.index, category: 'vague_deadline', label: 'UNCLEAR' });
  }
  // Relative dates and festival-based deadlines are not exact dates; keep them out of confirmed constraints.
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];
    if (point.category !== 'constraint') continue;
    const isVagueDeadline = [...text.matchAll(vagueDeadlines)].some((match) =>
      point.startHint < match.index + match[0].length && match.index < point.startHint + point.quote.length);
    if (isVagueDeadline) points.splice(index, 1);
  }
  const selected = [];
  const ordered = points.sort((a, b) => a.startHint - b.startHint || b.quote.length - a.quote.length);
  for (const point of ordered) {
    const overlapsSameCategory = selected.some((existing) => existing.category === point.category &&
      point.startHint < existing.startHint + existing.quote.length && existing.startHint < point.startHint + point.quote.length);
    if (!overlapsSameCategory) selected.push(point);
  }
  return selected;
}

function classifyRequest(text) {
  const points = collectMatches(text);
  const seen = new Set();
  const findings = [];
  for (const point of points) {
    const key = `${point.category}:${point.startHint}:${point.text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push({
      label: point.label || 'CONFIRMED', text: point.text, quote: point.quote,
      category: point.category, source: 'rules', verified: false, start: null, end: null
    });
  }

  const presentCategories = new Set(findings.map((item) => item.category));
  for (const [field, label] of MISSING_FIELDS) {
    const isPresent = field === 'number_of_pages' ? /\b\d+\s+pages?\b/iu.test(text)
      : field === 'budget' ? /\b(?:budget|price|cost)\b|[$₹€£]|\b(?:INR|USD|EUR|GBP)\s?\d/iu.test(text)
        : field === 'deadline' ? /\b(?:before|by|on)\s+(?:\d|\p{L})|\b(?:deadline|deliver|delivery)\s+(?:is|on|by|before|asap|soon|quickly|immediately)\b|\b(?:asap|soon|quickly|immediately|urgent|jaldi|within\s+\d+\s+(?:days?|weeks?)|next\s+(?:week|month))\b/iu.test(text)
          : field === 'payment_method' ? /\b(?:visa|mastercard|amex|upi|paypal|stripe|razorpay|bank transfer|credit card|debit card|payment gateway)\b/iu.test(text)
          : field === 'content_responsibility' ? presentCategories.has('responsibility_content')
            : field === 'revision_rounds' ? /\b\d+\s+revision\s+rounds?\b/iu.test(text)
              : field === 'target_audience' ? /\btarget\s+(?:audience|customers?|users?|market)\b|\b(?:for|targeting)\s+(?:children|students|adults|customers|businesses|families|local\s+customers|audience)\b/iu.test(text)
                : field === 'design_style' ? /\b(?:design|style|look|color|colour|layout|modern|simple|nice|attractive|professional|clean|beautiful|minimal)\b/iu.test(text)
                  : /\b(?:definition of done|acceptance criteria|success criteria)\b/iu.test(text);
    if (!isPresent) findings.push({ label: 'MISSING', text: label, field, category: 'missing', quote: null, source: 'rules', verified: false, start: null, end: null });
  }
  return findings;
}

module.exports = { classifyRequest, collectMatches, MISSING_FIELDS };
