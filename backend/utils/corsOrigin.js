function isOriginAllowed(origin, { isDev, clientOrigins }) {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, '');
  return (isDev && normalized === 'http://localhost:5173')
    || (isDev && clientOrigins.includes('*'))
    || clientOrigins.includes(normalized);
}

module.exports = { isOriginAllowed };
