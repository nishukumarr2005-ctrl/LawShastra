import { extractToken } from './auth.js'
import { verifyAccessToken } from '../utils/jwt.js'
import { runWithTenant } from '../config/tenantContext.js'
import { getTenantById, resolveTenant } from '../services/tenant.service.js'

const hostFromUrl = (value) => {
  try {
    return value ? new URL(String(value)).host : ''
  } catch {
    return ''
  }
}

/**
 * Resolves the active tenant for every API request and opens an
 * AsyncLocalStorage scope for the duration of the request.
 *
 * Priority:
 *  1. Signed-in user's tenant from the JWT (cannot be spoofed by headers).
 *  2. SUPER_ADMIN may override with x-tenant-slug / x-tenant-id / ?tenant=.
 *  3. Unauthenticated / login requests resolve via x-tenant-slug,
 *     x-tenant-host / origin / referer / ?tenant= / body.tenantSlug / Host,
 *     falling back to the default tenant.
 */
export const tenantResolver = async (req, _res, next) => {
  try {
    const decoded = verifyAccessToken(extractToken(req))
    const overrideSlug = req.headers['x-tenant-slug'] || req.query?.tenant || req.body?.tenantSlug
    const overrideId = req.headers['x-tenant-id'] || req.query?.tenantId
    const canSwitch = decoded?.role === 'SUPER_ADMIN' && Boolean(overrideSlug || overrideId)

    let tenant = !canSwitch && decoded?.tenantId ? await getTenantById(decoded.tenantId) : null
    if (!tenant) {
      tenant = await resolveTenant({
        tenantId: overrideId,
        slug: overrideSlug,
        host:
          req.headers['x-tenant-host'] ||
          hostFromUrl(req.headers.origin) ||
          hostFromUrl(req.headers.referer) ||
          req.headers.host,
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
