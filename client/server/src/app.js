import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import { env } from './config/env.js'
import { swaggerSpec } from './config/swagger.js'
import apiRoutes from './routes/index.js'
import { tenantResolver } from './middlewares/tenant.js'
import { notFoundHandler } from './middlewares/notFound.js'
import { errorHandler } from './middlewares/errorHandler.js'

const app = express()

const allowedOrigins = env.corsOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

const isAllowedDevOrigin = (origin) =>
  env.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)

const corsOptions = {
  origin(origin, callback) {
    // allow non-browser / same-origin requests with no Origin header
    if (!origin) return callback(null, true)
    if (allowedOrigins.includes(origin)) return callback(null, true)
    if (isAllowedDevOrigin(origin)) return callback(null, true)
    return callback(new Error(`Not allowed by CORS: ${origin}`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Tenant-Slug', 'X-Tenant-Id', 'X-Tenant-Host'],
}

app.use(cors(corsOptions))
app.options('*', cors(corsOptions))
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        connectSrc: ["'self'", 'https:', 'http:'],
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
)

// Lightweight body parsing to avoid body-parser/iconv-lite issues in Workers runtime
app.use((req, res, next) => {
  const method = (req.method || '').toUpperCase()
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return next()
  const ct = String(req.headers['content-type'] || '').toLowerCase()
  if (!ct.includes('application/json')) {
    req.body = req.body ?? {}
    return next()
  }
  let raw = ''
  let tooLarge = false
  req.setEncoding?.('utf8')
  req.on('data', (chunk) => {
    if (tooLarge) return
    raw += chunk
    if (raw.length > 1_000_000) {
      tooLarge = true
    }
  })
  req.on('end', () => {
    if (tooLarge) {
      return res.status(413).json({ success: false, message: 'Request body too large', errors: [] })
    }
    if (!raw) {
      req.body = {}
      return next()
    }
    try {
      req.body = JSON.parse(raw)
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid JSON body', errors: [] })
    }
    next()
  })
  req.on('error', next)
})

app.use(morgan('combined'))

const rateLimitResponse = {
  success: false,
  message: 'Too many requests. Please wait a moment and try again.',
  errors: [],
}

// Cloudflare Workers forbid timers (setInterval) in global scope, which
// express-rate-limit creates when instantiated. Build the limiters lazily on
// the first request instead. `validate: false` silences the "created in a
// request handler" warning, which cannot be avoided in this runtime.
let apiLimiter
let authLimiter

const getApiLimiter = () => {
  if (!apiLimiter) {
    apiLimiter = rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.rateLimitMaxRequests,
      standardHeaders: true,
      legacyHeaders: false,
      message: rateLimitResponse,
      validate: false,
    })
  }
  return apiLimiter
}

const getAuthLimiter = () => {
  if (!authLimiter) {
    authLimiter = rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.authRateLimitMaxRequests,
      standardHeaders: true,
      legacyHeaders: false,
      message: rateLimitResponse,
      validate: false,
    })
  }
  return authLimiter
}

// Resolve tenant for every API request (sets AsyncLocalStorage context).
app.use('/api', tenantResolver)

// Tighter limit for login attempts to slow down credential brute-forcing.
app.use('/api/v1/auth', (req, res, next) => getAuthLimiter()(req, res, next))
app.use('/api/v1', (req, res, next) => getApiLimiter()(req, res, next))

const noStore = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  next()
}

const publicCache = (req, res, next) => {
  if ((req.method || 'GET').toUpperCase() !== 'GET') return next()
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600')
  next()
}

app.use('/api/v1/admin', noStore)
app.use('/api/v1/auth', noStore)

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'API is healthy', data: { status: 'ok' } })
})

const canExposeDocs = env.nodeEnv !== 'production' || env.exposeDocs === 'true'

app.get('/api/docs.json', (req, res) => {
  if (!canExposeDocs) return res.status(404).json({ success: false, message: 'Not found', errors: [] })
  res.json(swaggerSpec)
})

app.get('/api/docs', (req, res) => {
  if (!canExposeDocs) return res.status(404).json({ success: false, message: 'Not found', errors: [] })
  const spec = swaggerSpec || {}
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const groups = {}
  for (const [p, methods] of Object.entries(spec.paths || {})) {
    for (const [m, op] of Object.entries(methods || {})) {
      const tag = (op && op.tags && op.tags[0]) || 'Other'
      if (!groups[tag]) groups[tag] = []
      groups[tag].push({
        method: m.toUpperCase(),
        path: p,
        summary: (op && op.summary) || '',
        auth: Boolean(op && op.security),
      })
    }
  }
  const sections = Object.entries(groups)
    .map(([tag, items]) => {
      const rows = items
        .map(
          (i) =>
            `<tr><td><code>${esc(i.method)}</code></td><td><code>${esc(i.path)}</code></td><td>${esc(i.summary)}</td><td>${i.auth ? 'Bearer' : ''}</td></tr>`
        )
        .join('')
      return `<details open><summary><strong>${esc(tag)}</strong> (${items.length})</summary>
<table><thead><tr><th>Method</th><th>Path</th><th>Summary</th><th>Auth</th></tr></thead><tbody>${rows}</tbody></table></details>`
    })
    .join('')
  const html = `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(spec.info?.title || 'API Docs')}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;margin:24px;color:#111;background:#fff}h1{margin:0 0 8px}p{margin:6px 0}table{border-collapse:collapse;width:100%;margin:8px 0 16px}th,td{border:1px solid #e2e5ea;padding:8px;text-align:left;font-size:14px;vertical-align:top}th{background:#f6f7f9}code{background:#f1f3f5;padding:2px 5px;border-radius:4px}details{margin:14px 0}summary{cursor:pointer;font-size:16px}.meta{color:#444}</style>
</head><body>
<h1>${esc(spec.info?.title || 'API')}</h1>
<p class="meta">${esc(spec.info?.description || '')}</p>
<p class="meta">Base: <code>${esc((spec.servers && spec.servers[0] && spec.servers[0].url) || '/api/v1')}</code> · OpenAPI: <a href="/api/docs.json">/api/docs.json</a></p>
${sections || '<p>No paths found in spec.</p>'}
</body></html>`
  res.type('html').send(html)
})

// Public GET responses are safe to cache briefly at edge/CDN; admin/auth are no-store.
app.use(`/api/${env.apiVersion}/public`, publicCache)
app.use(`/api/${env.apiVersion}`, apiRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
