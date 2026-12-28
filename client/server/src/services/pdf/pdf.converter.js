import fs from 'node:fs/promises'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { ensureDir, writeText, escapeHtml } from './pdf.utils.js'
import { analyzePage } from './pdf.detector.js'
import { extractDigitalPage } from './pdf.extractor.js'
import { ocrPage } from './pdf.ocr.js'
import { createUniqueWorkDir, safeCleanupDir, sanitizeFileStem } from '../../utils/file.utils.js'

const execFileAsync = promisify(execFile)

const MAX_CONCURRENCY = Math.max(1, Number(process.env.PDF_MAX_CONCURRENCY || 2))
const DEFAULT_TIMEOUT_MS = Math.max(5000, Number(process.env.PDF_CONVERSION_TIMEOUT_MS || 60000))

let activeCount = 0
const waitQueue = []

const withConcurrencyLimit = async (fn) => {
  if (activeCount >= MAX_CONCURRENCY) {
    await new Promise((resolve) => waitQueue.push(resolve))
  }
  activeCount += 1
  try {
    return await fn()
  } finally {
    activeCount -= 1
    const next = waitQueue.shift()
    if (next) next()
  }
}

let cachedPdf2HtmlExBin
const detectPdf2HtmlEx = async () => {
  if (cachedPdf2HtmlExBin !== undefined) return cachedPdf2HtmlExBin
  const candidates = [process.env.PDF2HTMLEX_BIN, 'pdf2htmlEX'].filter(Boolean)
  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ['--version'], { timeout: 3000 })
      cachedPdf2HtmlExBin = bin
      return bin
    } catch {
      // Try next candidate
    }
  }
  cachedPdf2HtmlExBin = null
  return null
}

