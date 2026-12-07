function splitSentences(text) {
  const matches = [];
  const pattern = /[^.!?\n]+(?:[.!?]+(?=\s|$)|(?=\n|$))/gu;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const leading = match[0].search(/\S/u);
    if (leading < 0) continue;
    const raw = match[0].trim();
    if (raw) matches.push({ text: raw, start: match.index + leading, end: match.index + match[0].trimEnd().length });
  }
  return matches;
}

module.exports = { splitSentences };
