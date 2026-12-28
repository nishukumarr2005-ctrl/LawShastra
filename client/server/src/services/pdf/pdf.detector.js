import fs from 'node:fs/promises'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const DIGITAL_TEXT_THRESHOLD = 25

const IMAGE_OPS = new Set([
  OPS.paintImageMaskXObject,
  OPS.paintImageMaskXObjectGroup,
  OPS.paintImageXObject,
  OPS.paintInlineImageXObject,
  OPS.paintInlineImageXObjectGroup,
  OPS.paintImageXObjectRepeat,
  OPS.paintImageMaskXObjectRepeat,
  OPS.paintSolidColorImageMask,
])

export const analyzePage = async (pdf, pageNumber) => {
  const page = await pdf.getPage(pageNumber)
  const [textContent, operatorList] = await Promise.all([
    page.getTextContent({ includeStyles: true }),
    page.getOperatorList(),
  ])

  const text = (textContent.items || [])
    .map((i) => ('str' in i ? i.str : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

  const fnArray = operatorList?.fnArray || []
  const hasImages = fnArray.some((fn) => IMAGE_OPS.has(fn))
  const hasShading = fnArray.some((fn) => fn === OPS.shadingFill)
  const isDigital = text.length >= DIGITAL_TEXT_THRESHOLD
  const isScanned = !isDigital && hasImages
  const isMixed = isDigital && (hasImages || hasShading)
  const type = isScanned ? 'scanned' : isMixed ? 'mixed' : 'digital'

  const viewport = page.getViewport({ scale: 1 })
  return {
    pageNumber,
    type,
    isMixed,
    isScanned,
    textLength: text.length,
    hasImages,
    hasShading,
    widthPt: viewport.width,
    heightPt: viewport.height,
    textContent,
    operatorList,
    page,
  }
}

export const detectPageType = async (pdfPath) => {
  const data = await fs.readFile(pdfPath)
  const pdf = await getDocument({ data: new Uint8Array(data), verbosity: 0 }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const info = await analyzePage(pdf, i)
    pages.push({
      pageNumber: i,
      type: info.type,
      isMixed: info.isMixed,
      textLength: info.textLength,
      widthPt: info.widthPt,
      heightPt: info.heightPt,
    })
  }
  return { pageCount: pdf.numPages, pages }
}
