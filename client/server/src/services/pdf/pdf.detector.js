import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

const DIGITAL_TEXT_THRESHOLD = 40

export const analyzePage = async (pdf, pageNumber) => {
  const page = await pdf.getPage(pageNumber)
  const textContent = await page.getTextContent()
  const text = (textContent.items || []).map((i) => ('str' in i ? i.str : '')).join(' ').trim()
  const hasImages = (page.getOperatorList ? (await page.getOperatorList()).fnArray || [] : []).some((fn) => fn === 85 || fn === 86) // paintImageXObject-ish
  const isDigital = text.length >= DIGITAL_TEXT_THRESHOLD
  const isScanned = !isDigital && hasImages
  const isMixed = isDigital && hasImages
  const type = isScanned ? 'scanned' : 'digital'
  return { pageNumber, type, isMixed, textLength: text.length, hasImages, textContent, page }
}

export const detectPageType = async (pdfPath) => {
  const data = await (await import('fs/promises')).readFile(pdfPath)
  const pdf = await getDocument({ data: new Uint8Array(data) }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const info = await analyzePage(pdf, i)
    pages.push({ pageNumber: i, type: info.type, isMixed: info.isMixed })
  }
  return { pageCount: pdf.numPages, pages }
}