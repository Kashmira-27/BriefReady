require('dotenv').config();

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const normalizeEnv = (value) => {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
};

const normalizeModelName = (value) => normalizeEnv(value).replace(/^models\//i, '');

const nodeEnv = normalizeEnv(process.env.NODE_ENV) || 'development';
const productionClientDefault = 'https://brief-ready-ns5a.vercel.app';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

module.exports = {
  port: parsePositiveInt(process.env.PORT, 3001),
  nodeEnv,
  clientOrigins: (normalizeEnv(process.env.CLIENT_ORIGIN) || (nodeEnv === 'production' ? productionClientDefault : 'http://localhost:5173'))
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 900000),
  rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 300),
  rateLimitAnalyzeMax: parsePositiveInt(process.env.RATE_LIMIT_ANALYZE_MAX, 120),
  rateLimitAiMax: parsePositiveInt(process.env.RATE_LIMIT_AI_MAX, 20),
  maxRequestTextLength: parsePositiveInt(process.env.MAX_REQUEST_TEXT_LENGTH, 12000),
  aiEnabled: normalizeEnv(process.env.AI_ENABLED).toLowerCase() === 'true',
  aiApiKey: normalizeEnv(process.env.AI_API_KEY),
  aiModel: normalizeModelName(process.env.AI_MODEL || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL),
  defaultGeminiModel: DEFAULT_GEMINI_MODEL,
  aiTimeoutMs: 12000,
  requestTimeoutMs: 15000,
};
