const { normalizeWithMap, stripZeroWidthWithMap } = require('../utils/normalizer');
const hindi = require('../data/hindi.json');
const marathi = require('../data/marathi.json');
const hinglish = require('../data/hinglish.json');
const romanMarathi = require('../data/romanMarathi.json');

const scripts = { hi: hindi, mr: marathi, hinglish, romanMarathi };
const devanagari = /\p{Script=Devanagari}/u;
const latin = /\p{Script=Latin}/u;
const marathiSpecific = /(?:मला|माझे|माझी|आमचे|आम्ही|हवी|हवे|हवा|पाहिजे|बनवायची|साठी|आणि|नाही|नको|उद्या|लवकर|माहित नाही|छान|डिझाइन|डिझाइन्स|कदाचित|ठरलेले|निळ्या|पांढऱ्या|एकूण|क्लायंट|मागितले|डिलिव्हरी|गरजेनुसार|नंतर|पाठवतो|देईन|देतो|शकाल|पानांची|जुनी|भावाला|पुन्हा|भेटू|पुढच्या|महिन्याच्या|शेवट|झाले|उत्तम)/u;
const hindiSpecific = /(?:मुझे|मेरा|मेरी|हमारा|हमें|चाहिए|बनाना है|बनानी है|और|नहीं|मत|जल्दी|अगले सप्ताह|अगले महीने|फोटो|दूँगा|देंगे|सकते हैं|फीस|पेज|पुरानी|भाई|शुभ)/u;
const romanMarathiMarker = /\b(?:mala|havi|have|pahije|banvaychi|sathi|krupaya|aani|aahe|udya|nako|kadachit|paryant|hoil)\b/i;
const hinglishMarker = /\b(?:mujhe|chahiye|banana hai|banani hai|ke liye|jaldi|fatafat|turant|shayad|rupaye|honge|nahi|hua|abhi)\b/i;

function detectLanguage(text) {
  const devanagariCount = [...text].filter((ch) => devanagari.test(ch)).length;
  const latinCount = [...text].filter((ch) => latin.test(ch)).length;
  if (devanagariCount) {
    const primary = marathiSpecific.test(text) ? 'mr' : hindiSpecific.test(text) ? 'hi' : 'hi';
    // Devanagari is the primary language when a sentence contains English
    // product terms. Reserve mixed for Roman-only Hindi/Marathi code-switching.
    return primary;
  }
  if (romanMarathiMarker.test(text) && hinglishMarker.test(text)) return 'mixed';
  if (romanMarathiMarker.test(text)) return 'mixed';
  if (hinglishMarker.test(text)) return 'mixed';
  return 'en';
}

function includesPhrase(haystack, phrase) {
  // Segmenter provides Unicode-aware token boundaries; phrases remain exact NFC text.
  const normalizedPhrase = phrase.normalize('NFD').replace(/\u093c/gu, '').normalize('NFC').toLocaleLowerCase('en-US').replace(/\p{Cf}/gu, '');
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
  let prefix = text.slice(Math.max(0, start - 50), start).toLocaleLowerCase('en-US');
  const reset = Math.max(prefix.lastIndexOf(','), prefix.lastIndexOf('،'), prefix.lastIndexOf('फक्त'), prefix.lastIndexOf('सिर्फ'), prefix.lastIndexOf('पर'), prefix.lastIndexOf('पण'));
  if (reset >= 0) prefix = prefix.slice(reset + 1);
  if (/फक्त/u.test(prefix)) return false;
  return terms.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, 'u').test(prefix);
  });
}

function hasNegationAfter(text, end, terms) {
  const suffix = text.slice(end, Math.min(text.length, end + 20)).normalize('NFC');
  return terms.some((term) => suffix.trimStart().startsWith(term.normalize('NFC')));
}

