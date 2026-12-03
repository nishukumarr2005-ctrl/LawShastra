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

export type PdfExtractionResult = {
  title: string
  pageCount: number
  text: string
  chapters: PdfChapter[]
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
}

type PdfCell = {
  text: string
  runs: PdfRun[]
  x: number
}

type PdfLine = {
  page: number
  pageWidth: number
  y: number
  x: number
  endX: number
  width: number
  fontSize: number
  bold: boolean
  italic: boolean
  text: string
  runs: PdfRun[]
  cells: PdfCell[]
  align: 'left' | 'center' | 'right'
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
      kind: 'paragraph'
      text: string
      runs: PdfRun[]
      align: PdfLine['align']
      page: number
    }
  | {
      kind: 'bullet'
      text: string
      runs: PdfRun[]
      page: number
    }
  | {
      kind: 'table'
      rows: PdfCell[][]
      page: number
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

    const previousRun = runs[runs.length - 1]
    if (previousRun && previousRun.bold === item.bold && previousRun.italic === item.italic) {
      previousRun.text += item.text
    } else {
      runs.push({
        text: item.text,
        bold: item.bold,
        italic: item.italic,
        fontSize: item.height || fontSize,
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
): PdfLine | null {
  items.sort((a, b) => a.x - b.x)

  const fontSize = median(items.map((item) => item.height)) || 10
  const { text, runs } = joinItems(items, fontSize)
  if (!text) return null

  const cells: PdfCell[] = []
  let cellItems: PdfTextItem[] = []
  for (const item of items) {
    if (cellItems.length) {
      const previous = cellItems[cellItems.length - 1]
      const gap = item.x - (previous.x + previous.width)
      if (gap > Math.max(fontSize * 1.6, 10)) {
        const cell = joinItems(cellItems, fontSize)
        if (cell.text) {
          cells.push({ text: cell.text, runs: cell.runs, x: cellItems[0].x })
        }
        cellItems = []
      }
    }
    cellItems.push(item)
  }
  if (cellItems.length) {
    const cell = joinItems(cellItems, fontSize)
    if (cell.text) cells.push({ text: cell.text, runs: cell.runs, x: cellItems[0].x })
  }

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

  return {
    page,
    pageWidth,
    y: items.reduce((sum, item) => sum + item.y, 0) / items.length,
    x,
    endX,
    width,
    fontSize,
    bold: boldChars / totalChars > 0.6,
    italic: italicChars / totalChars > 0.6,
    text,
    runs,
    cells,
    align,
  }
}

function buildPageLines(
  items: unknown[],
  styles: PdfStyles,
  fontNames: PdfFontMap,
  page: number,
  pageWidth: number,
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
    .map((group) => buildLine(group, page, pageWidth))
    .filter((line): line is PdfLine => Boolean(line))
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
  const allCaps =
    hasLetters && text === text.toUpperCase() && !/[a-z]/u.test(text)
  const shortEnough = text.length <= 140
  const endsLikeSentence = /[.;,]$/u.test(text)

  if (shortEnough && !endsLikeSentence && (line.bold || allCaps)) {
    if (allCaps && text.length <= 100) return ratio >= 1.05 ? 2 : 3
    if (line.bold && text.length <= 96) return 3
  }

  return null
}

function parseBullet(text: string) {
  const match = text.match(/^\s*[•●▪◦‣·○■□]\s+(.+)$/u)
  return match ? match[1].trim() : null
}

function estimateLeftMargin(lines: PdfLine[]) {
  const weights = new Map<number, number>()
  for (const line of lines) {
    if (line.align !== 'left' || line.text.length < 8) continue
    if (line.x > line.pageWidth * 0.35) continue
    const key = Math.round(line.x / 2) * 2
    weights.set(key, (weights.get(key) || 0) + line.text.length)
  }
  let margin = 0
  let best = -1
  for (const [x, weight] of weights) {
    if (weight > best) {
      margin = x
      best = weight
    }
  }
  return margin
}

function looksIndentedListItem(line: PdfLine, leftMargin: number) {
  if (!leftMargin || line.align !== 'left') return false
  const indent = line.x - leftMargin
  if (indent < Math.max(5, line.fontSize * 0.55)) return false
  if (indent > line.pageWidth * 0.2) return false
  if (/^\s*(?:[-–—•●▪◦‣·○■□]\s|\(?\d{1,3}[.)]\s|\(?[a-zA-Zivxlcdm]{1,4}[.)]\s)/u.test(line.text)) {
    return false
  }
  return true
}

function shouldContinueParagraph(previous: PdfLine, current: PdfLine, bodyFontSize: number) {
  if (previous.page !== current.page) return false
  if (previous.align !== current.align) return false
  if (Math.abs(previous.fontSize - current.fontSize) > bodyFontSize * 0.2) return false

  const gap = previous.y - current.y
  if (gap <= 0) return false

  const fontSize = Math.max(previous.fontSize, current.fontSize)
  if (gap > fontSize * 1.7) return false
  if (current.x - previous.x > bodyFontSize * 1.2) return false

  const previousIsShort = previous.width < previous.pageWidth * 0.62
  if (previousIsShort && gap > fontSize * 1.15) return false

  if (/[.!?:]$/u.test(previous.text) && previousIsShort && current.align === 'left') {
    return false
  }

  return true
}

function appendRuns(target: PdfRun[], incoming: PdfRun[], previous: PdfLine, current: PdfLine) {
  const hyphenated =
    /-$/u.test(previous.text.trim()) && /^[a-z]/u.test(current.text.trim())

  if (hyphenated) {
    const last = target[target.length - 1]
    if (last) last.text = last.text.replace(/-\s*$/u, '')
    target.push(...incoming.map((run) => ({ ...run, text: run.text.replace(/^\s+/u, '') })))
    return
  }

  const last = target[target.length - 1]
  if (last) last.text = `${last.text.replace(/\s+$/u, '')} `
  target.push(...incoming)
}

function buildBlocks(lines: PdfLine[], bodyFontSize: number): PdfBlock[] {
  const blocks: PdfBlock[] = []
  const leftMargin = estimateLeftMargin(lines)
  let current: Extract<PdfBlock, { kind: 'paragraph' }> | null = null
  let lastBullet: Extract<PdfBlock, { kind: 'bullet' }> | null = null
  let previousLine: PdfLine | null = null

  const flushParagraph = () => {
    if (current) {
      current.text = current.text.replace(/\s+/gu, ' ').trim()
      blocks.push(current)
      current = null
    }
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]

    if (line.cells.length >= 2) {
      const rows: PdfCell[][] = [line.cells]
      let next = i + 1
      while (next < lines.length) {
        const candidate = lines[next]
        if (candidate.page !== line.page || candidate.cells.length !== line.cells.length) break
        if (candidate.y < line.y - Math.max(line.fontSize, candidate.fontSize) * 6) break
        rows.push(candidate.cells)
        next += 1
      }
      if (rows.length >= 2) {
        flushParagraph()
        lastBullet = null
        blocks.push({ kind: 'table', rows, page: line.page })
        previousLine = lines[next - 1]
        i = next - 1
        continue
      }
    }

    const level = headingLevel(line, bodyFontSize)
    if (level) {
      flushParagraph()
      lastBullet = null
      blocks.push({
        kind: 'heading',
        level,
        text: line.text,
        runs: line.runs,
        align: line.align,
        page: line.page,
      })
      previousLine = line
      continue
    }

    const bullet =
      parseBullet(line.text) ||
      (looksIndentedListItem(line, leftMargin) ? line.text : null)
    if (bullet) {
      flushParagraph()
      const runs = [...line.runs]
      const first = runs[0]
      if (first) first.text = first.text.replace(/^\s*[•●▪◦‣·○■□]+\s*/u, '')
      const item: Extract<PdfBlock, { kind: 'bullet' }> = {
        kind: 'bullet',
        text: bullet,
        runs,
        page: line.page,
      }
      blocks.push(item)
      lastBullet = item
      previousLine = line
      continue
    }

    if (lastBullet && previousLine && previousLine.page === line.page && line.align === 'left') {
      const gap = previousLine.y - line.y
      const fontSize = Math.max(previousLine.fontSize, line.fontSize)
      if (gap > 0 && gap <= fontSize * 1.25) {
        appendRuns(lastBullet.runs, line.runs, previousLine, line)
        lastBullet.text = `${lastBullet.text} ${line.text}`.replace(/\s+/gu, ' ').trim()
        previousLine = line
        continue
      }
    }
    lastBullet = null

    const canContinue =
      current && previousLine && shouldContinueParagraph(previousLine, line, bodyFontSize)

    if (canContinue && current && previousLine) {
      appendRuns(current.runs, line.runs, previousLine, line)
      current.text = `${current.text} ${line.text}`.trim()
    } else {
      flushParagraph()
      current = {
        kind: 'paragraph',
        text: line.text,
        runs: [...line.runs],
        align: line.align,
        page: line.page,
      }
    }

    previousLine = line
  }

  flushParagraph()
  return blocks
}

function renderRuns(runs: PdfRun[], bodyFontSize: number) {
  return runs
    .map((run) => {
      let html = escapeHtml(run.text).replace(/\u00a0/g, ' ')

      const ratio = bodyFontSize ? run.fontSize / bodyFontSize : 1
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

    if (block.kind === 'table') {
      const rows = block.rows
        .map((row, rowIndex) => {
          const isHeader =
            rowIndex === 0 &&
            row.some((cell) =>
              cell.runs.some(
                (run) => run.bold || (bodyFontSize && run.fontSize / bodyFontSize > 1.05),
              ),
            )
          const tag = isHeader ? 'th' : 'td'
          return `<tr>${row.map((cell) => `<${tag}>${renderRuns(cell.runs, bodyFontSize)}</${tag}>`).join('')}</tr>`
        })
        .join('')
      parts.push(`<table><tbody>${rows}</tbody></table>`)
      index += 1
      continue
    }

    if (block.kind === 'paragraph') {
      parts.push(`<p${alignAttribute(block.align)}>${renderRuns(block.runs, bodyFontSize)}</p>`)
      index += 1
      continue
    }

    const items: string[] = []
    while (index < blocks.length && blocks[index].kind === 'bullet') {
      const bullet = blocks[index] as Extract<PdfBlock, { kind: 'bullet' }>
      items.push(`<li>${renderRuns(bullet.runs, bodyFontSize)}</li>`)
      index += 1
    }
    parts.push(`<ul>${items.join('')}</ul>`)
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

function chunkLargeChapter(
  chapter: PdfChapter,
  maxCharacters = 55000,
): PdfChapter[] {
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

export async function extractPdf(
  file: File,
  onProgress?: (progress: PdfExtractionProgress) => void,
): Promise<PdfExtractionResult> {
  const pdfjsLib = await getPdfjs()
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjsLib.getDocument({ data, fontExtraProperties: true }).promise

  let metadataTitle = ''
  try {
    const metadata = await pdf.getMetadata()
    const info = metadata?.info as { Title?: string } | undefined
    metadataTitle = info?.Title?.trim() || ''
  } catch {
    metadataTitle = ''
  }

  const lines: PdfLine[] = []
  const pageTexts: string[] = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    const textContent = await page.getTextContent()
    const fontNames = await resolveFontNames(page, textContent)
    const pageLines = buildPageLines(
      textContent.items as unknown[],
      (textContent.styles || {}) as PdfStyles,
      fontNames,
      pageNumber,
      viewport.width,
    )

    lines.push(...pageLines)
    pageTexts.push(pageLines.map((line) => line.text).join('\n'))
    onProgress?.({ page: pageNumber, total: pdf.numPages })
  }

  const bodyFontSize = estimateBodyFontSize(lines)
  const blocks = buildBlocks(lines, bodyFontSize)
  const coverHeading = blocks.find(
    (block): block is Extract<PdfBlock, { kind: 'heading' }> =>
      block.kind === 'heading' && block.level === 1,
  )
  const title = !isJunkTitle(metadataTitle) ? metadataTitle : coverHeading?.text || ''
  const detectedChapters = splitIntoChapters(blocks, title, bodyFontSize)
  const chapters = detectedChapters.flatMap((chapter) => chunkLargeChapter(chapter))
  const text = pageTexts.join('\n\n').trim()

  return {
    title,
    pageCount: pdf.numPages,
    text,
    chapters,
    stats: {
      characters: text.length,
      headings: blocks.filter((block) => block.kind === 'heading').length,
      paragraphs: blocks.filter((block) => block.kind === 'paragraph').length,
      lists: blocks.filter((block) => block.kind === 'bullet').length,
    },
  }
}
