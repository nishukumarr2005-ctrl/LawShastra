import { createCanvas } from '@napi-rs/canvas'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import Tesseract from 'tesseract.js'
import { escapeHtml } from './pdf.utils.js'

const renderPageToCanvas = async (page, scale) => {
  const viewport = page.getViewport({ scale })
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  const ctx = canvas.getContext('2d')
  await page.render({ canvasContext: ctx, viewport, canvas }).promise
  return { canvas, viewport }
}

export const ocrPage = async (page, pageNumber, options = {}) => {
  const dpi = options.dpi || 300
  const scale = dpi / 72
  const { canvas, viewport } = await renderPageToCanvas(page, scale)
  const pngBuffer = canvas.toBuffer('image/png')
  const lang = options.ocrLanguage || 'eng+hin'

  const result = await Tesseract.recognize(pngBuffer, lang, {
    logger: () => {},
  })

  const words = (result?.data?.words || []).map((w) => ({
    text: w.text,
    bbox: w.bbox,
    confidence: w.confidence,
  }))

  const width = Math.round(viewport.width)
  const height = Math.round(viewport.height)
  const bgDataUrl = `data:image/png;base64,${pngBuffer.toString('base64')}`

  const spans = words
    .filter((w) => w.text && w.text.trim())
    .map((w) => {
      const { x0, y0, x1, y1 } = w.bbox
      const fontSize = Math.max(8, Math.round((y1 - y0) * 0.8))
      const left = Math.round(x0)
      const top = Math.round(y0)
      return `<span contenteditable="true" style="position:absolute;left:${left}px;top:${top}px;font-size:${fontSize}px;opacity:0.95" data-confidence="${w.confidence}">${escapeHtml(w.text)}</span>`
    })

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
.page{position:relative;width:${width}px;height:${height}px;margin:0 auto;background:#fff;overflow:hidden}
.page img.bg{position:absolute;top:0;left:0;width:${width}px;height:${height}px}
</style></head><body>
<div class="page" data-page="${pageNumber}" style="width:${width}px;height:${height}px;position:relative">
<img class="bg" src="${bgDataUrl}" alt="page ${pageNumber}" />
${spans.join('\n')}
</div>
</body></html>`

  return { pageNumber, type: 'scanned', width, height, html, words, confidence: result?.data?.confidence }
}