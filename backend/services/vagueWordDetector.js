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
  'as soon as possible': ['Specify an exact delivery date'],
  soon: ['Specify an exact delivery date'],
  immediately: ['Specify an exact delivery date'],
  urgent: ['Specify an exact delivery date'],
  later: ['Specify an exact delivery date'],
  fast: ['Specify an exact delivery date'],
  jaldi: ['Specify an exact delivery date'],
  fatafat: ['Specify an exact delivery date'],
  turant: ['Specify an exact delivery date'],
  sleek: ['Specify layout, colors, or reference examples'],
  trendy: ['Minimal', 'Bold', 'Editorial'],
  cool: ['Specify a visual style, colors, or references'],
  awesome: ['Specify what success or the visual style looks like'],
  amazing: ['Specify what success or the visual style looks like'],
  great: ['Specify concrete goals or visual references'],
  best: ['Specify concrete goals or quality criteria'],
  fancy: ['Specify layout, colors, or reference examples'],
  elegant: ['Editorial', 'Minimal', 'Premium'],
  catchy: ['Specify tone, message, or reference examples'],
  'eye-catching': ['Specify colors, contrast, or reference examples'],
  unique: ['Specify what should stand out or share references'],
  creative: ['Bold', 'Playful', 'Editorial'],
  premium: ['Specify visual references, typography, or finish'],
  achha: ['Warm and welcoming', 'Minimal', 'Playful'],
  sundar: ['Specify a visual style, colors, or references'],
  accha: ['Warm and welcoming', 'Minimal', 'Playful'],
  acha: ['Warm and welcoming', 'Minimal', 'Playful'],
  mast: ['Specify a visual style, colors, or references']
};

function detectVagueWords(text) {
  const raw = [];
  for (const [word, suggestions] of Object.entries(WORDS)) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'giu');
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      raw.push({
        word: match[0],
        quote: match[0],
        start: match.index,
        end: match.index + match[0].length,
        suggestions,
      });
    }
  }
  // Prefer longer spans when matches overlap (e.g. "as soon as possible" over "soon")
  raw.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const found = [];
  for (const item of raw) {
    if (found.some((kept) => item.start < kept.end && kept.start < item.end)) continue;
    found.push(item);
  }
  return found.sort((a, b) => a.start - b.start);
}

module.exports = { detectVagueWords, VAGUE_WORDS: WORDS };
