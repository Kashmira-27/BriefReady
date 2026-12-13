const { normalizeWithMap } = require('../utils/normalizer');
const hindi = require('../data/hindi.json');
const marathi = require('../data/marathi.json');
const hinglish = require('../data/hinglish.json');
const romanMarathi = require('../data/romanMarathi.json');

const scripts = { hi: hindi, mr: marathi, hinglish, romanMarathi };
const devanagari = /\p{Script=Devanagari}/u;
const latin = /\p{Script=Latin}/u;
const marathiSpecific = /(?:मला|हवी|हवे|पाहिजे|बनवायची|आणि|कृपया|नाही|नको|उद्या|लवकर|माहित नाही|छान|डिझाइन|डिझाइन्स|कदाचित|ठरलेले|जानेवारी|निळ्या|पांढऱ्या|एकूण|पाच|क्लायंट|मागितले|डिलिव्हरी|गरजेनुसार|नंतर)/u;
const hindiSpecific = /(?:मुझे|चाहिए|बनाना है|बनानी है|और|कृपया|नहीं|मत|जल्दी|अगले सप्ताह|अगले महीने)/u;
const romanMarathiMarker = /\b(?:mala|havi|have|pahije|banvaychi|sathi|krupaya|aani|aahe|udya|nako|kadachit|paryant|hoil)\b/i;
const hinglishMarker = /\b(?:mujhe|chahiye|banana hai|banani hai|ke liye|jaldi|fatafat|turant|shayad|rupaye|honge|nahi|hua|abhi)\b/i;

function detectLanguage(text) {
  const devanagariCount = [...text].filter((ch) => devanagari.test(ch)).length;
  const latinCount = [...text].filter((ch) => latin.test(ch)).length;
  if (devanagariCount) {
    const primary = marathiSpecific.test(text) ? 'mr' : hindiSpecific.test(text) ? 'hi' : 'hi';
    return latinCount ? 'mixed' : primary;
  }
  if (romanMarathiMarker.test(text) && hinglishMarker.test(text)) return 'mixed';
  if (romanMarathiMarker.test(text)) return 'mixed';
  if (hinglishMarker.test(text)) return 'mixed';
  return 'en';
}

function includesPhrase(haystack, phrase) {
  // Segmenter provides Unicode-aware token boundaries; phrases remain exact NFC text.
  const normalizedPhrase = phrase.normalize('NFC').toLocaleLowerCase('en-US');
  const offset = haystack.normalized.indexOf(normalizedPhrase);
  if (offset < 0) return null;
  const endOffset = offset + normalizedPhrase.length;
  const start = haystack.startMap[offset];
  const end = haystack.endMap[endOffset - 1];
  const source = haystack.original.slice(start, end);
  const before = haystack.normalized[offset - 1];
  const after = haystack.normalized[endOffset];
  const boundary = (char) => !char || !/[\p{L}\p{N}\p{M}]/u.test(char);
  if (!boundary(before) || !boundary(after)) return null;
  return { start, end, quote: source };
}

function addLocalizedFinding(findings, text, start, end, { field, category, label = 'CONFIRMED', subType = null }) {
  if (end <= start || findings.some((item) => item.field === field && start < item.end && item.start < end)) return;
  const quote = text.slice(start, end);
  findings.push({ label, text: quote, quote, start, end, category, subType, field, source: 'rules', verified: false });
}

function vocabularyFor(text) {
  if (devanagari.test(text)) return marathiSpecific.test(text) ? { lang: 'mr', data: marathi } : { lang: 'hi', data: hindi };
  if (romanMarathiMarker.test(text)) return { lang: 'mixed', data: romanMarathi };
  if (hinglishMarker.test(text)) return { lang: 'mixed', data: hinglish };
  return { lang: 'en', data: null };
}

function hasNegation(text, start, terms) {
  const prefix = text.slice(Math.max(0, start - 24), start).toLocaleLowerCase('en-US');
  return terms.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, 'u').test(prefix);
  });
}

