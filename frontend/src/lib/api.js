const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

const MERGE_ERROR_MESSAGES = {
  DUPLICATE_FIELD: 'Each question can only be answered once.',
  UNKNOWN_FIELD: 'One answer does not match a question for this request.',
  INVALID_OPTION: 'That option is not allowed for this question.',
  INVALID_DATE: 'Please choose a future date.',
  INVALID_AMOUNT: 'Please enter an amount above zero.',
  INVALID_TEXT_ANSWER: 'Please type an answer.',
  INVALID_ANSWER_TYPE: 'That answer type is not allowed for this question.',
};

function friendlyMessage(status, code, backendMessage, isMerge) {
  if (code === 'AI_ROUTE_RATE_LIMITED' || status === 429) {
    return 'Too many requests. Please wait a few minutes and try again.';
  }
  if (status === 413) {
    return 'Your request must be 12,000 characters or fewer.';
  }
  if (status === 403 || code === 'CORS_ORIGIN_DENIED') {
    return 'This site is not allowed to reach the server. Please check the allowed site settings and try again.';
  }
  if (isMerge && code && MERGE_ERROR_MESSAGES[code]) {
    return MERGE_ERROR_MESSAGES[code];
  }
  if (backendMessage) {
    return backendMessage;
  }
  return 'The server could not handle that request right now. Please try again in a moment.';
}

async function postJson(path, payload, signal, isMerge) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err instanceof TypeError || (err && err.name === 'TypeError')) {
      throw new Error('The server is not reachable right now. Please try again in a moment.');
    }
    if (err && err.name === 'AbortError') {
      throw err;
    }
    throw new Error('The server is not reachable right now. Please try again in a moment.');
  }

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }

  if (!response.ok) {
    const code = data && data.error ? data.error.code : null;
    const backendMessage = data && data.error ? data.error.message : null;
    throw new Error(friendlyMessage(response.status, code, backendMessage, isMerge));
  }

  return data;
}

export async function analyze(requestText, { useAi = false, signal } = {}) {
  const payload = { requestText };
  if (useAi) {
    payload.useAi = true;
  }
  const data = await postJson('/api/analyze', payload, signal, false);
  if (import.meta.env.DEV && useAi && typeof window !== 'undefined') {
    const mode = new URLSearchParams(window.location.search).get('mockAi');
    if (mode) {
      const { applyMockAi } = await import('../dev/mockAi.js');
      return applyMockAi(data, mode);
    }
  }
  return data;
}

export async function merge(requestText, answers, { signal } = {}) {
  return postJson('/api/merge', { requestText, answers }, signal, true);
}
