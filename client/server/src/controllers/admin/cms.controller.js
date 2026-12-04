import { cms } from '../../services/admin/cms.service.js'
import { sendSuccess, sendError } from '../../utils/response.js'
import { listMenus } from '../../services/menu.service.js'
import { getSiteSettings, updateSiteSettings } from '../../services/site.service.js'

const safeLog = (actor, action, target, level = 'info') => {
  Promise.resolve(cms.logActivity(actor, action, target, level)).catch(() => {})
}

const resource = (key, opts = {}) => ({
  list: async (req, res, next) => {
    try {
      return sendSuccess(res, `${key} fetched`, await cms.list(key))
    } catch (error) {
      return next(error)
    }
  },
  get: async (req, res, next) => {
    try {
      const item = await cms.getById(key, req.params.id)
      if (!item) return sendError(res, 'Not found', [], 404)
      return sendSuccess(res, `${key} item fetched`, item)
    } catch (error) {
      return next(error)
    }
  },
  create: async (req, res, next) => {
    try {
      const body = opts.prepareCreate ? opts.prepareCreate(req.body || {}) : (req.body || {})
      const item = await cms.create(key, body)
      safeLog(req.user?.email || 'Admin', `Created ${opts.label || key}`, item.title || item.name || item.label || item.component || item.path || item.key || `#${item.id}`, 'success')
      return sendSuccess(res, `${opts.label || key} created`, item, 201)
    } catch (error) {
      return next(error)
    }
  },
  update: async (req, res, next) => {
    try {
      const body = opts.prepareUpdate ? opts.prepareUpdate(req.body || {}) : (req.body || {})
      const item = await cms.update(key, req.params.id, body)
      if (!item) return sendError(res, 'Not found', [], 404)
      safeLog(req.user?.email || 'Admin', `Updated ${opts.label || key}`, item.title || item.name || item.label || item.component || item.path || item.key || `#${item.id}`, 'success')
      return sendSuccess(res, `${opts.label || key} updated`, item)
    } catch (error) {
      return next(error)
    }
  },
  remove: async (req, res, next) => {
    try {
      const ok = await cms.remove(key, req.params.id)
      if (!ok) return sendError(res, 'Not found', [], 404)
      safeLog(req.user?.email || 'Admin', `Deleted ${opts.label || key}`, `#${req.params.id}`, 'warning')
      return sendSuccess(res, `${opts.label || key} deleted`, { id: Number(req.params.id) })
    } catch (error) {
      return next(error)
    }
  },
})

export const subcategories = resource('subcategories', { label: 'subcategory', prepareCreate: (b) => ({ name: b.name || 'Untitled', slug: b.slug || cms.slugify(b.name || ''), categoryId: b.categoryId ?? 0, status: b.status || 'Draft' }), prepareUpdate: (b) => ({ ...b, ...(b.name && !b.slug ? { slug: cms.slugify(b.name) } : {}), ...(b.categoryId !== undefined ? { categoryId: b.categoryId } : {}) }) })
export const articles = resource('articles', { label: 'article', prepareCreate: (b) => ({ title: b.title || 'Untitled', slug: b.slug || cms.slugify(b.title || ''), categoryId: b.categoryId ?? null, excerpt: b.excerpt || '', content: b.content || '', status: b.status || 'Draft', author: b.author || 'Admin', tags: b.tags || [], updatedAt: new Date().toISOString() }), prepareUpdate: (b) => ({ ...b, updatedAt: new Date().toISOString(), ...(b.title && !b.slug ? { slug: cms.slugify(b.title) } : {}) }) })
export const pages = resource('pages', { label: 'page', prepareCreate: (b) => ({ title: b.title || 'Untitled', slug: b.slug || cms.slugify(b.title || ''), status: b.status || 'Draft', template: b.template || 'Standard', content: b.content || '', updatedAt: new Date().toISOString() }), prepareUpdate: (b) => ({ ...b, updatedAt: new Date().toISOString() }) })
export const media = resource('media', { label: 'media', prepareCreate: (b) => ({ name: b.name || 'file', type: b.type || 'Document', url: b.url || `/uploads/${cms.slugify(b.name || 'file')}`, size: b.size || '—', updatedAt: new Date().toISOString() }) })
export const tags = resource('tags', { label: 'tag', prepareCreate: (b) => ({ name: b.name || 'tag', slug: b.slug || cms.slugify(b.name || ''), usage: b.usage ?? 0 }) })
export const homepageBlocks = resource('homepageBlocks', { label: 'homepage block', prepareCreate: (b) => ({ title: b.title || 'Block', type: b.type || 'Custom', enabled: b.enabled ?? true, order: Number(b.order) || 0, content: b.content }), prepareUpdate: (b) => ({ ...b, ...(b.order !== undefined ? { order: Number(b.order) } : {}) }) })
export const banners = resource('banners', { label: 'banner', prepareCreate: (b) => ({ title: b.title || 'Banner', location: b.location || 'Homepage', status: b.status || 'Active', link: b.link || '/', image: b.image || '', content: b.content, order: Number(b.order) || 0, startAt: b.startAt, endAt: b.endAt, deviceTarget: b.deviceTarget || 'All' }), prepareUpdate: (b) => ({ ...b, ...(b.order !== undefined ? { order: Number(b.order) } : {}) }) })
export const visibilityRules = resource('visibilityRules', { label: 'visibility rule', prepareCreate: (b) => ({ component: b.component || 'Component', desktop: b.desktop ?? true, tablet: b.tablet ?? true, mobile: b.mobile ?? true, note: b.note || '' }) })
export const seoEntries = resource('seoEntries', { label: 'seo entry', prepareCreate: (b) => ({ path: b.path || '/', title: b.title || '', description: b.description || '', noindex: b.noindex ?? false, image: b.image || '', canonicalUrl: b.canonicalUrl || '', nofollow: b.nofollow ?? false }) })
export const featureFlags = resource('featureFlags', { label: 'feature flag', prepareCreate: (b) => ({ key: b.key || cms.slugify(b.label || 'flag'), label: b.label || 'Flag', enabled: b.enabled ?? false, description: b.description || '' }) })
export const roles = resource('roles', { label: 'role', prepareCreate: (b) => ({ name: b.name || 'ROLE', description: b.description || '', permissions: b.permissions || [] }) })
export const maintenance = resource('maintenance', { label: 'maintenance task' })

