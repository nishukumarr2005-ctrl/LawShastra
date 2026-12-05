import { Router } from 'express'
import multer from 'multer'
import { authenticate } from '../middlewares/auth.js'
import { uploadPdfController, getPdfPreviewController, downloadPdfController, deletePdfController } from '../controllers/pdf.controller.js'

const router = Router()

// Configure multer for PDF upload
const storage = multer.memoryStorage()
const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true)
    } else {
      cb(new Error('Only PDF files are allowed'), false)
    }
  },
})

// All PDF routes require authentication
router.use(authenticate)

// Upload PDF and extract text/chapters
router.post('/upload', upload.single('pdf'), uploadPdfController)

// Get PDF preview info (page count, dimensions)
router.get('/preview/:fileName', getPdfPreviewController)

// Download PDF file
router.get('/download/:fileName', downloadPdfController)

// Delete PDF file
router.delete('/:fileName', deletePdfController)

export default router