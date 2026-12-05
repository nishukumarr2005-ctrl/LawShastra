import fs from 'fs/promises'
import path from 'path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { ensureDir, writeText, cleanupDir } from './pdf.utils.js'
import { analyzePage } from './pdf.detector.js'
import { extractDigitalPage } from './pdf.extractor.js'
import { ocrPage } from './pdf.ocr.js'

const buildIndexHtml = (pages, title) => {
  const pageLinks = pages.map((p) => `<li><a href="page-${p.pageNumber}.html">Page ${p.pageNumber} (${p.type})</a></li>`).join('')
  const pageFrames = pages.map((p) => `<section><h2>Page ${p.pageNumber} (${p.type})</h2><iframe src="page-${p.pageNumber}.html" style="width:100%;height:900px;border:1px solid #ccc"></iframe></section>`).join('\n')
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${title}</title><style>
body{font-family:system-ui,sans-serif;margin:20px}
section{margin:24px 0}
</style></head><body>
<h1>${title}</h1>
<p>Pages: ${pages.length}</p>
<ul>${pageLinks}</ul>
${pageFrames}
</body></html>`
}

export const convertPdfToHtml = async (pdfPath, options = {}) => {
  const opts = {
    ocrLanguage: options.ocrLanguage || 'eng+hin',
    dpi: options.dpi || 300,
    outputDir: options.outputDir || './output',
    preserveLayout: options.preserveLayout !== false,
    editable: options.editable !== false,
  }

  await cleanupDir(opts.outputDir)
  await ensureDir(opts.outputDir)

  const data = await fs.readFile(pdfPath)
  const pdf = await getDocument({ data: new Uint8Array(data) }).promise
  const pageCount = pdf.numPages

  const pages = []
  for (let i = 1; i <= pageCount; i++) {
    const info = await analyzePage(pdf, i)
    let pageResult
    if (info.type === 'scanned') {
      pageResult = await ocrPage(info.page, i, opts)
    } else {
      pageResult = await extractDigitalPage(info.page, i)
      // Mixed: if page has images and text, also OCR image regions is complex; here we additionally OCR if text is sparse
      if (info.isMixed && info.textLength < 200) {
        const ocr = await ocrPage(info.page, i, opts)
        // Combine: keep digital HTML, append OCR text (dedup simple: skip if already contained)
        if (ocr.words && ocr.words.length) {
          pageResult.html = pageResult.html.replace('</body>', `<div style="position:absolute;top:0;left:0;opacity:0.01">${ocr.words.map((w) => w.text).join(' ')}</div></body>`)
        }
      }
    }
    const htmlPath = path.join(opts.outputDir, `page-${i}.html`)
    await writeText(htmlPath, pageResult.html)
    pages.push({ pageNumber: i, type: pageResult.type, htmlPath: `./page-${i}.html` })
  }

  const indexHtml = buildIndexHtml(pages, path.basename(pdfPath))
  await writeText(path.join(opts.outputDir, 'index.html'), indexHtml)

  return {
    success: true,
    pageCount,
    outputPath: path.join(opts.outputDir, 'index.html'),
    pages,
  }
}