import { convertPdfToHtml as runFile, convertPdfBufferToHtml as runBuffer } from './pdf.converter.js'

export const convertPdfToHtml = async (pdfPath, options = {}) => {
  try {
    return await runFile(pdfPath, options)
  } catch (error) {
    return {
      success: false,
      pageCount: 0,
      outputPath: null,
      pages: [],
      html: '',
      error: error?.message || 'PDF conversion failed',
    }
  }
}

export const convertPdfBufferToHtml = async (buffer, originalFileName, options = {}) => {
  return runBuffer(buffer, originalFileName, options)
}

export default convertPdfToHtml
