import { Buffer } from 'node:buffer'
import { sendError, sendSuccess } from '../utils/response.js'
import {
  MAX_PDF_BYTES,
  deletePdfByKey,
  isPdfKey,
  readPdf,
  savePdf,
} from '../services/pdfStorage.service.js'

const errorStatus = (code) => {
  if (code === 'PDF_TOO_LARGE') return 413
  if (code === 'PDF_STORAGE_UNAVAILABLE') return 503
  return 400
}

export const uploadPdfController = async (req, res, next) => {
  try {
    const buffer = Buffer.isBuffer(req.body) ? req.body : null
    if (!buffer || buffer.length === 0) {
      return sendError(res, 'No PDF file was uploaded', [], 400)
    }
    if (buffer.length > MAX_PDF_BYTES) {
      return sendError(res, 'PDF is larger than the 25 MB limit', [], 413)
    }

    const stored = await savePdf({
      buffer,
      fileName: req.query.fileName || req.headers['x-file-name'],
      label: req.query.label,
      pageCount: req.query.pageCount,
      size: buffer.length,
    })

    return sendSuccess(
      res,
      'PDF uploaded successfully',
      { ...stored, url: `/public/pdfs/${stored.key}` },
      201,
    )
  } catch (error) {
    return sendError(res, error.message || 'PDF upload failed', [], errorStatus(error.code))
  }
}

export const deletePdfController = async (req, res, next) => {
  try {
    const { key } = req.params
    if (!isPdfKey(key)) {
      return sendError(res, 'Invalid PDF reference', [], 400)
    }

    const removed = await deletePdfByKey(key)
    if (!removed) {
      return sendError(res, 'PDF not found', [], 404)
    }

    return sendSuccess(res, 'PDF deleted successfully', { key })
  } catch (error) {
    return next(error)
  }
}

const parseRange = (header, size) => {
  const value = String(header || '')
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value.trim())
  if (!match) return null

  const [, startRaw, endRaw] = match
  if (!startRaw && !endRaw) return null

  let start = startRaw ? Number(startRaw) : null
  let end = endRaw ? Number(endRaw) : null

  if (start === null) {
    const suffix = Math.min(Number(end) || 0, size)
    if (!suffix) return null
    start = size - suffix
    end = size - 1
  } else {
    end = end === null ? size - 1 : Math.min(end, size - 1)
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start < 0 || start >= size) {
    return null
  }

  return { start, end }
}

export const getPublicPdfController = async (req, res, next) => {
  try {
    const { key } = req.params
    const stored = await readPdf(key)
    if (!stored) {
      return sendError(res, 'PDF not found', [], 404)
    }

    const buffer = Buffer.from(stored.buffer)
    const fileName = String(stored.metadata?.fileName || 'document.pdf').replace(/["\\\r\n]/g, '-')

    // Helmet adds SAMEORIGIN framing rules; the public viewer is embedded from
    // the marketing site, so explicitly allow cross-origin framing/embedding.
    res.removeHeader('X-Frame-Options')
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.setHeader('Accept-Ranges', 'bytes')

    const range = parseRange(req.headers.range, buffer.length)
    if (range) {
      const { start, end } = range
      const slice = buffer.subarray(start, end + 1)
      res.status(206)
      res.setHeader('Content-Range', `bytes ${start}-${end}/${buffer.length}`)
      res.setHeader('Content-Length', String(slice.length))
      return res.end(slice)
    }

    res.status(200)
    res.setHeader('Content-Length', String(buffer.length))
    return res.end(buffer)
  } catch (error) {
    return next(error)
  }
}
