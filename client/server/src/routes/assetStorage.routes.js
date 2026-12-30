import { Router } from 'express'
import { authenticate, requirePermission } from '../middlewares/auth.js'
import { PERMISSIONS } from '../config/rbac.js'
import { rawBody } from '../middlewares/rawBody.js'
import {
  getBrandAssetController,
  uploadBrandAssetController,
} from '../controllers/assetStorage.controller.js'

export const adminAssetRoutes = Router()

adminAssetRoutes.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  rawBody({
    limit: 5 * 1024 * 1024,
    types: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
  }),
  uploadBrandAssetController,
)

export const publicAssetRoutes = Router()

// Public read-only access to uploaded brand images (logo / favicon).
publicAssetRoutes.get('/:key', getBrandAssetController)
