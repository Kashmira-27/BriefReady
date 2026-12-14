require('dotenv').config();

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const normalizeEnv = (value) => (typeof value === 'string' ? value.trim() : '');
const normalizeModelName = (value) => normalizeEnv(value).replace(/^models\//i, '');

const nodeEnv = normalizeEnv(process.env.NODE_ENV) || 'development';
const productionClientDefault = 'https://brief-ready-ns5a.vercel.app';

module.exports = {
  port: parsePositiveInt(process.env.PORT, 3001),
  nodeEnv,
  clientOrigins: (normalizeEnv(process.env.CLIENT_ORIGIN) || (nodeEnv === 'production' ? productionClientDefault : 'http://localhost:5173'))
    .split(',').map((origin) => origin.trim()).filter(Boolean),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 900000),
  rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 300),
  maxRequestTextLength: parsePositiveInt(process.env.MAX_REQUEST_TEXT_LENGTH, 12000),
  aiEnabled: normalizeEnv(process.env.AI_ENABLED).toLowerCase() === 'true',
  aiApiKey: normalizeEnv(process.env.AI_API_KEY),
  aiModel: normalizeModelName(process.env.GEMINI_MODEL || process.env.AI_MODEL || 'gemini-2.5-flash'),
  aiTimeoutMs: 12000,
  requestTimeoutMs: 15000,
};
