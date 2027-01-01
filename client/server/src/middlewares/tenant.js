import { extractToken } from './auth.js'
import { verifyAccessToken } from '../utils/jwt.js'
import { runWithTenant } from '../config/tenantContext.js'
import { getTenantById, resolveTenant } from '../services/tenant.service.js'

const normalizeHost = (value) =>
  String(value || '')
    .toLowerCase()
    .split(':')[0]
    .replace(/^www\./, '')
    .trim()

/**
 * Resolves the active tenant for every API request and opens an
 * AsyncLocalStorage scope for the duration of the request.
 *
 * Priority:
 *  1. Signed-in user's tenant from the JWT (cannot be spoofed by headers).
 *  2. SUPER_ADMIN may override with x-tenant-slug / x-tenant-id / ?tenant=.
 *  3. Unauthenticated requests resolve by trusted Host/domain mapping, then
 *     explicit tenant slug/id (for first-party clients), then default tenant.
 *     Origin/Referer are never trusted for tenant selection.
 */
export const tenantResolver = async (req, _res, next) => {
  try {
    const decoded = verifyAccessToken(extractToken(req))
    const overrideSlug = req.headers['x-tenant-slug'] || req.query?.tenant
    const overrideId = req.headers['x-tenant-id'] || req.query?.tenantId
    const canSwitch = decoded?.role === 'SUPER_ADMIN' && Boolean(overrideSlug || overrideId)

    let tenant = null
    if (decoded?.tenantId && !canSwitch) {
      tenant = await getTenantById(decoded.tenantId)
    }

    if (!tenant) {
      tenant = await resolveTenant({
        tenantId: canSwitch ? overrideId : req.query?.tenantId,
        slug: canSwitch ? overrideSlug : (req.headers['x-tenant-slug'] || req.query?.tenant),
        host: normalizeHost(req.headers.host),
      })
    }

    req.tenant = tenant
    req.auth = decoded || null
    return runWithTenant(
      {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        tenant,
        isPlatformAdmin: decoded?.role === 'SUPER_ADMIN',
      },
      () => next(),
    )
  } catch (error) {
    return next(error)
  }
}

/** Super-admin guard for platform-wide tenant management endpoints. */
export const requirePlatformAdmin = (req, res, next) => {
  if (req.user?.role !== 'SUPER_ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Super administrator access required',
      errors: [],
    })
  }
  return next()
}
