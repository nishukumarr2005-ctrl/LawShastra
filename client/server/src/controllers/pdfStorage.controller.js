import { Buffer } from 'node:buffer'
import { sendError, sendSuccess } from '../utils/response.js'
import {
  MAX_PDF_BYTES,
  deletePdfByKey,
  isPdfPageKey,
  isStoredPdfKey,
  keyBelongsToTenant,
  readPdf,
  readPdfPage,
  savePdf,
  savePdfPage,
} from '../services/pdfStorage.service.js'

const errorStatus = (code) => {
  if (code === 'PDF_TOO_LARGE' || code === 'PAGE_TOO_LARGE') return 413
  if (code === 'PDF_STORAGE_UNAVAILABLE') return 503
  return 400
}

const assertTenantKey = (req, res, key) => {
  if (!keyBelongsToTenant(key, req.tenant?.id)) {
    sendError(res, 'File not found', [], 404)
    return false
  }
  return true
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
      { ...stored, url: `/admin/pdfs/${stored.key}` },
      201,
    )
  } catch (error) {
    return sendError(res, error.message || 'PDF upload failed', [], errorStatus(error.code))
  }
}

export const uploadPdfPageController = async (req, res, next) => {
  try {
    const buffer = Buffer.isBuffer(req.body) ? req.body : null
    if (!buffer || buffer.length === 0) {
      return sendError(res, 'No page image was uploaded', [], 400)
    }

    const stored = await savePdfPage({
      buffer,
      pageNumber: req.query.pageNumber,
      width: req.query.width,
      height: req.query.height,
      size: buffer.length,
    })

    return sendSuccess(
      res,
      'PDF page uploaded successfully',
      { ...stored, url: `/public/act-pages/${stored.key}` },
      201,
    )
  } catch (error) {
    return sendError(res, error.message || 'PDF page upload failed', [], errorStatus(error.code))
  }
}

export const deletePdfController = async (req, res, next) => {
  try {
    const { key } = req.params
    if (!isStoredPdfKey(key)) {
      return sendError(res, 'Invalid PDF reference', [], 400)
    }
    if (!keyBelongsToTenant(key, req.tenant?.id)) {
      return sendError(res, 'PDF not found', [], 404)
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

export const getPdfController = async (req, res, next) => {
  try {
    const { key } = req.params
    if (!keyBelongsToTenant(key, req.tenant?.id)) {
      return sendError(res, 'PDF not found', [], 404)
    }
    const stored = await readPdf(key)
    if (!stored) {
      return sendError(res, 'PDF not found', [], 404)
    }

    const buffer = Buffer.from(stored.buffer)
    const fileName = String(stored.metadata?.fileName || 'document.pdf').replace(/["\\\r\n]/g, '-')

    // Staff-only document access. Stored acts are an editorial source; the
    // public site renders their text instead of linking to the file.
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, no-store')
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

/**
 * Publicly serves one rendered page image. Only `page-*.webp` keys pass the
 * validator, so no original PDF file can ever be retrieved through this route.
 */
export const getPublicPdfPageController = async (req, res, next) => {
  try {
    const { key } = req.params
    // The key is tenant-namespaced and capability-based (UUID). Public page
    // images are intentionally readable without tenant headers.
    if (!isPdfPageKey(key)) {
      return sendError(res, 'Page not found', [], 404)
    }

    const stored = await readPdfPage(key)
    if (!stored) {
      return sendError(res, 'Page not found', [], 404)
    }

    const buffer = Buffer.from(stored.buffer)
    res.setHeader('Content-Type', stored.contentType)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.setHeader('Content-Length', String(buffer.length))
    return res.status(200).end(buffer)
  } catch (error) {
    return next(error)
  }
}
