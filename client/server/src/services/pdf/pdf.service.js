import { convertPdfToHtml as run } from './pdf.converter.js'

export const convertPdfToHtml = async (pdfPath, options = {}) => {
  try {
    return await run(pdfPath, options)
  } catch (error) {
    return {
      success: false,
      pageCount: 0,
      outputPath: null,
      pages: [],
      error: error?.message || 'PDF conversion failed',
    }
  }
}

export default convertPdfToHtml