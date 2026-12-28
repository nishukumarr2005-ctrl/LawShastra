import { escapeHtml } from './pdf.utils.js'
import { wrapStandalonePage } from './pdf.extractor.js'

const CSS_SCALE = 96 / 72

const renderPageToCanvas = async (page, scale) => {
  // Computed specifier: native canvas is optional and must not be bundled into
  // the Cloudflare Worker build.
  const canvasModule = ['@napi-rs', 'canvas'].join('/')
  const { createCanvas } = await import(canvasModule)
  const viewport = page.getViewport({ scale })
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport, canvas }).promise
  return { canvas, viewport }
}

export const ocrPage = async (page, pageNumber, options = {}) => {
  const dpi = Number(options.dpi || 200)
  const ocrScale = dpi / 72
  const cssViewport = page.getViewport({ scale: CSS_SCALE })
  const width = Number(cssViewport.width.toFixed(2))
  const height = Number(cssViewport.height.toFixed(2))

  let bgDataUrl = ''
  let pngBuffer = null
  try {
    const { canvas } = await renderPageToCanvas(page, ocrScale)
    pngBuffer = canvas.toBuffer('image/png')
    bgDataUrl = `data:image/png;base64,${pngBuffer.toString('base64')}`
  } catch (err) {
    return {
      pageNumber,
      type: 'scanned',
      width,
      height,
      fontFaceRules: [],
      pageFragment: `<section class="pdf-page" data-page-number="${pageNumber}" data-page-type="scanned" data-width="${width}" data-height="${height}" style="width:${width}px;height:${height}px;"><div class="pdf-text-layer"><span class="pdf-t" style="left:24px;top:24px;font-size:12px;color:#64748b">Scanned page ${pageNumber} (canvas renderer unavailable in this runtime)</span></div></section>`,
      html: wrapStandalonePage(
        `<section class="pdf-page" data-page-number="${pageNumber}" data-page-type="scanned" style="width:${width}px;height:${height}px;"></section>`,
        width,
        height,
        [],
        `Page ${pageNumber}`,
      ),
      words: [],
      confidence: null,
      warning: err?.message || 'Canvas renderer unavailable',
    }
  }

  let words = []
  let confidence = null
  let ocrWarning = null

  if (options.skipOcr !== true && pngBuffer) {
    try {
      const { default: Tesseract } = await import('tesseract.js')
      const lang = options.ocrLanguage || 'eng'
      const timeoutMs = Number(options.ocrTimeoutMs || 15000)
      const result = await Promise.race([
        Tesseract.recognize(pngBuffer, lang, { logger: () => {} }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('OCR timeout')), timeoutMs)),
      ])
      words = (result?.data?.words || []).map((w) => ({
        text: w.text,
        bbox: w.bbox,
        confidence: w.confidence,
      }))
      confidence = result?.data?.confidence ?? null
    } catch (err) {
      ocrWarning = err?.message || 'OCR unavailable; preserved scanned page image'
    }
  }

  const ratio = CSS_SCALE / ocrScale
  const spans = words
    .filter((w) => w.text && w.text.trim())
    .map((w) => {
      const { x0, y0, y1 } = w.bbox
      const fontSize = Math.max(6, (y1 - y0) * ratio * 0.85)
      const left = x0 * ratio
      const top = y0 * ratio
      return `<span class="pdf-t pdf-ocr" data-layer="ocr" data-confidence="${Math.round(w.confidence || 0)}" style="left:${left.toFixed(2)}px;top:${top.toFixed(2)}px;font-size:${fontSize.toFixed(2)}px;color:transparent">${escapeHtml(w.text)}</span>`
    })

  const pageFragment = `<section class="pdf-page" data-page-number="${pageNumber}" data-page-type="scanned" data-width="${width}" data-height="${height}" style="width:${width}px;height:${height}px;">
<img class="pdf-bg" src="${bgDataUrl}" alt="Scanned page ${pageNumber}" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none" />
<div class="pdf-text-layer">${spans.join('\n')}</div>
</section>`

  return {
    pageNumber,
    type: 'scanned',
    width,
    height,
    fontFaceRules: [],
    pageFragment,
    html: wrapStandalonePage(pageFragment, width, height, [], `Page ${pageNumber}`),
    words,
    confidence,
    warning: ocrWarning,
  }
}
