import { prisma } from '../config/database.js'
import * as pdfjsLib from 'pdfjs-dist'
import fs from 'fs/promises'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

// Worker is not available in Node.js; pdfjs-dist will use main thread

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'pdfs')

const ensureUploadDir = async () => {
  try {
    await fs.access(UPLOAD_DIR)
  } catch {
    await fs.mkdir(UPLOAD_DIR, { recursive: true })
  }
}

const slugify = (value = '') =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'pdf'

const extractTextFromPdf = async (filePath) => {
  try {
    const data = await fs.readFile(filePath)
    const pdf = await pdfjsLib.getDocument({ data }).promise
    const extractedText = []

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber)
      const textContent = await page.getTextContent()
      const pageText = textContent.items
        .filter((item) => 'str' in item && item.str)
        .map((item) => item.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (pageText) extractedText.push(pageText)
    }

    return extractedText.join('\n\n')
  } catch (error) {
    console.error('PDF text extraction error:', error)
    throw new Error('Failed to extract text from PDF')
  }
}

const extractChaptersFromText = (text) => {
  const compactText = text
    .replace(/\r/g, '\n')
    .replace(/ /g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim()

  if (!compactText) {
    return [{ title: 'Document overview', content: 'No text extracted from the PDF.' }]
  }

  const chapterHeadingRegex = /(CHAPTER|PART)\s+(?:NO\.?\s*)?([IVXLCDM]+|\d+)(?:\s*[-:–—.]\s*|\s+)?([A-Z0-9][A-Z0-9&/()'.,\-" ]{0,140})?/gi
  const matches = Array.from(compactText.matchAll(chapterHeadingRegex))

  if (matches.length > 0) {
    const sections = []
    matches.forEach((match, index) => {
      const label = (match[1] ?? 'CHAPTER').toUpperCase()
      const number = (match[2] ?? '').trim()
      const titlePart = (match[3] ?? '').replace(/\s+/g, ' ').trim()
      const title = titlePart ? `${label} ${number}: ${titlePart}` : `${label} ${number}`
      const startIndex = (match.index ?? 0) + match[0].length
      const nextIndex = index < matches.length - 1 ? (matches[index + 1].index ?? compactText.length) : compactText.length
      const content = compactText.slice(startIndex, nextIndex).replace(/\s+/g, ' ').trim()
      if (content) sections.push({ title, content })
    })
    if (sections.length > 0) return sections
  }

  const summaryLines = compactText.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const fallbackSections = []
  let currentTitle = 'Document overview'
  let currentContent = []
  const flushCurrentSection = () => {
    const content = currentContent.join(' ').replace(/\s+/g, ' ').trim()
    if (content) fallbackSections.push({ title: currentTitle, content })
    currentContent = []
  }
  const headingLineRegex = /^(?:CHAPTER|PART)\s+(?:NO\.?\s*)?([IVXLCDM]+|\d+)(?:\s*[-:–—.]\s*|\s+)?(.*)$/i
  for (const line of summaryLines) {
    const headingMatch = line.match(headingLineRegex)
    if (headingMatch) {
      if (currentContent.length) flushCurrentSection()
      const chapterNumber = headingMatch[1]?.trim() ?? ''
      const headingTitle = (headingMatch[2] ?? '').replace(/\s+/g, ' ').trim()
      currentTitle = headingTitle ? `CHAPTER ${chapterNumber}: ${headingTitle}` : `CHAPTER ${chapterNumber}`
      continue
    }
    currentContent.push(line)
  }
  if (currentContent.length) flushCurrentSection()
  return fallbackSections.length > 0 ? fallbackSections : [{ title: 'Document overview', content: compactText.replace(/\s+/g, ' ').trim() }]
}

export const uploadPdf = async (file) => {
  await ensureUploadDir()

  const fileExtension = path.extname(file.originalname)
  const fileName = `${uuidv4()}${fileExtension}`
  const filePath = path.join(UPLOAD_DIR, fileName)

  await fs.writeFile(filePath, file.buffer)

  const text = await extractTextFromPdf(filePath)
  const chapters = extractChaptersFromText(text)

  const relativePath = `/uploads/pdfs/${fileName}`

  return {
    fileName: file.originalname,
    filePath: relativePath,
    extractedText: text,
    chapters,
    size: file.size,
  }
}

export const getPdfFile = async (fileName) => {
  const filePath = path.join(UPLOAD_DIR, fileName)
  try {
    await fs.access(filePath)
    return filePath
  } catch {
    return null
  }
}

export const deletePdf = async (fileName) => {
  const filePath = path.join(UPLOAD_DIR, fileName)
  try {
    await fs.unlink(filePath)
    return true
  } catch {
    return false
  }
}

export const extractPdfPreview = async (fileName) => {
  const filePath = await getPdfFile(fileName)
  if (!filePath) return null

  try {
    const data = await fs.readFile(filePath)
    const pdf = await pdfjsLib.getDocument({ data }).promise
    const images = []

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p)
      const viewport = page.getViewport({ scale: 1.6 })
      const canvas = { width: viewport.width, height: viewport.height }
      const context = { canvas }
      // We can't render in Node without a canvas implementation
      // Return page info for frontend rendering
      images.push({ page: p, width: viewport.width, height: viewport.height })
    }

    return { numPages: pdf.numPages, pages: images }
  } catch (error) {
    console.error('PDF preview error:', error)
    return null
  }
}