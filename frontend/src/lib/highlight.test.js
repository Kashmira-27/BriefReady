import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitHighlight } from './highlight.js';

test('normal English: splits before, match and after', () => {
  const text = 'I need a bakery website with an online order form.';
  const result = splitHighlight(text, 9, 23);
  assert.deepEqual(result, {
    before: 'I need a ',
    match: 'bakery website',
    after: ' with an online order form.',
  });
  assert.equal(text.slice(9, 23), 'bakery website');
});

test('normal English: match equals quote from the bakery sample response', () => {
  const text = 'I need a bakery website with an online order form. Make it modern and deliver it ASAP.';
  const result = splitHighlight(text, 32, 49);
  assert.equal(result.match, 'online order form');
  assert.equal(result.before + result.match + result.after, text);
});

test('Devanagari: Hindi sentence offsets from a real API response', () => {
  const text = 'मुझे अपनी बेकरी के लिए वेबसाइट चाहिए जिसमें कॉन्टैक्ट फॉर्म और 5 पेज हों। जल्दी बना दो।';
  const first = splitHighlight(text, 23, 36);
  assert.equal(first.match, 'वेबसाइट चाहिए');
  assert.equal(first.before + first.match + first.after, text);

  const pages = splitHighlight(text, 63, 68);
  assert.equal(pages.match, '5 पेज');

  const urgent = splitHighlight(text, 74, 79);
  assert.equal(urgent.match, 'जल्दी');
  assert.equal(urgent.before + urgent.match + urgent.after, text);
});

test('Devanagari: Marathi offsets from a real API response', () => {
  const text = 'मला माझ्या दुकानासाठी वेबसाइट हवी आहे आणि ऑनलाइन ऑर्डर फॉर्म पाहिजे. डिझाइन आधुनिक ठेवा.';
  assert.equal(splitHighlight(text, 22, 33).match, 'वेबसाइट हवी');
  assert.equal(splitHighlight(text, 49, 60).match, 'ऑर्डर फॉर्म');
  assert.equal(splitHighlight(text, 76, 82).match, 'आधुनिक');
});

test('emoji: surrogate pairs are counted as UTF-16 code units', () => {
  const text = 'Launch 🚀 now';
  assert.equal(text.length, 13);
  const result = splitHighlight(text, 7, 9);
  assert.deepEqual(result, { before: 'Launch ', match: '🚀', after: ' now' });
});

test('emoji: highlighting text around an emoji', () => {
  const text = 'I 😀 love this bakery website';
  const start = text.indexOf('bakery website');
  const end = start + 'bakery website'.length;
  const result = splitHighlight(text, start, end);
  assert.equal(result.match, 'bakery website');
  assert.equal(result.before, 'I 😀 love this ');
  assert.equal(result.before + result.match + result.after, text);
});

test('invalid and null offsets return null', () => {
  const text = 'hello world';
  assert.equal(splitHighlight(text, null, 5), null);
  assert.equal(splitHighlight(text, 0, null), null);
  assert.equal(splitHighlight(text, null, null), null);
  assert.equal(splitHighlight(text, undefined, 5), null);
  assert.equal(splitHighlight(text, 0, undefined), null);
  assert.equal(splitHighlight(text, NaN, 5), null);
  assert.equal(splitHighlight(text, 0, NaN), null);
  assert.equal(splitHighlight(text, 1.5, 5), null);
  assert.equal(splitHighlight(text, 0, 5.5), null);
  assert.equal(splitHighlight(text, '0', 5), null);
  assert.equal(splitHighlight(text, 0, '5'), null);
  assert.equal(splitHighlight(text, -1, 5), null);
});

test('start equal to end returns null', () => {
  const text = 'hello world';
  assert.equal(splitHighlight(text, 5, 5), null);
  assert.equal(splitHighlight(text, 0, 0), null);
  assert.equal(splitHighlight(text, 11, 11), null);
});

test('start greater than end returns null', () => {
  assert.equal(splitHighlight('hello world', 8, 3), null);
});

test('offsets beyond the length return null', () => {
  const text = 'hello world';
  assert.equal(splitHighlight(text, 0, text.length + 1), null);
  assert.equal(splitHighlight(text, 6, text.length + 10), null);
  assert.equal(splitHighlight(text, text.length + 1, text.length + 2), null);
});

test('boundary offsets at the start and end of the text work', () => {
  const text = 'hello world';
  assert.deepEqual(splitHighlight(text, 0, 5), { before: '', match: 'hello', after: ' world' });
  assert.deepEqual(splitHighlight(text, 6, 11), { before: 'hello ', match: 'world', after: '' });
  assert.deepEqual(splitHighlight(text, 0, 11), { before: '', match: 'hello world', after: '' });
});

test('non-string text returns null', () => {
  assert.equal(splitHighlight(null, 0, 1), null);
  assert.equal(splitHighlight(undefined, 0, 1), null);
});
