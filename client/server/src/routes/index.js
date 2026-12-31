import { Router } from 'express'
import authRoutes from './auth.routes.js'
import categoryRoutes from './category.routes.js'
import lawRoutes from './law.routes.js'
import courseRoutes from './course.routes.js'
import userRoutes from './user.routes.js'
import adminCategoryRoutes from './admin/categories.routes.js'
import adminCmsRoutes from './admin/cms.routes.js'
import adminTenantRoutes from './admin/tenant.routes.js'
import publicCategoryRoutes from './public/categories.routes.js'
import publicCatalogRoutes from './public/catalog.routes.js'
import { adminPdfRoutes, publicPageRoutes } from './pdfStorage.routes.js'
import { adminAssetRoutes, publicAssetRoutes } from './assetStorage.routes.js'
import pdfRoutes from './pdf.routes.js'
import { getDashboardController } from '../controllers/dashboard.controller.js'
import { currentTenantController } from '../controllers/tenant.controller.js'
import { authenticate } from '../middlewares/auth.js'

const router = Router()

// Auth
router.use('/auth', authRoutes)

// Admin Dashboard & Management
router.get('/admin/dashboard', authenticate, getDashboardController)
router.use('/admin/users', userRoutes)
router.use('/admin/categories', adminCategoryRoutes)
router.use('/admin/tenants', adminTenantRoutes)
// Mount PDF storage before the generic /admin CMS router so uploads keep
// their own binary body parser and permission checks.
router.use('/admin/pdfs', adminPdfRoutes)
router.use('/admin/assets', adminAssetRoutes)
router.use('/pdf', pdfRoutes)
router.use('/admin', adminCmsRoutes)

// Public API
router.get('/public/tenant', currentTenantController)
router.use('/public/categories', publicCategoryRoutes)
// Rendered PDF page images only; no route exposes the original PDF file.
router.use('/public/act-pages', publicPageRoutes)
// Uploaded brand images (logo / favicon), public read-only.
router.use('/public/assets', publicAssetRoutes)
router.use('/public', publicCatalogRoutes)

// Existing endpoints preserved for full backward compatibility
router.use('/categories', categoryRoutes)
router.use('/laws', lawRoutes)
router.use('/courses', courseRoutes)

export default router
