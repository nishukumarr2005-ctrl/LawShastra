import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

type PdfjsModule = typeof import('pdfjs-dist')

let pdfjsPromise: Promise<PdfjsModule> | null = null

async function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
      return lib
    })
  }
  return pdfjsPromise
}

export type PdfChapter = {
  title: string
  content: string
}

export type PdfExtractionProgress = {
  page: number
  total: number
}

/** One PDF page rendered to an image for faithful on-site display. */
export type PdfRenderedPage = {
  pageNumber: number
  blob: Blob
  width: number
  height: number
  text: string
}

export type PdfExtractionResult = {
  title: string
  pageCount: number
  text: string
  chapters: PdfChapter[]
  pages: PdfRenderedPage[]
  stats: {
    characters: number
    headings: number
    paragraphs: number
    lists: number
  }
}

type PdfTextItem = {
  text: string
  x: number
  y: number
  width: number
  height: number
  bold: boolean
  italic: boolean
}

type PdfRun = {
  text: string
  bold: boolean
  italic: boolean
  fontSize: number
  superscript?: boolean
  subscript?: boolean
}

type PdfLine = {
  page: number
  pageWidth: number
  pageHeight: number
  /** Baseline in PDF space (bottom-up). Used only for ordering. */
  y: number
  /** Baseline measured from the top of the page, matching what a reader sees. */
  top: number
  x: number
  endX: number
  width: number
  fontSize: number
  bold: boolean
  italic: boolean
  text: string
  runs: PdfRun[]
  align: 'left' | 'center' | 'right'
  footnote: boolean
  indent: number
}

type PdfRule = {
  page: number
  x: number
  endX: number
  width: number
  /** Vertical centre measured from the top of the page. */
  y: number
  height: number
}

type PdfBlock =
  | {
      kind: 'heading'
      level: number
      text: string
      runs: PdfRun[]
      align: PdfLine['align']
      page: number
    }
  | {
      kind: 'line'
      line: PdfLine
    }
  | {
      kind: 'rule'
      page: number
    }

type PdfPageData = {
  page: number
  pageWidth: number
  pageHeight: number
  lines: PdfLine[]
  footnoteRule: PdfRule | null
}

type PdfStyles = Record<string, { fontFamily?: string }>
type PdfFontMap = Record<string, string>

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const normalizeText = (value: string) =>
  value
    .replace(/\u00a0/g, ' ')
    .replace(/\u00ad/g, '')
    .replace(/[ \t]+/g, ' ')

