export function aiStatusMessage(ai) {
  if (!ai || typeof ai !== 'object') return '';

  const suggestions = Array.isArray(ai.suggestions) ? ai.suggestions : [];
  const hasSuggestions = suggestions.length > 0;

  let message = '';
  switch (ai.status) {
    case 'ok':
      message = hasSuggestions ? '' : 'AI found nothing extra to ask.';
      break;
    case 'unavailable':
      message = 'AI suggestions are not available right now. The rule-based review above is complete.';
      break;
    case 'timeout':
      message = 'AI took too long, so only the rule-based review is shown.';
      break;
    case 'invalid':
      message = hasSuggestions
        ? ''
        : 'AI returned an unusable answer, so only the rule-based review is shown.';
      break;
    case 'too_long':
      message = 'AI works on requests up to 4,000 characters. Showing the rule-based review.';
      break;
    case 'off':
    default:
      message = '';
      break;
  }

  const parts = [];
  if (message) parts.push(message);
  if (typeof ai.setAside === 'number' && ai.setAside > 0) {
    parts.push(
      ai.setAside === 1
        ? '1 AI suggestion was set aside because its quote was not found in your text.'
        : `${ai.setAside} AI suggestions were set aside because their quote was not found in your text.`
    );
  }
  return parts.join(' ');
}

export function splitQuestions(questions) {
  if (!Array.isArray(questions)) {
    return { ruleQuestions: [], aiQuestions: [] };
  }
  const ruleQuestions = [];
  const aiQuestions = [];
  for (const item of questions) {
    if (item && (item.source === 'ai' || item.aiGenerated === true)) {
      aiQuestions.push(item);
    } else {
      ruleQuestions.push(item);
    }
  }
  return { ruleQuestions, aiQuestions };
}

export function findQuoteOffset(text, quote) {
  if (typeof text !== 'string' || typeof quote !== 'string' || quote === '') {
    return null;
  }
  const start = text.indexOf(quote);
  if (start === -1) return null;
  return { start, end: start + quote.length };
}
