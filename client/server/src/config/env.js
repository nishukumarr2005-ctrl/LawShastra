const gEnv =
  (typeof globalThis !== 'undefined' && globalThis.process?.env)
    ? globalThis.process.env
    : (typeof process !== 'undefined' ? process.env : {})

const isProduction = (gEnv.NODE_ENV || 'development') === 'production'
const jwtSecret = gEnv.JWT_SECRET || ''
const jwtRefreshSecret = gEnv.JWT_REFRESH_SECRET || ''

if (isProduction) {
  const weak = new Set([
    '',
    'local-development-secret',
    'local-development-refresh-secret',
    'change_this_secure_secret',
    'change_this_refresh_secret',
  ])
  if (weak.has(jwtSecret) || weak.has(jwtRefreshSecret) || jwtSecret.length < 32 || jwtRefreshSecret.length < 32) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set to strong values (>=32 chars) in production')
  }
}

export const env = {
  port: Number(gEnv.PORT || 5000),
  nodeEnv: gEnv.NODE_ENV || 'development',
  databaseUrl: gEnv.DATABASE_URL || '',
  jwtSecret: jwtSecret || 'local-development-secret',
  jwtExpiresIn: gEnv.JWT_EXPIRES_IN || '7d',
  jwtRefreshSecret: jwtRefreshSecret || 'local-development-refresh-secret',
  jwtRefreshExpiresIn: gEnv.JWT_REFRESH_EXPIRES_IN || '30d',
  corsOrigin: gEnv.CORS_ORIGIN || 'http://localhost:5173',
  apiVersion: gEnv.API_VERSION || 'v1',
  logLevel: gEnv.LOG_LEVEL || 'info',
  rateLimitWindowMs: Number(gEnv.RATE_LIMIT_WINDOW_MS || 900000),
  rateLimitMaxRequests: Number(gEnv.RATE_LIMIT_MAX_REQUESTS || 1000),
  authRateLimitMaxRequests: Number(gEnv.RATE_LIMIT_AUTH_MAX_REQUESTS || 30),
  exposeDocs: gEnv.EXPOSE_DOCS || '',
  isProduction,
}

if (gEnv && !gEnv.DATABASE_URL && env.databaseUrl) {
  gEnv.DATABASE_URL = env.databaseUrl
}