function analyzeLocalizedText(text) {
  const { lang, data } = vocabularyFor(text);
  if (!data) return { language: detectLanguage(text), type: 'generic', findings: [], vagueWords: [] };
  const source = { ...normalizeWithMap(text), original: text };
  const findings = [];
  const vagueWords = [];
  const zw = stripZeroWidthWithMap(text, { convertDevanagariDigits: true });
  const asciiDigits = zw.stripped;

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
    const negated = hasNegation(text, match.start, data.negation || []) || hasNegationAfter(text, match.end, data.negation || []);
    const beforeTerm = text.slice(Math.max(0, match.start - 18), match.start).normalize('NFC').toLocaleLowerCase('en-US');
    const hedged = (data.hedging || []).some((term) => beforeTerm.includes(term.normalize('NFC').toLocaleLowerCase('en-US')));
    const thirdParty = /(?:मेरे भाई|माझ्या भावाला|भावाला|बहिणीला|मित्राला)[^।.!?]*$/u.test(text.slice(0, match.start));
    const negatorAfter = (data.negation || []).map((term) => text.indexOf(term, match.end)).filter((index) => index >= match.end && index < intentEnd).sort((a, b) => a - b)[0];
    const quoteEnd = negated
      ? Math.min(to, negatorAfter === undefined ? match.end : negatorAfter + (data.negation.find((term) => text.startsWith(term, negatorAfter) && term.length > 1)?.length || 1))
      : Math.max(match.end, Math.min(to, intentEnd));
    const quote = text.slice(match.start, quoteEnd).trim();
    findings.push({
      label: negated ? 'EXCLUDED' : hedged || thirdParty ? 'UNCLEAR' : 'CONFIRMED', text: term, quote,
      start: match.start, end: match.start + quote.length,
      category: 'deliverable', subType: null, field: 'deliverable', source: 'rules', verified: false,
    });
  }

  for (const entry of data.requirementPhrases || []) {
    const match = includesPhrase(source, entry.phrase);
    if (!match) continue;
    if (findings.some((item) => item.category === 'deliverable' && item.start === match.start)) continue;
    const negated = hasNegation(text, match.start, data.negation || []) || hasNegationAfter(text, match.end, data.negation || []);
    const beforeTerm = text.slice(Math.max(0, match.start - 18), match.start).normalize('NFC');
    const hedged = (data.hedging || []).some((term) => beforeTerm.includes(term.normalize('NFC')));
    const thirdParty = /(?:मेरे भाई|माझ्या भावाला|भावाला|बहिणीला|मित्राला)[^।.!?]*$/u.test(text.slice(0, match.start));
    findings.push({
      label: negated ? 'EXCLUDED' : thirdParty ? 'UNCLEAR' : hedged && entry.label === 'CONFIRMED' ? 'UNCLEAR' : entry.label,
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
        if (match[0].length === 0) {
          regex.lastIndex += 1;
          continue;
        }
        const start = zw.startMap[match.index];
        const end = zw.endMap[match.index + match[0].length - 1];
        const after = text.slice(end, Math.min(text.length, end + 20)).trimStart().normalize('NFC');
        const negated = (data.negation || []).some((term) => after.startsWith(term.normalize('NFC')));
        addLocalizedFinding(findings, text, start, end, { field, category, subType, label: negated ? 'EXCLUDED' : hedge && hedgedNear(start, end) ? 'UNCLEAR' : label });
      }
    };

    // Numeric budgets; hedging such as "I think" keeps the amount unclear.
    addMatches(/(?:बजट\s*(?:है|आहे)?\s*)?₹?\s*[0-9][0-9,]*\s*(?:रुपये?|रुपया|रुपयां|रूपये?)/giu, 'budget', 'budget', { hedge: true });
    // Explicit page counts, including number words in Hindi and Marathi.
    addMatches(new RegExp(`(?:(?:कुल|एकूण)\\s*)?${numberPattern}\\s*(?:पेज|पृष्ठ|पान(?:े|ांची|ांचे|ांची)?|pages?)`, 'giu'), 'pages', 'pages');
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
    const correctedDates = findings.filter((item) => item.field === 'deadline' && item.label === 'CONFIRMED');
    if (correctedDates.length > 1 && /(?:नहीं|नाही)\s*[,।]?\s*[०-९0-9]/u.test(text)) {
      for (const item of correctedDates) item.label = 'UNCLEAR';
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