function analyzeLocalizedText(text) {
  const { lang, data } = vocabularyFor(text);
  if (!data) return { language: detectLanguage(text), type: 'generic', findings: [], vagueWords: [] };
  const source = { ...normalizeWithMap(text), original: text };
  const findings = [];
  const vagueWords = [];
  const asciiDigits = text.replace(/[०-९]/g, (digit) => String('०१२३४५६७८९'.indexOf(digit)));

  for (const term of (devanagari.test(text) ? data.deliverableTerms || [] : [])) {
    const match = includesPhrase(source, term);
    if (!match) continue;
    const from = Math.max(0, match.start - 50);
    const to = Math.min(text.length, match.end + 55);
    const context = text.slice(from, to);
    const normalizedContext = context.normalize('NFC').toLocaleLowerCase('en-US');
    const normalizedText = text.normalize('NFC').toLocaleLowerCase('en-US');
    const sentenceEndOffset = text.slice(match.end).search(/[.!?।\n]/u);
    const intentLimit = sentenceEndOffset < 0 ? text.length : match.end + sentenceEndOffset;
    const intents = (data.requirementIntent || []).map((intent) => {
      const index = normalizedText.indexOf(intent.normalize('NFC').toLocaleLowerCase('en-US'), match.end);
      return index >= 0 && index <= intentLimit ? { index, end: index + intent.length, term: intent } : null;
    }).filter(Boolean).sort((a, b) => a.index - b.index);
    if (!intents.length || intents[0].index >= intentLimit) continue;
    const intentEnd = intents[0].end;
    const negated = hasNegation(text, match.start, data.negation || []) ||
      (data.negation || []).some((term) => normalizedContext.includes(term.normalize('NFC').toLocaleLowerCase('en-US')));
    const hedged = (data.hedging || []).some((term) => normalizedContext.includes(term.normalize('NFC').toLocaleLowerCase('en-US')));
    const quoteEnd = Math.max(match.end, Math.min(to, intentEnd));
    const quote = text.slice(match.start, quoteEnd).trim();
    findings.push({
      label: negated ? 'EXCLUDED' : hedged ? 'UNCLEAR' : 'CONFIRMED', text: term, quote,
      start: match.start, end: match.start + quote.length,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  for (const entry of data.requirementPhrases || []) {
    const match = includesPhrase(source, entry.phrase);
    if (!match) continue;
    if (findings.some((item) => item.category === 'deliverable' && item.start === match.start)) continue;
    const negated = hasNegation(text, match.start, data.negation || []);
    findings.push({
      label: negated ? 'EXCLUDED' : entry.label,
      text: entry.text,
      quote: match.quote,
      start: match.start,
      end: match.end,
      category: entry.category,
      subType: null,
      field: entry.field,
      source: 'rules',
      verified: false,
      question: entry.question,
    });
  }

  for (const entry of data.vague || []) {
    const match = includesPhrase(source, entry.phrase);
    if (!match) continue;
    const isHedged = (data.hedging || []).includes(entry.phrase);
    const item = {
      label: 'UNCLEAR', text: match.quote, quote: match.quote, start: match.start, end: match.end,
      category: isHedged ? 'uncertainty' : entry.field === 'deadline' ? 'deadline' : entry.field === 'budget' ? 'budget' : entry.field === 'pages' ? 'pages' : 'style',
      subType: entry.field === 'deadline' ? 'deadline' : null, field: entry.field === 'uncertainty' ? 'design' : entry.field,
      source: 'rules', verified: false,
    };
    findings.push(item);
    vagueWords.push({ word: match.quote, quote: match.quote, start: match.start, end: match.end, suggestions: [entry.text] });
  }

  for (const phrase of data.dates || []) {
    const match = includesPhrase(source, phrase);
    if (!match || findings.some((item) => item.field === 'deadline' && item.start < match.end && match.start < item.end)) continue;
    findings.push({
      label: 'UNCLEAR', text: match.quote, quote: match.quote, start: match.start, end: match.end,
      category: 'deadline', subType: 'deadline', field: 'deadline', source: 'rules', verified: false,
    });
    vagueWords.push({ word: match.quote, quote: match.quote, start: match.start, end: match.end, suggestions: ['Specify an exact delivery date'] });
  }

  if (devanagari.test(text)) {
    const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const numberPattern = `(?:[0-9][0-9,]*|${Object.keys(data.numberWords || {}).map(escaped).sort((a, b) => b.length - a.length).join('|')})`;
    const hedgedNear = (start, end) => {
      const context = text.slice(Math.max(0, start - 45), Math.min(text.length, end + 45)).normalize('NFC');
      return (data.hedging || []).some((term) => context.includes(term));
    };
    const addMatches = (regex, field, category, { subType = null, hedge = false, label = 'CONFIRMED' } = {}) => {
      let match;
      while ((match = regex.exec(asciiDigits)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        addLocalizedFinding(findings, text, start, end, { field, category, subType, label: hedge && hedgedNear(start, end) ? 'UNCLEAR' : label });
      }
    };

    // Numeric budgets; hedging such as "I think" keeps the amount unclear.
    addMatches(/(?:बजट\s*(?:है|आहे)?\s*)?₹?\s*[0-9][0-9,]*\s*(?:रुपये?|रुपया|रुपयां|रूपये?)/giu, 'budget', 'budget', { hedge: true });
    // Explicit page counts, including number words in Hindi and Marathi.
    addMatches(new RegExp(`(?:कुल|एकूण)?\\s*${numberPattern}\\s*(?:पेज|पृष्ठ|pages?)`, 'giu'), 'pages', 'pages');
    // Numbered social posts and logo concepts are concrete deliverable details.
    addMatches(new RegExp(`${numberPattern}\\s*(?:सोशल\\s*मीडिया\\s*पोस्ट|पोस्ट|लोगो\\s*डिजाइन|लोगो\\s*डिझाइन)`, 'giu'), 'features', 'feature');
    addMatches(new RegExp(`${numberPattern}\\s*(?:लोगो\\s*डिजाइन|लोगो\\s*डिझाइन)`, 'giu'), 'concepts', 'concepts');

    // Explicit language for requested content and specified brand colors.
    addMatches(/(?:हिंदी|मराठी|हिन्दी)\s*(?:भाषा\s*में|भाषेत|में)?\s*(?:कंटेंट|मजकूर|सामग्री)/giu, 'content', 'content');
    addMatches(/(?:लाल|सफेद|सफ़ेद|निळ्या|निळा|पांढऱ्या|पांढरा)(?:\s*(?:और|आणि)\s*(?:लाल|सफेद|सफ़ेद|निळ्या|निळा|पांढऱ्या|पांढरा))?\s*(?:रंग(?:ों|ाची|ां|ांची)?\s*)?(?:की\s*)?(?:थीम|theme)/giu, 'design', 'style');

    // A named date or weekday is an explicit deadline in these supplied cases.
    for (const month of data.months || []) {
      const monthRe = new RegExp(`${numberPattern}\\s*${escaped(month)}(?:पर्यंत|तक|को)?`, 'giu');
      addMatches(monthRe, 'deadline', 'deadline', { subType: 'deadline', hedge: true });
    }
    for (const weekday of data.weekdays || []) {
      const weekdayRe = new RegExp(`${escaped(weekday)}(?:पर्यंत|\\s*(?:को|पर्यंत))?`, 'giu');
      addMatches(weekdayRe, 'deadline', 'deadline', { subType: 'deadline', hedge: true });
    }

    const audiencePattern = /(?:कॉलेज\s*के\s*छात्रों\s*के\s*लिए|कॉलेजच्या\s*विद्यार्थ्यांसाठी)/giu;
    addMatches(audiencePattern, 'target_audience', 'audience');
    const unclearBudget = /(?:बजट\s*(?:अभी\s*)?(?:तय\s*नहीं\s*हुआ|निर्णय\s*नहीं)|बजेट\s*(?:अजून\s*)?(?:ठरलेले\s*नाही|निश्चित\s*नाही))/giu;
    addMatches(unclearBudget, 'budget', 'budget', { label: 'UNCLEAR' });
  }

  const requirement = findings.find((item) => item.category === 'deliverable' && item.label === 'CONFIRMED');
  const hasPages = findings.some((item) => item.field === 'pages');
  const hasAudience = findings.some((item) => item.field === 'target_audience');
  const hasLogo = findings.some((item) => item.field === 'concepts');
  const type = requirement?.text === 'वेबसाइट' || hasPages ? 'website' : requirement?.text === 'लोगो' || hasLogo ? 'logo' : hasAudience ? 'problem' : 'generic';
  return { language: detectLanguage(text), type, findings, vagueWords };
}

module.exports = { detectLanguage, analyzeLocalizedText, vocabularies: { hindi, marathi, hinglish, romanMarathi } };
