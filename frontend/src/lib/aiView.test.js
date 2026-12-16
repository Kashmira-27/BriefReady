import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiStatusMessage, splitQuestions, findQuoteOffset } from './aiView.js';

const suggestion = {
  quote: 'online order form',
  reason: 'The fields and payment flow for the order form are unspecified.',
  question: 'What information should customers enter in the online order form?',
  label: 'UNCLEAR',
  source: 'ai',
};

test('aiStatusMessage: ok with suggestions is empty', () => {
  assert.equal(aiStatusMessage({ used: true, status: 'ok', suggestions: [suggestion], setAside: 0 }), '');
});

test('aiStatusMessage: ok with empty list', () => {
  assert.equal(
    aiStatusMessage({ used: true, status: 'ok', suggestions: [], setAside: 0 }),
    'AI found nothing extra to ask.'
  );
});

test('aiStatusMessage: unavailable', () => {
  assert.equal(
    aiStatusMessage({ used: false, status: 'unavailable', suggestions: [], setAside: 0 }),
    'AI suggestions are not available right now. The rule-based review above is complete.'
  );
});

test('aiStatusMessage: timeout', () => {
  assert.equal(
    aiStatusMessage({ used: false, status: 'timeout', suggestions: [], setAside: 0 }),
    'AI took too long, so only the rule-based review is shown.'
  );
});

test('aiStatusMessage: invalid with empty list', () => {
  assert.equal(
    aiStatusMessage({ used: false, status: 'invalid', suggestions: [], setAside: 0 }),
    'AI returned an unusable answer, so only the rule-based review is shown.'
  );
});

test('aiStatusMessage: invalid with suggestions is empty', () => {
  assert.equal(aiStatusMessage({ used: true, status: 'invalid', suggestions: [suggestion], setAside: 0 }), '');
});

test('aiStatusMessage: too_long', () => {
  assert.equal(
    aiStatusMessage({ used: false, status: 'too_long', suggestions: [], setAside: 0 }),
    'AI works on requests up to 4,000 characters. Showing the rule-based review.'
  );
});

test('aiStatusMessage: off, missing and unknown statuses are empty', () => {
  assert.equal(aiStatusMessage({ used: false, status: 'off', suggestions: [], setAside: 0 }), '');
  assert.equal(aiStatusMessage({ used: false, suggestions: [], setAside: 0 }), '');
  assert.equal(aiStatusMessage({ used: false, status: 'somethingelse', suggestions: [], setAside: 0 }), '');
  assert.equal(aiStatusMessage({}), '');
});

test('aiStatusMessage: setAside singular appends with "was" and "its"', () => {
  assert.equal(
    aiStatusMessage({ used: true, status: 'invalid', suggestions: [suggestion], setAside: 1 }),
    '1 AI suggestion was set aside because its quote was not found in your text.'
  );
});

test('aiStatusMessage: setAside plural appends with "were"', () => {
  assert.equal(
    aiStatusMessage({ used: true, status: 'ok', suggestions: [suggestion], setAside: 2 }),
    '2 AI suggestions were set aside because their quote was not found in your text.'
  );
});

test('aiStatusMessage: setAside appends after a base message with a space', () => {
  assert.equal(
    aiStatusMessage({ used: true, status: 'ok', suggestions: [], setAside: 3 }),
    'AI found nothing extra to ask. 3 AI suggestions were set aside because their quote was not found in your text.'
  );
  assert.equal(
    aiStatusMessage({ used: false, status: 'unavailable', suggestions: [], setAside: 1 }),
    'AI suggestions are not available right now. The rule-based review above is complete. 1 AI suggestion was set aside because its quote was not found in your text.'
  );
});

