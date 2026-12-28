import { Router } from 'express'
import multer from 'multer'
import { authenticate, requirePermission } from '../middlewares/auth.js'
import { PERMISSIONS } from '../config/rbac.js'
import { uploadPdfMiddleware } from '../middlewares/upload.middleware.js'
import {
  convertPdfController,
  uploadPdfController,
  getPdfPreviewController,
  downloadPdfController,
  deletePdfController,
} from '../controllers/pdf.controller.js'

const router = Router()

const legacyUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true)
    } else {
      cb(new Error('Only PDF files are allowed'), false)
    }
  },
})

router.use(authenticate)

// Pixel-accurate PDF-to-HTML conversion endpoint
router.post(
  '/convert',
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  uploadPdfMiddleware,
  convertPdfController,
)

// Legacy upload & preview endpoints
router.post('/upload', legacyUpload.single('pdf'), uploadPdfController)
router.get('/preview/:fileName', getPdfPreviewController)
router.get('/download/:fileName', downloadPdfController)
router.delete('/:fileName', deletePdfController)

export default router
