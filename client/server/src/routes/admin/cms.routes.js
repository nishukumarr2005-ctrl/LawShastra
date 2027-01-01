import { Router } from 'express'
import { authenticate, requirePermission } from '../../middlewares/auth.js'
import { PERMISSIONS } from '../../config/rbac.js'
import * as c from '../../controllers/admin/cms.controller.js'
import * as menuController from '../../controllers/admin/menu.controller.js'

const router = Router()
router.use(authenticate)

const crud = (base, h, perms) => {
  router.get(`/${base}`, requirePermission(perms.read), h.list)
  router.get(`/${base}/:id`, requirePermission(perms.read), h.get)
  router.post(`/${base}`, requirePermission(perms.create), h.create)
  router.put(`/${base}/:id`, requirePermission(perms.update), h.update)
  router.delete(`/${base}/:id`, requirePermission(perms.delete), h.remove)
}

const contentPerms = { read: PERMISSIONS.ARTICLES_READ, create: PERMISSIONS.ARTICLES_CREATE, update: PERMISSIONS.ARTICLES_UPDATE, delete: PERMISSIONS.ARTICLES_DELETE }
const settingsRead = { read: PERMISSIONS.SETTINGS_UPDATE, create: PERMISSIONS.SETTINGS_UPDATE, update: PERMISSIONS.SETTINGS_UPDATE, delete: PERMISSIONS.SETTINGS_UPDATE }

router.get('/bootstrap', c.bootstrap)

crud('subcategories', c.subcategories, { read: PERMISSIONS.CATEGORIES_READ, create: PERMISSIONS.CATEGORIES_CREATE, update: PERMISSIONS.CATEGORIES_UPDATE, delete: PERMISSIONS.CATEGORIES_DELETE })
crud('articles', c.articles, contentPerms)
crud('pages', c.pages, contentPerms)
crud('media', c.media, { read: PERMISSIONS.MEDIA_UPLOAD, create: PERMISSIONS.MEDIA_UPLOAD, update: PERMISSIONS.MEDIA_UPLOAD, delete: PERMISSIONS.MEDIA_DELETE })
crud('tags', c.tags, contentPerms)
crud('homepage-blocks', c.homepageBlocks, { read: PERMISSIONS.HOMEPAGE_MANAGE, create: PERMISSIONS.HOMEPAGE_MANAGE, update: PERMISSIONS.HOMEPAGE_MANAGE, delete: PERMISSIONS.HOMEPAGE_MANAGE })
crud('banners', c.banners, { read: PERMISSIONS.HOMEPAGE_MANAGE, create: PERMISSIONS.HOMEPAGE_MANAGE, update: PERMISSIONS.HOMEPAGE_MANAGE, delete: PERMISSIONS.HOMEPAGE_MANAGE })
crud('menus', menuController, { read: PERMISSIONS.MENU_MANAGE, create: PERMISSIONS.MENU_MANAGE, update: PERMISSIONS.MENU_MANAGE, delete: PERMISSIONS.MENU_MANAGE })
crud('visibility', c.visibilityRules, { read: PERMISSIONS.SETTINGS_UPDATE, create: PERMISSIONS.SETTINGS_UPDATE, update: PERMISSIONS.SETTINGS_UPDATE, delete: PERMISSIONS.SETTINGS_UPDATE })
crud('seo', c.seoEntries, { read: PERMISSIONS.SEO_MANAGE, create: PERMISSIONS.SEO_MANAGE, update: PERMISSIONS.SEO_MANAGE, delete: PERMISSIONS.SEO_MANAGE })
crud('feature-flags', c.featureFlags, { read: PERMISSIONS.FEATURE_FLAGS_MANAGE, create: PERMISSIONS.FEATURE_FLAGS_MANAGE, update: PERMISSIONS.FEATURE_FLAGS_MANAGE, delete: PERMISSIONS.FEATURE_FLAGS_MANAGE })
crud('roles', c.roles, { read: PERMISSIONS.ROLES_MANAGE, create: PERMISSIONS.ROLES_MANAGE, update: PERMISSIONS.ROLES_MANAGE, delete: PERMISSIONS.ROLES_MANAGE })

router.post('/feature-flags/:id/toggle', requirePermission(PERMISSIONS.FEATURE_FLAGS_MANAGE), c.toggleFeatureFlag)

router.get('/settings', requirePermission(PERMISSIONS.SETTINGS_UPDATE), c.getSettings)
router.put('/settings', requirePermission(PERMISSIONS.SETTINGS_UPDATE), c.updateSettings)

router.get('/activity-logs', requirePermission(PERMISSIONS.SYSTEM_LOGS), c.listActivityLogs)
router.post('/activity-logs', requirePermission(PERMISSIONS.SYSTEM_LOGS), c.createActivityLog)

router.get('/notifications', requirePermission(PERMISSIONS.NOTIFICATIONS_VIEW), c.listNotifications)
router.post('/notifications', requirePermission(PERMISSIONS.NOTIFICATIONS_VIEW), c.createNotification)
router.post('/notifications/:id/read', requirePermission(PERMISSIONS.NOTIFICATIONS_VIEW), c.markNotificationRead)

router.get('/backups', requirePermission(PERMISSIONS.BACKUP_MANAGE), c.listBackups)
router.post('/backups/run', requirePermission(PERMISSIONS.BACKUP_MANAGE), c.runBackup)

router.get('/maintenance', requirePermission(PERMISSIONS.MAINTENANCE_MODE), c.listMaintenance)
router.post('/maintenance/:id/toggle', requirePermission(PERMISSIONS.MAINTENANCE_MODE), c.toggleMaintenance)
router.post('/maintenance/:id/run', requirePermission(PERMISSIONS.MAINTENANCE_MODE), c.runMaintenance)

export default router