const median = (values: number[]) => {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

const isTextItem = (item: unknown): item is {
  str: string
  transform: number[]
  width: number
  height: number
  fontName: string
} => {
  if (!item || typeof item !== 'object') return false
  const candidate = item as { str?: unknown; transform?: unknown }
  return typeof candidate.str === 'string' && Array.isArray(candidate.transform)
}

const fontLooksBold = (value: string) => /bold|black|heavy|semibold|demi/i.test(value)
const fontLooksItalic = (value: string) => /italic|oblique/i.test(value)

async function resolveFontNames(page: any, textContent: { items: unknown[] }) {
  const map: PdfFontMap = {}
  try {
    await page.getOperatorList()
    const cache = page.commonObjs as
      | { get(name: string): { name?: string } }
      | undefined
    if (!cache) return map

    for (const raw of textContent.items) {
      if (!isTextItem(raw)) continue
      const fontName = raw.fontName
      if (!fontName || fontName in map) continue
      try {
        const font = cache.get(fontName)
        map[fontName] = typeof font?.name === 'string' ? font.name : ''
      } catch {
        map[fontName] = ''
      }
    }
  } catch {
    // Font metadata is optional; positional/style cues below still apply.
  }
  return map
}

function joinItems(items: PdfTextItem[], fontSize: number) {
  const runs: PdfRun[] = []
  let text = ''
  let previousEnd: number | null = null

  const sizes = items.map((item) => item.height).filter((size) => size > 0)
  const dominant = median(sizes) || fontSize
  const baseline = median(
    items.filter((item) => item.height >= dominant * 0.8).map((item) => item.y),
  )

  for (const item of items) {
    if (previousEnd !== null) {
      const gap = item.x - previousEnd
      const needsSpace =
        gap > Math.max(1, fontSize * 0.2) && !/\s$/.test(text) && !/^\s/.test(item.text)
      if (needsSpace) {
        text += ' '
        const previousRun = runs[runs.length - 1]
        if (previousRun) previousRun.text += ' '
      }
    }

    const smaller = item.height > 0 && item.height < dominant * 0.82
    const superscript = smaller && item.y - baseline > dominant * 0.12
    const subscript = smaller && baseline - item.y > dominant * 0.16

    const previousRun = runs[runs.length - 1]
    const sameStyle =
      previousRun &&
      previousRun.bold === item.bold &&
      previousRun.italic === item.italic &&
      Boolean(previousRun.superscript) === superscript &&
      Boolean(previousRun.subscript) === subscript

    if (sameStyle && previousRun) {
      previousRun.text += item.text
    } else {
      runs.push({
        text: item.text,
        bold: item.bold,
        italic: item.italic,
        fontSize: item.height || fontSize,
        ...(superscript ? { superscript: true } : {}),
        ...(subscript ? { subscript: true } : {}),
      })
    }

    text += item.text
    previousEnd = item.x + item.width
  }

  return { text: normalizeText(text).trim(), runs }
}

function buildLine(
  items: PdfTextItem[],
  page: number,
  pageWidth: number,
  pageHeight: number,
): PdfLine | null {
  items.sort((a, b) => a.x - b.x)

  const fontSize = median(items.map((item) => item.height)) || 10
  const { text, runs } = joinItems(items, fontSize)
  if (!text) return null

  const x = Math.min(...items.map((item) => item.x))
  const endX = Math.max(...items.map((item) => item.x + item.width))
  const width = Math.max(0, endX - x)
  const leftGap = x
  const rightGap = pageWidth - endX

  let align: PdfLine['align'] = 'left'
  if (width < pageWidth * 0.72 && Math.abs(leftGap - rightGap) < pageWidth * 0.06) {
    align = 'center'
  } else if (rightGap < pageWidth * 0.06 && leftGap > pageWidth * 0.14) {
    align = 'right'
  }

  const totalChars = Math.max(1, text.length)
  const boldChars = items.reduce((sum, item) => sum + (item.bold ? item.text.length : 0), 0)
  const italicChars = items.reduce((sum, item) => sum + (item.italic ? item.text.length : 0), 0)
  const baseline = median(
    items.filter((item) => item.height > fontSize * 0.5).map((item) => item.y),
  )

  return {
    page,
    pageWidth,
    pageHeight,
    y: baseline,
    top: pageHeight - baseline,
    x,
    endX,
    width,
    fontSize,
    bold: boldChars / totalChars > 0.6,
    italic: italicChars / totalChars > 0.6,
    text,
    runs,
    align,
    footnote: false,
    indent: 0,
  }
}

function buildPageLines(
  items: unknown[],
  styles: PdfStyles,
  fontNames: PdfFontMap,
  page: number,
  pageWidth: number,
  pageHeight: number,
): PdfLine[] {
  const parsed: PdfTextItem[] = []

  for (const raw of items) {
    if (!isTextItem(raw)) continue
    const text = normalizeText(raw.str)
    if (!text.trim()) continue

    const family = [
      fontNames[raw.fontName] || '',
      raw.fontName || '',
      styles?.[raw.fontName]?.fontFamily || '',
    ].join(' ')
    const height =
      Math.abs(raw.height) ||
      Math.hypot(raw.transform[2] || 0, raw.transform[3] || 0) ||
      10

    parsed.push({
      text,
      x: raw.transform[4] || 0,
      y: raw.transform[5] || 0,
      width: Math.abs(raw.width) || 0,
      height,
      bold: fontLooksBold(family),
      italic: fontLooksItalic(family),
    })
  }

  if (!parsed.length) return []

  parsed.sort((a, b) => (Math.abs(b.y - a.y) > 1 ? b.y - a.y : a.x - b.x))

  const lineTolerance = Math.max(1.8, median(parsed.map((item) => item.height)) * 0.45)
  const groups: PdfTextItem[][] = []

  for (const item of parsed) {
    let target: PdfTextItem[] | undefined
    for (const group of groups) {
      const groupY = group.reduce((sum, candidate) => sum + candidate.y, 0) / group.length
      if (Math.abs(groupY - item.y) <= lineTolerance) {
        target = group
        break
      }
    }
    if (target) target.push(item)
    else groups.push([item])
  }

  groups.sort(
    (a, b) =>
      b.reduce((sum, item) => sum + item.y, 0) / b.length -
      a.reduce((sum, item) => sum + item.y, 0) / a.length,
  )

  return groups
    .map((group) => buildLine(group, page, pageWidth, pageHeight))
    .filter((line): line is PdfLine => Boolean(line))
}

/**
 * Reads the vector drawing operators and returns thin horizontal strokes.
 * These are the rules printed above legal footnotes.
 */
async function extractHorizontalRules(
  page: any,
  pageNumber: number,
  pageHeight: number,
  constructPathOp: number,
): Promise<PdfRule[]> {
  const rules: PdfRule[] = []
  try {
    const opList = await page.getOperatorList()
    for (let index = 0; index < opList.fnArray.length; index += 1) {
      if (opList.fnArray[index] !== constructPathOp) continue
      const args = opList.argsArray[index]
      const box = args?.[2]
      if (!box || typeof box.length !== 'number' || box.length < 4) continue

      const boxed = box as ArrayLike<number>
      const rawX0 = boxed[0]
      const rawY0 = boxed[1]
      const rawX1 = boxed[2]
      const rawY1 = boxed[3]
      const x0 = Math.min(rawX0, rawX1)
      const x1 = Math.max(rawX0, rawX1)
      const width = x1 - x0
      const height = Math.abs(rawY1 - rawY0)
      if (width < 20 || height > 3) continue

      const top = pageHeight - Math.max(rawY0, rawY1)
      const bottom = pageHeight - Math.min(rawY0, rawY1)
      rules.push({
        page: pageNumber,
        x: x0,
        endX: x1,
        width,
        y: (top + bottom) / 2,
        height: Math.max(height, 0.7),
      })
    }
  } catch {
    // Drawing operators are optional; footnote autodetection below still runs.
  }

  const seen = new Set<string>()
  return rules.filter((rule) => {
    const key = `${rule.x.toFixed(1)}:${rule.y.toFixed(1)}:${rule.width.toFixed(1)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function pickFootnoteRule(
  rules: PdfRule[],
  pageWidth: number,
  pageHeight: number,
): PdfRule | null {
  const candidates = rules.filter(
    (rule) =>
      rule.width >= 24 &&
      rule.width <= pageWidth * 0.8 &&
      rule.x <= pageWidth * 0.25 &&
      rule.y >= pageHeight * 0.42 &&
      rule.y <= pageHeight * 0.94,
  )
  if (!candidates.length) return null
  return candidates.reduce((lowest, rule) => (rule.y > lowest.y ? rule : lowest))
}

function isPageNumberLine(line: PdfLine) {
  const text = line.text.trim()
  if (!/^[-–—]?\s*\d{1,4}\s*[-–—]?$/u.test(text)) return false
  if (line.top < line.pageHeight * 0.86) return false
  return line.width < line.pageWidth * 0.25
}

function detectFootnoteStart(
  lines: PdfLine[],
  bodyFontSize: number,
  pageHeight: number,
): number | null {
  const candidates = lines.filter(
    (line) =>
      line.top >= pageHeight * 0.68 &&
      line.fontSize <= bodyFontSize * 0.86 &&
      /^\s*(?:\d{1,3}|[*†‡])\s*[.)]/u.test(line.text),
  )
  if (!candidates.length) return null
  return Math.min(...candidates.map((line) => line.top))
}

/**
 * Marks footnote lines, removes running page numbers and records the visual
 * indentation of each line relative to the page's left text margin.
 */
function preparePageLines(
  lines: PdfLine[],
  footnoteRule: PdfRule | null,
  bodyFontSize: number,
  pageHeight: number,
): PdfLine[] {
  const kept = lines.filter((line) => !isPageNumberLine(line))
  const fallbackStart = footnoteRule
    ? null
    : detectFootnoteStart(kept, bodyFontSize, pageHeight)

  for (const line of kept) {
    if (footnoteRule) {
      line.footnote = line.top > footnoteRule.y + 0.5
    } else if (fallbackStart !== null) {
      line.footnote = line.top >= fallbackStart - 0.5
    }
  }

  const margins = kept
    .filter((line) => !line.footnote && line.align === 'left' && line.text.length >= 6)
    .map((line) => line.x)
  const margin = margins.length ? Math.min(...margins) : 0

  for (const line of kept) {
    line.indent = line.align === 'left' ? Math.max(0, line.x - margin) : 0
  }

  return kept
}

function estimateBodyFontSize(lines: PdfLine[]) {
  const weights = new Map<number, number>()

  for (const line of lines) {
    const key = Math.round(line.fontSize * 2) / 2
    weights.set(key, (weights.get(key) || 0) + Math.min(500, line.text.length))
  }

  let body = 12
  let bestWeight = -1
  for (const [size, weight] of weights) {
    if (weight > bestWeight) {
      body = size
      bestWeight = weight
    }
  }

  return Math.max(8, Math.min(18, body))
}

function headingLevel(line: PdfLine, bodyFontSize: number) {
  const text = line.text.trim()
  if (!text) return null

  const ratio = line.fontSize / bodyFontSize
  if (ratio >= 1.8) return 1
  if (ratio >= 1.45) return 2
  if (ratio >= 1.18) return 3

  const hasLetters = /[A-Za-z]/u.test(text)
  const allCaps = hasLetters && text === text.toUpperCase() && !/[a-z]/u.test(text)
  const shortEnough = text.length <= 140
  const endsLikeSentence = /[.;,]$/u.test(text)

  if (shortEnough && !endsLikeSentence && (line.bold || allCaps)) {
    if (allCaps && text.length <= 100) return ratio >= 1.05 ? 2 : 3
    if (line.bold && text.length <= 96) return 3
  }

  return null
}

/**
 * Turns the page's lines into an ordered list of headings, text lines and
 * footnote rules. No paragraph reflow happens here: every visual line keeps
 * its own place, which is what makes the imported chapter match the PDF.
 */
function buildBlocks(pages: PdfPageData[], bodyFontSize: number): PdfBlock[] {
  const blocks: PdfBlock[] = []

  for (const page of pages) {
    const events: Array<
      | { top: number; kind: 'line'; line: PdfLine }
      | { top: number; kind: 'rule'; rule: PdfRule }
    > = [
      ...page.lines.map((line) => ({ top: line.top, kind: 'line' as const, line })),
      ...(page.footnoteRule
        ? [{ top: page.footnoteRule.y, kind: 'rule' as const, rule: page.footnoteRule }]
        : []),
    ].sort((a, b) => a.top - b.top)

    const hasFootnotes = page.lines.some((line) => line.footnote)
    let ruleEmitted = false

    for (const event of events) {
      if (event.kind === 'rule') {
        if (hasFootnotes && !ruleEmitted) {
          blocks.push({ kind: 'rule', page: page.page })
          ruleEmitted = true
        }
        continue
      }

      const line = event.line

      if (line.footnote) {
        if (!ruleEmitted) {
          blocks.push({ kind: 'rule', page: page.page })
          ruleEmitted = true
        }
        blocks.push({ kind: 'line', line })
        continue
      }

      const level = headingLevel(line, bodyFontSize)
      if (level) {
        blocks.push({
          kind: 'heading',
          level,
          text: line.text,
          runs: line.runs,
          align: line.align,
          page: line.page,
        })
        continue
      }

      blocks.push({ kind: 'line', line })
    }
  }

  return blocks
}

function renderRuns(runs: PdfRun[], baseFontSize: number) {
  return runs
    .map((run) => {
      let html = escapeHtml(run.text).replace(/\u00a0/g, ' ')

      if (run.superscript) return `<sup>${html}</sup>`
      if (run.subscript) return `<sub>${html}</sub>`

      const ratio = baseFontSize ? run.fontSize / baseFontSize : 1
      if (ratio > 1.08 || ratio < 0.9) {
        html = `<span style="font-size:${Math.max(0.72, Math.min(2.2, ratio)).toFixed(2)}em">${html}</span>`
      }

      if (run.bold) html = `<strong>${html}</strong>`
      if (run.italic) html = `<em>${html}</em>`
      return html
    })
    .join('')
}

function alignAttribute(align: PdfLine['align']) {
  return align === 'left' ? '' : ` style="text-align:${align}"`
}

function indentHtml(line: PdfLine) {
  if (line.align !== 'left' || line.indent <= 1) return ''
  const spaceWidth = Math.max(2, line.fontSize * 0.25)
  const count = Math.max(1, Math.round(line.indent / spaceWidth))
  return '&nbsp;'.repeat(Math.min(40, count))
}

function renderLineGroup(lines: PdfLine[], bodyFontSize: number, footnote: boolean) {
  const align = lines[0]?.align || 'left'
  const inner = lines
    .map((line) => {
      const base = footnote ? line.fontSize : bodyFontSize
      return `${indentHtml(line)}${renderRuns(line.runs, base)}`
    })
    .join('<br>')

  if (!inner) return ''

  if (footnote) {
    return `<p class="pdf-footnote" style="margin:0.15em 0 0;line-height:1.4;color:#5f5a66"><span style="font-size:0.82em">${inner}</span></p>`
  }

  const textAlign = align === 'left' ? 'justify' : align
  return `<p class="pdf-lines" style="margin:0;line-height:1.5;text-align:${textAlign}">${inner}</p>`
}

function renderBlocks(blocks: PdfBlock[], bodyFontSize: number) {
  const parts: string[] = []
  let index = 0

  while (index < blocks.length) {
    const block = blocks[index]

    if (block.kind === 'heading') {
      parts.push(
        `<h${block.level}${alignAttribute(block.align)}>${renderRuns(block.runs, bodyFontSize)}</h${block.level}>`,
      )
      index += 1
      continue
    }

    if (block.kind === 'rule') {
      parts.push(
        '<hr class="pdf-footnote-rule" style="margin:0.55em 0 0.25em;border:0;border-top:1px solid #b8b2a8;width:28%;opacity:0.8" />',
      )
      index += 1
      continue
    }

    const footnote = block.line.footnote
    const align = block.line.align
    const lines: PdfLine[] = []
    while (index < blocks.length) {
      const next = blocks[index]
      if (next.kind !== 'line' || next.line.footnote !== footnote || next.line.align !== align) {
        break
      }
      lines.push(next.line)
      index += 1
    }
    parts.push(renderLineGroup(lines, bodyFontSize, footnote))
  }

  return parts.join('')
}

function cleanChapterTitle(value: string) {
  return value.replace(/\s+/gu, ' ').replace(/^[:\-–—\s]+/u, '').trim()
}

function isJunkTitle(value: string) {
  const title = value.trim()
  if (!title) return true
  if (/^(untitled|document\d*|microsoft word|powerpoint|adobe acrobat)/i.test(title)) return true
  if (/\.(html?|docx?|pdf|rtf|txt|pptx?|xlsx?)$/i.test(title)) return true
  if (title.length > 180) return true
  return false
}

function splitIntoChapters(blocks: PdfBlock[], fallbackTitle: string, bodyFontSize: number) {
  const chapterStart = /^(chapter|part|schedule|annexure|appendix)\b/iu

  const groups: Array<{ title: string; blocks: PdfBlock[] }> = []
  let current: { title: string; blocks: PdfBlock[] } | null = null

  for (const block of blocks) {
    const startsChapter = block.kind === 'heading' && chapterStart.test(block.text)

    if (startsChapter && block.kind === 'heading') {
      if (current && current.blocks.length) groups.push(current)
      current = {
        title: cleanChapterTitle(block.text) || fallbackTitle || 'Document overview',
        blocks: [],
      }
      continue
    }

    if (!current) {
      current = {
        title: fallbackTitle || 'Document overview',
        blocks: [],
      }
    }
    current.blocks.push(block)
  }

  if (current && current.blocks.length) groups.push(current)

  const meaningful = groups.filter((group) => group.blocks.length > 0)
  if (!meaningful.length) {
    return [
      {
        title: fallbackTitle || 'Document overview',
        content: blocks.length ? renderBlocks(blocks, bodyFontSize) : '',
      },
    ]
  }

  return meaningful.map((group) => ({
    title: group.title,
    content: renderBlocks(group.blocks, bodyFontSize),
  }))
}

function chunkLargeChapter(chapter: PdfChapter, maxCharacters = 55000): PdfChapter[] {
  if (chapter.content.length <= maxCharacters) return [chapter]

  const parts: string[] = []
  let rest = chapter.content
  while (rest.length > maxCharacters) {
    let cut = rest.lastIndexOf('</p>', maxCharacters)
    if (cut < maxCharacters * 0.5) cut = rest.lastIndexOf(' ', maxCharacters)
    if (cut <= 0) cut = maxCharacters
    else cut += 4
    parts.push(rest.slice(0, cut))
    rest = rest.slice(cut)
  }
  if (rest.trim()) parts.push(rest)

  return parts.map((content, index) => ({
    title: `${chapter.title} (Part ${index + 1})`,
    content,
  }))
}

function countParagraphs(blocks: PdfBlock[]) {
  let count = 0
  let index = 0
  while (index < blocks.length) {
    const block = blocks[index]
    if (block.kind !== 'line') {
      index += 1
      continue
    }
    count += 1
    const footnote = block.line.footnote
    const align = block.line.align
    index += 1
    while (index < blocks.length) {
      const next = blocks[index]
      if (next.kind !== 'line' || next.line.footnote !== footnote || next.line.align !== align) {
        break
      }
      index += 1
    }
  }
  return count
}

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    const finish = (fallback: boolean) => {
      try {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob)
            } else if (!fallback) {
              finish(true)
            } else {
              reject(new Error('Could not encode the rendered PDF page'))
            }
          },
          fallback ? 'image/png' : 'image/webp',
          fallback ? undefined : 0.86,
        )
      } catch (error) {
        reject(error)
      }
    }
    finish(false)
  })

/**
 * Renders one PDF page onto an offscreen canvas and returns a compact WebP
 * image. Canvas rendering reproduces the exact printed layout, including
 * rules, tables, footnotes and fonts, without embedding a PDF viewer.
 */
async function renderPageToImage(
  page: any,
  viewport: { width: number; height: number },
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(2, Math.max(1.25, 1500 / Math.max(viewport.width, viewport.height, 1)))
  const renderViewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(renderViewport.width)
  canvas.height = Math.ceil(renderViewport.height)
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('This browser cannot render PDF page images')
  }

  try {
    await page.render({ canvasContext: context, viewport: renderViewport }).promise
    const blob = await canvasToBlob(canvas)
    return { blob, width: canvas.width, height: canvas.height }
  } finally {
    // Release the backing bitmap immediately so multi-page PDFs stay light.
    canvas.width = 0
    canvas.height = 0
  }
}

export async function extractPdf(
  file: File,
  onProgress?: (progress: PdfExtractionProgress) => void,
): Promise<PdfExtractionResult> {
  const pdfjsLib = await getPdfjs()
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjsLib.getDocument({ data, fontExtraProperties: true }).promise
  if (pdf.numPages > 300) {
    throw new Error('PDF has more than 300 pages — please split it into smaller documents')
  }

  let metadataTitle = ''
  try {
    const metadata = await pdf.getMetadata()
    const info = metadata?.info as { Title?: string } | undefined
    metadataTitle = info?.Title?.trim() || ''
  } catch {
    metadataTitle = ''
  }

  const rawLines: PdfLine[] = []
  const pageLines = new Map<number, PdfLine[]>()
  const pageRules = new Map<number, PdfRule[]>()
  const pageSizes = new Map<number, { width: number; height: number }>()
  const pageImages = new Map<number, { blob: Blob; width: number; height: number }>()

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    const textContent = await page.getTextContent()
    const fontNames = await resolveFontNames(page, textContent)
    const lines = buildPageLines(
      textContent.items as unknown[],
      (textContent.styles || {}) as PdfStyles,
      fontNames,
      pageNumber,
      viewport.width,
      viewport.height,
    )
    const rules = await extractHorizontalRules(
      page,
      pageNumber,
      viewport.height,
      pdfjsLib.OPS.constructPath,
    )

    try {
      pageImages.set(pageNumber, await renderPageToImage(page, viewport))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'render failed'
      throw new Error(`Could not render page ${pageNumber} as an image: ${message}`)
    }

    rawLines.push(...lines)
    pageLines.set(pageNumber, lines)
    pageRules.set(pageNumber, rules)
    pageSizes.set(pageNumber, { width: viewport.width, height: viewport.height })
    onProgress?.({ page: pageNumber, total: pdf.numPages })
  }

  const bodyFontSize = estimateBodyFontSize(rawLines)
  const pages: PdfPageData[] = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const size = pageSizes.get(pageNumber) || { width: 612, height: 792 }
    const rule = pickFootnoteRule(
      pageRules.get(pageNumber) || [],
      size.width,
      size.height,
    )
    const lines = preparePageLines(
      pageLines.get(pageNumber) || [],
      rule,
      bodyFontSize,
      size.height,
    )
    pages.push({
      page: pageNumber,
      pageWidth: size.width,
      pageHeight: size.height,
      lines,
      footnoteRule: rule,
    })
  }

  const blocks = buildBlocks(pages, bodyFontSize)
  const coverHeading = blocks.find(
    (block): block is Extract<PdfBlock, { kind: 'heading' }> =>
      block.kind === 'heading' && block.level === 1,
  )
  const title = !isJunkTitle(metadataTitle) ? metadataTitle : coverHeading?.text || ''
  const detectedChapters = splitIntoChapters(blocks, title, bodyFontSize)
  const chapters = detectedChapters.flatMap((chapter) => chunkLargeChapter(chapter))
  const text = pages
    .map((page) => page.lines.map((line) => line.text).join('\n'))
    .join('\n\n')
    .trim()
  const renderedPages: PdfRenderedPage[] = pages.map((page) => {
    const image = pageImages.get(page.page)
    if (!image) {
      throw new Error(`Missing rendered image for page ${page.page}`)
    }
    return {
      pageNumber: page.page,
      blob: image.blob,
      width: image.width,
      height: image.height,
      text: page.lines.map((line) => line.text).join('\n'),
    }
  })

  return {
    title,
    pageCount: pdf.numPages,
    text,
    chapters,
    pages: renderedPages,
    stats: {
      characters: text.length,
      headings: blocks.filter((block) => block.kind === 'heading').length,
      paragraphs: countParagraphs(blocks),
      lists: 0,
    },
  }
}
