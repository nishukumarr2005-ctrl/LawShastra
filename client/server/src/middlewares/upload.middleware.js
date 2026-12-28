import multer from 'multer'
import { sendError } from '../utils/response.js'
import { MAX_PDF_CONVERT_BYTES, isPdfMagicBuffer } from '../utils/file.utils.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_CONVERT_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase()
    const extOk = /\.pdf$/i.test(file.originalname || '')
    if (mime === 'application/pdf' || mime === 'application/x-pdf' || (mime === 'application/octet-stream' && extOk) || extOk) {
      return cb(null, true)
    }
    const err = new Error('Only PDF files are allowed')
    err.statusCode = 400
    return cb(err, false)
  },
})

const runSingleUpload = upload.single('pdf')

/**
 * Accepts `multipart/form-data` with field `pdf`, enforces size limits,
 * and validates the `%PDF-` binary signature before reaching the controller.
 */
export const uploadPdfMiddleware = (req, res, next) => {
  runSingleUpload(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        const limitMb = Math.round(MAX_PDF_CONVERT_BYTES / (1024 * 1024))
        return sendError(res, `PDF file exceeds the ${limitMb} MB limit`, [], 413)
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return sendError(res, 'Expected multipart file field named "pdf"', [], 400)
      }
      return sendError(res, err.message || 'Invalid file upload', [], err.statusCode || 400)
    }

    if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
      return sendError(res, 'No PDF file uploaded in field "pdf"', [], 400)
    }

    if (!isPdfMagicBuffer(req.file.buffer)) {
      return sendError(res, 'Uploaded file does not have a valid %PDF- signature', [], 400)
    }

    return next()
  })
}
