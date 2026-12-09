const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export async function analyze(requestText, { signal } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestText }),
      signal,
    });
  } catch (err) {
    if (err instanceof TypeError || (err && err.name === 'TypeError')) {
      throw new Error('The server is not reachable right now. Please try again in a moment.');
    }
    throw err;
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

    let message;
    if (response.status === 403 || code === 'CORS_ORIGIN_DENIED') {
      message = `This site is not allowed to reach the server. Check VITE_API_URL (currently ${API_URL}) and the server's CLIENT_ORIGIN setting.`;
    } else if (response.status === 429 || code === 'RATE_LIMITED') {
      message = 'Too many requests, please wait a minute and try again.';
    } else if (backendMessage) {
      message = backendMessage;
    } else {
      message = `Server error (${response.status}).`;
    }
    throw new Error(message);
  }

  return data;
}
