function normalizeWithMap(input) {
  let normalized = '';
  const startMap = [];
  const endMap = [];
  let inWhitespace = false;

  for (let i = 0; i < input.length; i += 1) {
    const character = input[i];
    if (/\s/u.test(character)) {
      if (normalized.length && !inWhitespace) {
        normalized += ' ';
        startMap.push(i);
        endMap.push(i + 1);
      } else if (inWhitespace && normalized.length) {
        endMap[endMap.length - 1] = i + 1;
      }
      inWhitespace = true;
      continue;
    }
    const folded = character.toLocaleLowerCase('en-US');
    for (const unit of folded) {
      normalized += unit;
      startMap.push(i);
      endMap.push(i + 1);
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
  return String(input).normalize('NFKC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('en-US');
}

module.exports = { normalizeText, normalizeWithMap };