export const buildCombinedHtml = ({ title, pages, fontFaceRules = [] }) => {
  const uniqueFonts = Array.from(new Set(fontFaceRules))
  const bodyFragments = pages.map((p) => p.pageFragment).join('\n')
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
${uniqueFonts.join('\n')}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#eef0f4;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.pdf-document{display:flex;flex-direction:column;align-items:center;gap:20px;padding:20px 12px}
.pdf-page{position:relative;background:#ffffff;overflow:hidden;box-shadow:0 6px 24px rgba(15,23,42,0.12);flex:none}
.pdf-gfx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pdf-img{position:absolute;pointer-events:none;image-rendering:auto}
.pdf-text-layer{position:absolute;inset:0}
.pdf-t{position:absolute;white-space:pre;line-height:1;transform-origin:0 0;user-select:text}
@media print{
  html,body{background:#fff}
  .pdf-document{display:block;padding:0;gap:0}
  .pdf-page{margin:0 auto;box-shadow:none;page-break-after:always;break-after:page}
  .pdf-page:last-child{page-break-after:auto;break-after:auto}
}
</style>
</head>
<body>
<main class="pdf-document" data-page-count="${pages.length}">
${bodyFragments}
</main>
</body>
</html>`
}

const runPdf2HtmlEx = async (bin, pdfPath, workDir, timeoutMs) => {
  const outName = 'converted.html'
  const outPath = path.join(workDir, outName)
  await execFileAsync(
    bin,
    [
      '--zoom',
      '1.3333',
      '--embed-css',
      '1',
      '--embed-font',
      '1',
      '--embed-image',
      '1',
      '--embed-javascript',
      '0',
      '--process-outline',
      '0',
      '--dest-dir',
      workDir,
      pdfPath,
      outName,
    ],
    {
      timeout: timeoutMs,
      maxBuffer: 32 * 1024 * 1024,
      windowsHide: true,
    },
  )
  const html = await fs.readFile(outPath, 'utf8')
  if (!html || !html.trim()) {
    throw new Error('pdf2htmlEX produced empty HTML output')
  }
  return html
}

const runHybridNodeEngine = async (pdfPath, opts) => {
  const data = await fs.readFile(pdfPath)
  const loadingTask = getDocument({
    data: new Uint8Array(data),
    verbosity: 0,
    useSystemFonts: true,
  })
  const pdf = await loadingTask.promise

  const pageCount = pdf.numPages
  const pages = []
  const fontFaceRules = []
  const warnings = []

  try {
    for (let i = 1; i <= pageCount; i++) {
      const info = await analyzePage(pdf, i)
      let pageResult
      if (info.isScanned) {
        pageResult = await ocrPage(info.page, i, opts)
      } else {
        pageResult = await extractDigitalPage(info.page, i, {
          textContent: info.textContent,
          operatorList: info.operatorList,
        })
      }

      if (pageResult.warning) {
        warnings.push(`Page ${i}: ${pageResult.warning}`)
      }
      if (Array.isArray(pageResult.fontFaceRules)) {
        fontFaceRules.push(...pageResult.fontFaceRules)
      }

      if (opts.outputDir) {
        const pageHtmlPath = path.join(opts.outputDir, `page-${i}.html`)
        await writeText(pageHtmlPath, pageResult.html)
      }

      pages.push({
        pageNumber: i,
        type: pageResult.type,
        width: pageResult.width,
        height: pageResult.height,
        pageFragment: pageResult.pageFragment,
        htmlPath: opts.outputDir ? `./page-${i}.html` : undefined,
      })
    }
  } finally {
    await pdf.cleanup?.().catch(() => {})
    await loadingTask.destroy?.().catch(() => {})
  }

  const title = opts.title || path.basename(pdfPath)
  const combinedHtml = buildCombinedHtml({ title, pages, fontFaceRules })

  if (opts.outputDir) {
    await writeText(path.join(opts.outputDir, 'index.html'), combinedHtml)
  }

  return {
    engine: 'pdfjs-hybrid',
    pageCount,
    pages: pages.map(({ pageFragment, ...meta }) => meta),
    bodyHtml: pages.map((p) => p.pageFragment).join('\n'),
    html: combinedHtml,
    warnings,
  }
}

/**
 * Convert a PDF file on disk to self-contained pixel-accurate HTML.
 */
export const convertPdfToHtml = async (pdfPath, options = {}) => {
  const timeoutMs = Number(options.timeoutMs || DEFAULT_TIMEOUT_MS)
  const opts = {
    ocrLanguage: options.ocrLanguage || 'eng',
    dpi: Number(options.dpi || 200),
    outputDir: options.outputDir || null,
    title: options.title || path.basename(pdfPath),
    skipOcr: options.skipOcr === true,
    preferNativeBinary: options.preferNativeBinary !== false,
  }

  if (opts.outputDir) {
    await ensureDir(opts.outputDir)
  }

  return withConcurrencyLimit(async () => {
    const warnings = []
    const nativeBin = opts.preferNativeBinary ? await detectPdf2HtmlEx() : null
    if (nativeBin) {
      const workDir = opts.outputDir || (await createUniqueWorkDir('pdf2htmlex-'))
      try {
        const html = await runPdf2HtmlEx(nativeBin, pdfPath, workDir, timeoutMs)
        const data = await fs.readFile(pdfPath)
        const loadingTask = getDocument({ data: new Uint8Array(data), verbosity: 0 })
        const pdf = await loadingTask.promise
        const numPages = pdf.numPages
        await pdf.cleanup?.().catch(() => {})
        await loadingTask.destroy?.().catch(() => {})
        return {
          success: true,
          engine: 'pdf2htmlEX',
          pageCount: numPages,
          outputPath: opts.outputDir ? path.join(opts.outputDir, 'converted.html') : null,
          pages: Array.from({ length: numPages }, (_, idx) => ({
            pageNumber: idx + 1,
            type: 'digital',
          })),
          html,
          warnings,
        }
      } catch (err) {
        warnings.push(`pdf2htmlEX fallback: ${err?.message || 'failed'}`)
      } finally {
        if (!opts.outputDir) {
          await safeCleanupDir(workDir)
        }
      }
    }

    const result = await Promise.race([
      runHybridNodeEngine(pdfPath, opts),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`PDF conversion timed out after ${timeoutMs}ms`)), timeoutMs),
      ),
    ])

    return {
      success: true,
      outputPath: opts.outputDir ? path.join(opts.outputDir, 'index.html') : null,
      ...result,
      warnings: [...warnings, ...(result.warnings || [])],
    }
  })
}

/**
 * Convert an uploaded PDF buffer inside a unique temporary directory and always clean up.
 */
export const convertPdfBufferToHtml = async (buffer, originalFileName = 'document.pdf', options = {}) => {
  const workDir = await createUniqueWorkDir('lexquora-convert-')
  const safeStem = sanitizeFileStem(originalFileName)
  const pdfPath = path.join(workDir, `${safeStem}.pdf`)

  try {
    await fs.writeFile(pdfPath, buffer)
    const result = await convertPdfToHtml(pdfPath, {
      ...options,
      title: options.title || safeStem,
    })

    if (!result.html || !result.html.trim()) {
      throw new Error('Generated HTML output was empty')
    }

    return {
      ...result,
      fileName: `${safeStem}.html`,
    }
  } finally {
    await safeCleanupDir(workDir)
  }
}
