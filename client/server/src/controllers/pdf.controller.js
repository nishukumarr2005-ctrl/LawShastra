import { sendSuccess, sendError } from '../utils/response.js'
import { uploadPdf, getPdfFile, deletePdf, extractPdfPreview } from '../services/pdf.service.js'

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