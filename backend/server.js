const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const analysisRoutes = require('./routes/analysisRoutes');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin(origin, callback) {
  if (!origin || config.clientOrigins.includes('*') || config.clientOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('Origin is not allowed by CORS.'));
} }));
app.use(express.json({ limit: `${Math.ceil(config.maxRequestTextLength / 1024) + 10}kb` }));
app.use('/api', rateLimit({ windowMs: config.rateLimitWindowMs, limit: config.rateLimitMax, standardHeaders: 'draft-7', legacyHeaders: false }));
app.get('/', (_req, res) => res.json({
  success: true,
  name: 'BriefReady API',
  status: 'running',
  endpoints: {
    health: { method: 'GET', path: '/health' },
    analyze: { method: 'POST', path: '/api/analyze', body: { requestText: 'Your project request goes here' } },
    history: { method: 'GET', path: '/api/history' }
  }
}));
app.get('/health', (_req, res) => res.json({ success: true, status: 'ok' }));
app.use('/api', analysisRoutes);
app.use((req, res) => res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found.' } }));
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.too.large') return res.status(413).json({ success: false, error: { code: 'REQUEST_TOO_LARGE', message: 'Request body is too large.' } });
  if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ success: false, error: { code: 'INVALID_JSON', message: 'Request body must contain valid JSON.' } });
  if (error.message === 'Origin is not allowed by CORS.') return res.status(403).json({ success: false, error: { code: 'CORS_ORIGIN_DENIED', message: 'This origin is not allowed.' } });
  if (config.nodeEnv !== 'production') console.error(error);
  return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' } });
});

if (require.main === module) app.listen(config.port, () => console.log(`BriefReady API listening on port ${config.port}`));
module.exports = app;
