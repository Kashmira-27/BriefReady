const WORDS = {
  modern: ['Minimal', 'Corporate', 'Bold', 'Playful'],
  simple: ['Minimal layout', 'Basic functionality', 'Clean navigation'],
  nice: ['Warm and welcoming', 'Minimal', 'Playful'],
  good: ['Warm and welcoming', 'Minimal', 'Playful'],
  attractive: ['Use a defined color palette', 'Use clear visual hierarchy'],
  professional: ['Corporate', 'Editorial', 'Premium'],
  clean: ['Minimal layout', 'Consistent spacing', 'Clear navigation'],
  quickly: ['Specify a delivery date'],
  quick: ['Specify a delivery date'],
  beautiful: ['Specify colors, mood, and reference sites'],
  'user-friendly': ['Specify the main user tasks and accessibility needs'],
  asap: ['Specify an exact delivery date'],
  soon: ['Specify an exact delivery date'],
  immediately: ['Specify an exact delivery date'],
  urgent: ['Specify an exact delivery date'],
  later: ['Specify an exact delivery date'],
  jaldi: ['Specify an exact delivery date'],
  achha: ['Warm and welcoming', 'Minimal', 'Playful'],
  sundar: ['Specify a visual style, colors, or references'],
  accha: ['Warm and welcoming', 'Minimal', 'Playful'],
  acha: ['Warm and welcoming', 'Minimal', 'Playful'],
  mast: ['Specify a visual style, colors, or references']
};

function detectVagueWords(text) {
  const found = [];
  for (const [word, suggestions] of Object.entries(WORDS)) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'giu');
    let match;
    while ((match = regex.exec(text)) !== null) {
      found.push({ word: match[0], quote: match[0], start: match.index, end: match.index + match[0].length, suggestions });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

module.exports = { detectVagueWords, VAGUE_WORDS: WORDS };
