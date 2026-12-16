const ZERO_WIDTH_RE = /[\u200B\u200C\u200D\u2060\uFEFF]/u;

function stripZeroWidthWithMap(input, { convertDevanagariDigits = false } = {}) {
  const source = String(input);
  let stripped = '';
  const startMap = [];
  const endMap = [];
  const devanagariDigits = '०१२३४५६७८९';

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ZERO_WIDTH_RE.test(ch)) {
      continue;
    }
    const mapped = convertDevanagariDigits && /[०-९]/.test(ch)
      ? String(devanagariDigits.indexOf(ch))
      : ch;
    stripped += mapped;
    startMap.push(i);
    endMap.push(i + 1);
  }
  return { stripped, startMap, endMap };
}

const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

function graphemes(input) {
  if (segmenter) return [...segmenter.segment(input)].map(({ segment, index }) => ({ segment, index }));
  // Fallback still keeps combining marks attached to their preceding code point.
  const parts = [];
  let offset = 0;
  for (const character of input) {
    if (/\p{M}/u.test(character) && parts.length) parts[parts.length - 1].segment += character;
    else parts.push({ segment: character, index: offset });
    offset += character.length;
  }
  return parts;
}

function normalizeWithMap(input) {
  const source = String(input);
  let normalized = '';
  const startMap = [];
  const endMap = [];
  let inWhitespace = false;

  for (const { segment, index } of graphemes(source)) {
    const end = index + segment.length;
    if (/^\s+$/u.test(segment)) {
      if (normalized.length && !inWhitespace) {
        normalized += ' ';
        startMap.push(index);
        endMap.push(end);
      } else if (inWhitespace && normalized.length) {
        endMap[endMap.length - 1] = end;
      }
      inWhitespace = true;
      continue;
    }

    // Treat common orthographic variants and invisible join controls as equal
    // for matching while retaining the full original grapheme span in maps.
    const folded = segment.normalize('NFD').replace(/\u093c/gu, '').normalize('NFC').toLocaleLowerCase('en-US');
    for (const unit of folded) {
      if (ZERO_WIDTH_RE.test(unit) || /\p{Cf}/u.test(unit)) continue;
      const ch = unit === '\u2019' || unit === '\u2018' ? "'" : unit;
      normalized += ch;
      for (let i = 0; i < ch.length; i += 1) {
        startMap.push(index);
        endMap.push(end);
      }
    }
    inWhitespace = false;
  }

  if (normalized.endsWith(' ')) {
    normalized = normalized.slice(0, -1);
    startMap.pop();
    endMap.pop();
  }
  return { normalized, startMap, endMap };
}

function normalizeText(input) {
  return String(input).normalize('NFC');
}

module.exports = { normalizeWithMap, normalizeText, graphemes, stripZeroWidthWithMap };
