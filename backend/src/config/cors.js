const normalizeOrigin = (origin) => {
  try {
    const parsed = new URL(String(origin).trim());
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash
    ) {
      return null;
    }
    return parsed.origin;
  } catch (_error) {
    return null;
  }
};

const getAllowedOrigins = () => {
  const configuredValue = process.env.CORS_ALLOWED_ORIGINS || process.env.FRONTEND_URL || '';
  const configuredOrigins = configuredValue
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  if (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0) {
    throw new Error('CORS_ALLOWED_ORIGINS or FRONTEND_URL is required in production');
  }

  const developmentOrigins = process.env.NODE_ENV === 'production'
    ? []
    : [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:8080',
        'http://127.0.0.1:8080'
      ];

  return new Set([...configuredOrigins, ...developmentOrigins]);
};

const createOriginValidator = (allowedOrigins = getAllowedOrigins()) => (origin, callback) => {
  // Requests without Origin are non-browser clients and are still authenticated normally.
  if (!origin) return callback(null, true);

  const normalizedOrigin = normalizeOrigin(origin);
  if (normalizedOrigin && allowedOrigins.has(normalizedOrigin)) {
    return callback(null, true);
  }

  const error = new Error('Origin is not allowed');
  error.statusCode = 403;
  return callback(error);
};

module.exports = {
  normalizeOrigin,
  getAllowedOrigins,
  createOriginValidator
};
