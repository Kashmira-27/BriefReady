function makeSuggestion(quote, reason, question) {
  return { quote, reason, question, label: 'UNCLEAR', source: 'ai' };
}

const ORDER_FORM_SUGGESTION = () =>
  makeSuggestion(
    'online order form',
    'The fields and payment flow for the order form are unspecified.',
    'What information should customers enter in the online order form?'
  );

const PHOTOS_SUGGESTION = () =>
  makeSuggestion(
    'the photos',
    'The photos mentioned for the website are not described yet.',
    'What photos will you send for the website, and in what format?'
  );

const MOCK_MODES = {
  ok: () => ({
    ai: { used: true, status: 'ok', suggestions: [ORDER_FORM_SUGGESTION(), PHOTOS_SUGGESTION()], setAside: 0 },
  }),
  empty: () => ({
    ai: { used: true, status: 'ok', suggestions: [], setAside: 0 },
  }),
  unavailable: () => ({
    ai: { used: false, status: 'unavailable', suggestions: [], setAside: 0 },
  }),
  timeout: () => ({
    ai: { used: false, status: 'timeout', suggestions: [], setAside: 0 },
  }),
  invalid: () => ({
    ai: { used: false, status: 'invalid', suggestions: [], setAside: 0 },
  }),
  invalidkept: () => ({
    ai: { used: true, status: 'invalid', suggestions: [ORDER_FORM_SUGGESTION()], setAside: 1 },
  }),
  toolong: () => ({
    ai: { used: false, status: 'too_long', suggestions: [], setAside: 0 },
  }),
  setaside: () => ({
    ai: { used: true, status: 'ok', suggestions: [ORDER_FORM_SUGGESTION()], setAside: 2 },
  }),
};

export const MOCK_AI_MODES = Object.keys(MOCK_MODES);

export function applyMockAi(data, mode) {
  const build = MOCK_MODES[mode];
  if (!build || !data || typeof data !== 'object') return data;

  let cloned;
  try {
    cloned = JSON.parse(JSON.stringify(data));
  } catch {
    cloned = { ...data };
  }

  const { ai } = build();
  cloned.ai = ai;

  const existingQuestions = Array.isArray(cloned.questions) ? cloned.questions : [];
  const ruleQuestions = existingQuestions.filter(
    (item) => !(item && (item.source === 'ai' || item.aiGenerated === true))
  );
  const maxPriority = ruleQuestions.reduce(
    (max, item) => (item && typeof item.priority === 'number' && item.priority > max ? item.priority : max),
    0
  );
  const aiQuestions = ai.suggestions.map((suggestion, index) => ({
    question: suggestion.question,
    quote: suggestion.quote,
    reason: suggestion.reason,
    field: null,
    priority: maxPriority + 1 + index,
    source: 'ai',
    aiGenerated: true,
  }));

  cloned.questions = [...ruleQuestions, ...aiQuestions];
  return cloned;
}

export const mockAi = applyMockAi;

export default applyMockAi;
