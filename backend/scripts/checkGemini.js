const config = require('../config');
const { getAiSuggestions } = require('../services/aiProvider');
const { getAiResult } = require('../services/aiSuggestionService');

const SAMPLE_REQUEST = 'I need a website for my bakery with 5 pages and a budget of 10000 rupees. I also want online ordering and customer reviews.';

async function main() {
  console.log('=== 1. Configuration Validation ===');
  console.log(`AI_ENABLED: ${config.aiEnabled}`);
  console.log(`AI_API_KEY: ${config.aiApiKey ? `present (length ${config.aiApiKey.length})` : 'missing'}`);
  console.log(`GEMINI_MODEL: ${config.aiModel || 'missing'}`);

  if (!config.aiApiKey) {
    console.error('\nFAIL: AI_API_KEY is missing. Set AI_API_KEY in backend/.env (or Render env) before running live Gemini verification.');
    process.exitCode = 1;
    return;
  }

  console.log('\n=== 2. Live Gemini Model Availability Check ===');
  const modelUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.aiModel)}`;
  let modelRes;
  try {
    modelRes = await fetch(modelUrl, {
      method: 'GET',
      headers: { 'x-goog-api-key': config.aiApiKey },
    });
  } catch (error) {
    console.error(`FAIL: Network error contacting Gemini models endpoint (${error.message}).`);
    process.exitCode = 1;
    return;
  }

  console.log(`Model lookup HTTP status: ${modelRes.status}`);
  if (!modelRes.ok) {
    let errStatus = '';
    let errMsg = '';
    try {
      const payload = await modelRes.json();
      errStatus = payload?.error?.status || '';
      errMsg = payload?.error?.message || '';
    } catch {
      // Ignore non-JSON error bodies.
    }
    console.error(`FAIL: Gemini rejected model check (${modelRes.status} ${errStatus}): ${errMsg || 'No detail'}`);
    if (modelRes.status === 403) {
      console.error('Hint for HTTP 403: Check that the key is a Gemini API key from Google AI Studio (not a service account/OAuth token), remove HTTP referrer/IP restrictions for backend calls, ensure Generative Language API is enabled on that project, and confirm free-tier verification in AI Studio.');
    }
    process.exitCode = 1;
    return;
  }

  console.log('\n=== 3. Live Gemini generateContent & Quote Processing Check ===');
  try {
    const rawSuggestions = await getAiSuggestions(SAMPLE_REQUEST);
    console.log(`Gemini accepted request and returned ${rawSuggestions.length} raw suggestion(s).`);

    const previousEnabled = config.aiEnabled;
    config.aiEnabled = true;
    try {
      const processed = await getAiResult(SAMPLE_REQUEST, true);
      console.log(`Processed AI result status: ${processed.status} (verified=${processed.suggestions.length}, setAside=${processed.setAside})`);
      if (!previousEnabled) {
        console.warn('NOTE: AI_ENABLED is currently false in config; set AI_ENABLED=true so /api/analyze enables AI.');
      }
    } finally {
      config.aiEnabled = previousEnabled;
    }
  } catch (error) {
    console.error(`FAIL: Live generateContent failed (${error.code} / ${error.reason}): ${error.message}`);
    process.exitCode = 1;
  }
}

main();
