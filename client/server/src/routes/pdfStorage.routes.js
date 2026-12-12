import { Router } from 'express'
import { authenticate, requirePermission } from '../middlewares/auth.js'
import { PERMISSIONS } from '../config/rbac.js'
import { rawBody } from '../middlewares/rawBody.js'
import {
  deletePdfController,
  getPublicPdfController,
  uploadPdfController,
} from '../controllers/pdfStorage.controller.js'

export const adminPdfRoutes = Router()

adminPdfRoutes.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  rawBody({ limit: 25 * 1024 * 1024 }),
  uploadPdfController,
)

adminPdfRoutes.delete(
  '/:key',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_DELETE),
  deletePdfController,
)

export const publicPdfRoutes = Router()

publicPdfRoutes.get('/:key', getPublicPdfController)
