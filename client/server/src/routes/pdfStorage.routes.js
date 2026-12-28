import { Router } from 'express'
import { authenticate, requirePermission } from '../middlewares/auth.js'
import { PERMISSIONS } from '../config/rbac.js'
import { rawBody } from '../middlewares/rawBody.js'
import {
  deletePdfController,
  getPdfController,
  getPublicPdfPageController,
  uploadPdfController,
  uploadPdfPageController,
} from '../controllers/pdfStorage.controller.js'

export const adminPdfRoutes = Router()

adminPdfRoutes.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  rawBody({ limit: 25 * 1024 * 1024 }),
  uploadPdfController,
)

adminPdfRoutes.post(
  '/pages',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  rawBody({
    limit: 10 * 1024 * 1024,
    types: ['image/webp', 'image/png', 'image/jpeg'],
  }),
  uploadPdfPageController,
)

// Staff-only retrieval of the original source file. The public website never
// links to a stored PDF, so there is deliberately no unauthenticated PDF read.
adminPdfRoutes.get(
  '/:key',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  getPdfController,
)

adminPdfRoutes.delete(
  '/:key',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_DELETE),
  deletePdfController,
)

export const publicPageRoutes = Router()

// Public read-only access to rendered page images (never to .pdf keys).
publicPageRoutes.get('/:key', getPublicPdfPageController)
