require('dotenv').config();
const path = require('node:path');

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const configuredDatabasePath = process.env.DATABASE_PATH || './data/briefready.sqlite';
const databasePath = path.isAbsolute(configuredDatabasePath)
  ? configuredDatabasePath
  : path.resolve(__dirname, '..', configuredDatabasePath);

module.exports = {
  port: parsePositiveInt(process.env.PORT, 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',').map((origin) => origin.trim()).filter(Boolean),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 900000),
  rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 100),
  maxRequestTextLength: parsePositiveInt(process.env.MAX_REQUEST_TEXT_LENGTH, 12000),
  databasePath,
  aiEnabled: process.env.AI_ENABLED === 'true'
};