test('aiStatusMessage: missing or malformed ai never throws and is treated as off', () => {
  assert.equal(aiStatusMessage(null), '');
  assert.equal(aiStatusMessage(undefined), '');
  assert.equal(aiStatusMessage(), '');
  assert.equal(aiStatusMessage('ok'), '');
  assert.equal(aiStatusMessage(42), '');
  assert.equal(aiStatusMessage({ status: 'ok', suggestions: 'nope', setAside: 'x' }), 'AI found nothing extra to ask.');
  assert.equal(aiStatusMessage({ status: 'invalid', suggestions: null, setAside: null }), 'AI returned an unusable answer, so only the rule-based review is shown.');
});

test('splitQuestions: splits by source ai and by aiGenerated', () => {
  const rule1 = { question: 'What is your budget?', field: 'budget', priority: 3 };
  const rule2 = { question: 'Which pages do you want?', field: 'pages', priority: 4, source: 'rules' };
  const ai1 = { question: 'AI one?', quote: 'modern', reason: 'vague', field: null, priority: 9, source: 'ai', aiGenerated: true };
  const ai2 = { question: 'AI two?', field: null, priority: 10, aiGenerated: true };
  const ai3 = { question: 'AI three?', field: null, priority: 11, source: 'ai' };
  const { ruleQuestions, aiQuestions } = splitQuestions([rule1, ai1, rule2, ai2, ai3]);
  assert.deepEqual(ruleQuestions, [rule1, rule2]);
  assert.deepEqual(aiQuestions, [ai1, ai2, ai3]);
});

test('splitQuestions: missing or non-array input gives two empty arrays', () => {
  assert.deepEqual(splitQuestions(), { ruleQuestions: [], aiQuestions: [] });
  assert.deepEqual(splitQuestions(null), { ruleQuestions: [], aiQuestions: [] });
  assert.deepEqual(splitQuestions(undefined), { ruleQuestions: [], aiQuestions: [] });
  assert.deepEqual(splitQuestions('nope'), { ruleQuestions: [], aiQuestions: [] });
  assert.deepEqual(splitQuestions([]), { ruleQuestions: [], aiQuestions: [] });
});

test('findQuoteOffset: finds a quote in English text', () => {
  const text = 'I need a bakery website with an online order form.';
  assert.deepEqual(findQuoteOffset(text, 'online order form'), { start: 32, end: 49 });
  assert.equal(text.slice(32, 49), 'online order form');
});

test('findQuoteOffset: Devanagari quote from a real API response', () => {
  const text = 'मुझे अपनी बेकरी के लिए वेबसाइट चाहिए जिसमें कॉन्टैक्ट फॉर्म और 5 पेज हों। जल्दी बना दो।';
  assert.deepEqual(findQuoteOffset(text, 'वेबसाइट चाहिए'), { start: 23, end: 36 });
  assert.deepEqual(findQuoteOffset(text, 'जल्दी'), { start: 74, end: 79 });
});

test('findQuoteOffset: emoji quote uses UTF-16 offsets', () => {
  const text = 'Launch 🚀 now please';
  assert.deepEqual(findQuoteOffset(text, '🚀'), { start: 7, end: 9 });
  assert.deepEqual(findQuoteOffset(text, 'now'), { start: 10, end: 13 });
});

test('findQuoteOffset: a quote that appears twice returns the first occurrence', () => {
  const text = 'modern design, never modern enough';
  assert.deepEqual(findQuoteOffset(text, 'modern'), { start: 0, end: 6 });
  assert.equal(findQuoteOffset(text, 'modern').start, text.indexOf('modern'));
});

test('findQuoteOffset: null for empty, non-string or not-found quotes', () => {
  const text = 'hello world';
  assert.equal(findQuoteOffset(text, ''), null);
  assert.equal(findQuoteOffset(text, null), null);
  assert.equal(findQuoteOffset(text, undefined), null);
  assert.equal(findQuoteOffset(text, 42), null);
  assert.equal(findQuoteOffset(text, 'not here'), null);
  assert.equal(findQuoteOffset(null, 'hello'), null);
  assert.equal(findQuoteOffset(undefined, 'hello'), null);
});
