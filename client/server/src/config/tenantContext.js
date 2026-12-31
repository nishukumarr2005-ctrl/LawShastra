import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Per-request tenant context. Cloudflare Workers (with nodejs_compat) and Node
 * both support AsyncLocalStorage, so every Prisma query issued anywhere in a
 * request automatically sees the tenant resolved by the middleware — without
 * threading tenant IDs through dozens of service signatures.
 *
 * When no context is active (scripts, unit tests), tenant 1 (the default
 * LexQuora tenant) is assumed for backwards compatibility.
 */
const storage = new AsyncLocalStorage()

export const DEFAULT_TENANT_ID = 1

export const runWithTenant = (context, fn) => storage.run(context, fn)

export const getTenantContext = () =>
  storage.getStore() || { tenantId: DEFAULT_TENANT_ID, tenantSlug: 'lexquora' }

export const getTenantId = () => getTenantContext().tenantId ?? DEFAULT_TENANT_ID

/** Platform-wide context used only by super-admin tenant management. */
export const isPlatformContext = () => getTenantContext().tenantId === null
