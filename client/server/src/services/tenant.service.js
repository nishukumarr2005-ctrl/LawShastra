import { getPrisma } from '../config/database.js'
import { runWithTenant } from '../config/tenantContext.js'
import { getPdfBucket } from '../config/storage.js'
import { hashPassword } from '../utils/crypto.js'
import { ROLES } from '../config/rbac.js'
import { DEFAULT_FOOTER_CONFIG, DEFAULT_SITE_SETTINGS } from './site.service.js'

const platform = (fn) => runWithTenant({ tenantId: null, tenantSlug: '*' }, fn)

const cleanSlug = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)

export const DEFAULT_TENANT = {
  id: 1,
  name: 'LexQuora',
  slug: 'lexquora',
  domain: 'lexquora.in',
  status: 'ACTIVE',
  plan: 'STANDARD',
  isDefault: true,
}

const normalizeHost = (host) =>
  String(host || '')
    .toLowerCase()
    .split(':')[0]
    .replace(/^www\./, '')
    .trim()

/** Resolve the active tenant from explicit id/slug or request host. */
export const resolveTenant = async ({ tenantId, slug, host } = {}) =>
  platform(async () => {
    try {
      const db = getPrisma()

      if (tenantId !== undefined && tenantId !== null && tenantId !== '') {
        const byId = await db.tenant.findUnique({ where: { id: Number(tenantId) } })
        if (byId) return byId
      }

      const clean = cleanSlug(slug)
      if (clean) {
        const bySlug = await db.tenant.findUnique({ where: { slug: clean } })
        if (bySlug) return bySlug
      }

      const hostname = normalizeHost(host)
      if (hostname && !/^(localhost|127\.0\.0\.1)$/.test(hostname)) {
        const byDomain = await db.tenant.findUnique({ where: { domain: hostname } })
        if (byDomain) return byDomain
      }

      const fallback = await db.tenant.findFirst({
        where: { isDefault: true },
        orderBy: { id: 'asc' },
      })
      return fallback || DEFAULT_TENANT
    } catch {
      // Keep the API usable in tests/local envs without a configured Prisma adapter.
      return DEFAULT_TENANT
    }
  })

export const getTenantById = (id) =>
  platform(async () => {
    try {
      return await getPrisma().tenant.findUnique({ where: { id: Number(id) } })
    } catch {
      return Number(id) === 1 ? DEFAULT_TENANT : null
    }
  })

export const listTenants = () =>
  platform(() => getPrisma().tenant.findMany({ orderBy: { id: 'asc' } }))

export const createTenant = async (payload = {}) =>
  platform(async () => {
    const db = getPrisma()
    const name = String(payload.name || '').trim()
    const slug = cleanSlug(payload.slug || name)
    const domain = payload.domain ? normalizeHost(payload.domain) || null : null

    if (!name || !slug) {
      throw new Error('Tenant name and slug are required')
    }
    if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(slug)) {
      throw new Error('Tenant slug must be 2-49 lowercase letters, numbers or hyphens')
    }
    if (await db.tenant.findUnique({ where: { slug } })) {
      throw new Error(`Tenant slug "${slug}" is already in use`)
    }
    if (domain && (await db.tenant.findUnique({ where: { domain } }))) {
      throw new Error(`Domain "${domain}" is already assigned to another tenant`)
    }

    const tenant = await db.tenant.create({
      data: {
        name,
        slug,
        domain,
        status: 'ACTIVE',
        plan: payload.plan || 'STANDARD',
        isDefault: false,
      },
    })

    // Every tenant starts with its own branding row and an administrator account.
    await db.siteSetting.create({
      data: {
        tenantId: tenant.id,
        ...DEFAULT_SITE_SETTINGS,
        siteName: name,
        footerConfig: JSON.stringify({
          ...DEFAULT_FOOTER_CONFIG,
          copyrightText: `© {year} ${name}. All rights reserved.`,
        }),
      },
    })

    const adminEmail = String(payload.adminEmail || `admin@${slug}.in`)
      .toLowerCase()
      .trim()
    const existingAdmin = await db.user.findFirst({ where: { email: adminEmail, tenantId: tenant.id } })
    if (!existingAdmin) {
      await db.user.create({
        data: {
          tenantId: tenant.id,
          name: payload.adminName || `${name} Admin`,
          email: adminEmail,
          passwordHash: await hashPassword(payload.adminPassword || 'Admin@1234'),
          role: ROLES.ADMIN,
          isActive: true,
        },
      })
    }

    return tenant
  })

export const updateTenant = async (id, patch = {}) =>
  platform(async () => {
    const db = getPrisma()
    const existing = await db.tenant.findUnique({ where: { id: Number(id) } })
    if (!existing) return null

    const data = {}
    if (patch.name !== undefined) data.name = String(patch.name).trim()
    if (patch.slug !== undefined) {
      const slug = cleanSlug(patch.slug)
      if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(slug)) {
        throw new Error('Invalid tenant slug')
      }
      const clash = await db.tenant.findUnique({ where: { slug } })
      if (clash && clash.id !== existing.id) throw new Error('Tenant slug already in use')
      data.slug = slug
    }
    if (patch.domain !== undefined) {
      const domain = patch.domain ? normalizeHost(patch.domain) || null : null
      if (domain) {
        const clash = await db.tenant.findUnique({ where: { domain } })
        if (clash && clash.id !== existing.id) throw new Error('Domain already in use')
      }
      data.domain = domain
    }
    if (patch.status !== undefined) data.status = patch.status
    if (patch.plan !== undefined) data.plan = patch.plan

    return db.tenant.update({ where: { id: existing.id }, data })
  })

/** Delete a tenant's rows and all of its prefixed KV objects. Never deletes the default tenant. */
export const deleteTenant = async (id) =>
  platform(async () => {
    const tenantId = Number(id)
    const db = getPrisma()
    const tenant = await db.tenant.findUnique({ where: { id: tenantId } })
    if (!tenant) return false
    if (tenant.isDefault || tenantId === 1) {
      throw new Error('The default tenant cannot be deleted')
    }

    // Children first to respect existing foreign keys.
    const tables = [
      'lawPdfPage',
      'lawPdf',
      'chapter',
      'subcategory',
      'law',
      'category',
      'refreshToken',
      'auditLog',
      'user',
      'siteSetting',
      'article',
      'page',
      'media',
      'tag',
      'cmsSubcategory',
      'course',
      'apiKey',
      'homepageBlock',
      'banner',
      'menuItem',
      'visibilityRule',
      'seoEntry',
      'adminRole',
      'featureFlag',
      'adminActivityLog',
      'notification',
      'backup',
      'maintenanceTask',
    ]
    for (const table of tables) {
      await db[table].deleteMany({ where: { tenantId } })
    }
    await db.tenant.delete({ where: { id: tenantId } })

    const bucket = getPdfBucket()
    if (bucket?.list) {
      try {
        let cursor
        do {
          const listed = await bucket.list({ prefix: `t${tenantId}:`, cursor, limit: 1000 })
          if (Array.isArray(listed?.keys) && listed.keys.length) {
            await Promise.all(listed.keys.map((item) => bucket.delete(item.name)))
          }
          cursor = listed?.list_complete ? undefined : listed?.cursor
        } while (cursor)
      } catch {
        // KV cleanup is best-effort; DB tenant rows are already removed.
      }
    }

    return true
  })
