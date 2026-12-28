import logger from '../config/logger.js'
import { sendSuccess, sendError } from '../utils/response.js'
import { uploadPdf, getPdfFile, deletePdf, extractPdfPreview } from '../services/pdf.service.js'

export const convertPdfController = async (req, res, next) => {
  const startedAt = Date.now()
  try {
    if (!req.file || !req.file.buffer) {
      return sendError(res, 'No PDF file uploaded in field "pdf"', [], 400)
    }

    const { convertPdfBufferToHtml } = await import('../services/pdf/pdf.converter.js')
    const ocrLanguage = typeof req.query.lang === 'string' && /^[a-z+_-]{2,20}$/i.test(req.query.lang)
      ? req.query.lang
      : process.env.PDF_OCR_LANGUAGE || 'eng'
    const skipOcr = req.query.skipOcr === '1' || req.query.skipOcr === 'true'

    const result = await convertPdfBufferToHtml(req.file.buffer, req.file.originalname, {
      ocrLanguage,
      skipOcr,
    })

    logger.info({
      event: 'pdf_converted',
      fileName: req.file.originalname,
      sizeBytes: req.file.size,
      engine: result.engine,
      pageCount: result.pageCount,
      durationMs: Date.now() - startedAt,
    })

    const format = String(req.query.format || '').toLowerCase()
    if (format === 'json') {
      return sendSuccess(
        res,
        'PDF converted to HTML successfully',
        {
          engine: result.engine,
          pageCount: result.pageCount,
          pages: result.pages,
          fileName: result.fileName,
          html: result.html,
          bodyHtml: result.bodyHtml || '',
          warnings: result.warnings || [],
        },
        200,
      )
    }

    const safeDownloadName = String(result.fileName || 'converted.html').replace(/["\\\r\n]/g, '-')
    res.status(200)
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`)
    res.setHeader('X-PDF-Converter-Engine', result.engine || 'pdfjs-hybrid')
    res.setHeader('X-PDF-Page-Count', String(result.pageCount || 0))
    return res.send(result.html)
  } catch (error) {
    logger.error({
      event: 'pdf_conversion_failed',
      fileName: req.file?.originalname,
      error: error?.message,
    })
    if (/timed out/i.test(error?.message || '')) {
      return sendError(res, error.message, [], 504)
    }
    return next(error)
  }
}

export const uploadPdfController = async (req, res, next) => {
  try {
    if (!req.file) {
      return sendError(res, 'No PDF file uploaded', [], 400)
    }

    const result = await uploadPdf(req.file)
    return sendSuccess(res, 'PDF uploaded and text extracted successfully', result, 201)
  } catch (error) {
    return next(error)
  }
}

export const getPdfPreviewController = async (req, res, next) => {
  try {
    const { fileName } = req.params
    if (!fileName) {
      return sendError(res, 'File name required', [], 400)
    }

    const preview = await extractPdfPreview(fileName)
    if (!preview) {
      return sendError(res, 'PDF not found', [], 404)
    }

    return sendSuccess(res, 'PDF preview generated', preview)
  } catch (error) {
    return next(error)
  }
}

export const downloadPdfController = async (req, res, next) => {
  try {
    const { fileName } = req.params
    if (!fileName) {
      return sendError(res, 'File name required', [], 400)
    }

    const filePath = await getPdfFile(fileName)
    if (!filePath) {
      return sendError(res, 'PDF not found', [], 404)
    }

    res.download(filePath, fileName)
  } catch (error) {
    return next(error)
  }
}

export const deletePdfController = async (req, res, next) => {
  try {
    const { fileName } = req.params
    if (!fileName) {
      return sendError(res, 'File name required', [], 400)
    }

    const deleted = await deletePdf(fileName)
    if (!deleted) {
      return sendError(res, 'PDF not found', [], 404)
    }

    return sendSuccess(res, 'PDF deleted successfully', { fileName })
  } catch (error) {
    return next(error)
  }
}