export const toggleFeatureFlag = async (req, res, next) => {
  try {
    const item = await cms.toggleFlag(req.params.id)
    if (!item) return sendError(res, 'Not found', [], 404)
    safeLog(req.user?.email || 'Admin', 'Toggled feature flag', item.label, 'success')
    return sendSuccess(res, 'Feature flag toggled', item)
  } catch (error) {
    return next(error)
  }
}

export const getSettings = async (req, res, next) => {
  try {
    const settings = await getSiteSettings()
    return sendSuccess(res, 'Settings fetched', settings)
  } catch (error) {
    return next(error)
  }
}

export const updateSettings = async (req, res, next) => {
  try {
    const settings = await updateSiteSettings(req.body || {})
    safeLog(req.user?.email || 'Admin', 'Updated settings', 'website settings', 'success')
    return sendSuccess(res, 'Settings updated', settings)
  } catch (error) {
    return next(error)
  }
}

export const listActivityLogs = async (req, res, next) => {
  try { return sendSuccess(res, 'Activity logs fetched', await cms.list('activityLogs')) } catch (error) { return next(error) }
}
export const createActivityLog = async (req, res, next) => {
  try {
    const b = req.body || {}
    const item = await cms.create('activityLogs', { actor: b.actor || req.user?.email || 'Admin', action: b.action || 'Action', target: b.target || '', createdAt: new Date().toISOString(), level: b.level || 'info' })
    return sendSuccess(res, 'Activity log created', item, 201)
  } catch (error) { return next(error) }
}

export const listNotifications = async (req, res, next) => {
  try { return sendSuccess(res, 'Notifications fetched', await cms.list('notifications')) } catch (error) { return next(error) }
}
export const createNotification = async (req, res, next) => {
  try {
    const b = req.body || {}
    const item = await cms.create('notifications', { title: b.title || 'Notification', message: b.message || '', channel: b.channel || 'In-App', read: false, createdAt: new Date().toISOString() })
    return sendSuccess(res, 'Notification created', item, 201)
  } catch (error) { return next(error) }
}
export const markNotificationRead = async (req, res, next) => {
  try {
    const item = await cms.markNotificationRead(req.params.id)
    if (!item) return sendError(res, 'Not found', [], 404)
    return sendSuccess(res, 'Notification marked read', item)
  } catch (error) { return next(error) }
}

export const listBackups = async (req, res, next) => {
  try { return sendSuccess(res, 'Backups fetched', await cms.list('backups')) } catch (error) { return next(error) }
}
export const runBackup = async (req, res, next) => {
  try { return sendSuccess(res, 'Backup completed', await cms.runBackup()) } catch (error) { return next(error) }
}

export const listMaintenance = async (req, res, next) => {
  try { return sendSuccess(res, 'Maintenance fetched', await cms.list('maintenance')) } catch (error) { return next(error) }
}
export const toggleMaintenance = async (req, res, next) => {
  try {
    const item = await cms.toggleMaintenance(req.params.id)
    if (!item) return sendError(res, 'Not found', [], 404)
    return sendSuccess(res, 'Maintenance toggled', item)
  } catch (error) { return next(error) }
}
export const runMaintenance = async (req, res, next) => {
  try {
    const item = await cms.runMaintenance(req.params.id)
    if (!item) return sendError(res, 'Not found', [], 404)
    return sendSuccess(res, 'Maintenance run', item)
  } catch (error) { return next(error) }
}

export const bootstrap = async (req, res, next) => {
  try {
    const data = await cms.getAll()
    const [menus, settings] = await Promise.all([
      listMenus().catch(() => data.menus || []),
      getSiteSettings().catch(() => data.settings),
    ])
    return sendSuccess(res, 'CMS bootstrap fetched', { ...data, menus, settings })
  } catch (error) {
    return next(error)
  }
}
