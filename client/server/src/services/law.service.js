import { prisma } from '../config/database.js'
import { deletePdfByKey } from './pdfStorage.service.js'

const slugify = (value = '') =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'law'

const toDisplayStatus = (status) => {
  if (status === 'PUBLISHED') return 'Published'
  if (status === 'REVIEW') return 'Review'
  return 'Draft'
}

const toDbStatus = (status) => {
  if (status === 'Published') return 'PUBLISHED'
  if (status === 'Review') return 'REVIEW'
  return 'DRAFT'
}

const PDF_KEY_PATTERN = /^[a-z0-9-]{36}\.pdf$/i

/** Sanitises the `pdfs` array sent by the admin before it reaches D1. */
const normalizePdfRows = (pdfs) => {
  if (!Array.isArray(pdfs)) return []

  const seen = new Set()
  return pdfs
    .filter((pdf) => pdf && PDF_KEY_PATTERN.test(String(pdf.key || '')))
    .filter((pdf) => {
      const key = String(pdf.key)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .map((pdf, index) => ({
      key: String(pdf.key),
      fileName: String(pdf.fileName || 'document.pdf').slice(0, 180),
      label: pdf.label ? String(pdf.label).slice(0, 160) : null,
      size: Number(pdf.size) > 0 ? Math.floor(Number(pdf.size)) : 0,
      pageCount: Number(pdf.pageCount) > 0 ? Math.floor(Number(pdf.pageCount)) : null,
      sortOrder: index,
    }))
}

const ensureCategory = async (categoryName) => {
  const cleanName = (categoryName || 'Civil Law').trim()
  const existing = await prisma.category.findFirst({ where: { name: cleanName } })

  if (existing) {
    return existing
  }

  return prisma.category.create({
    data: {
      name: cleanName,
      slug: slugify(cleanName),
      description: `${cleanName} legal resources`,
      status: 'LIVE',
    },
  })
}

const normalizeLaw = (law) => ({
  ...law,
  category: law.category.name,
  subcategory: law.subcategories?.[0]?.name || '',
  subcategoryShortName: law.subcategoryShortName || '',
  subcategories: law.subcategories.map((subcategory) => subcategory.name),
  chapters: law.chapters.map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    content: chapter.content,
  })),
  pdfs: Array.isArray(law.pdfs)
    ? law.pdfs.map((pdf) => ({
        id: pdf.id,
        key: pdf.key,
        fileName: pdf.fileName,
        label: pdf.label || '',
        size: pdf.size || 0,
        pageCount: pdf.pageCount ?? null,
        url: `/public/pdfs/${pdf.key}`,
      }))
    : [],
  status: toDisplayStatus(law.status),
})

export const getAllLaws = async () => {
  const laws = await prisma.law.findMany({
    orderBy: { id: 'asc' },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' } },
    },
  })

  return laws.map(normalizeLaw)
}

/** Published-only listing for unauthenticated public callers. */
export const getPublicLaws = async () => {
  const laws = await prisma.law.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { id: 'asc' },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' } },
    },
  })

  return laws.map(normalizeLaw)
}

/**
 * Record one view for a published bare act and return the new total.
 * Returns null when the act does not exist or is not published.
 */
export const incrementLawViews = async (slug) => {
  const existing = await prisma.law.findUnique({ where: { slug } })
  if (!existing) return null
  if (String(existing.status || '').toLowerCase() !== 'published') return null

  const updated = await prisma.law.update({
    where: { id: existing.id },
    data: { views: { increment: 1 } },
  })
  return updated.views
}

export const getLawById = async (id) => {
  const law = await prisma.law.findUnique({
    where: { id: Number(id) },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' } },
    },
  })

  if (!law) {
    return null
  }

  return normalizeLaw(law)
}

export const getLawBySlug = async (slug) => {
  const law = await prisma.law.findUnique({
    where: { slug },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' } },
    },
  })

  if (!law) {
    return null
  }

  return normalizeLaw(law)
}

/** Published-only lookup for unauthenticated public callers. */
export const getPublicLawBySlug = async (slug) => {
  const law = await prisma.law.findFirst({
    where: { slug, status: 'PUBLISHED' },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' } },
    },
  })

  if (!law) {
    return null
  }

  return normalizeLaw(law)
}

export const createLaw = async (payload = {}) => {
  const title = payload.title || 'New Legal Act'
  const categoryName = payload.category || 'Civil Law'
  const category = await ensureCategory(categoryName)

  const legalSubcategories = Array.isArray(payload.subcategories) ? payload.subcategories : payload.subcategory ? [payload.subcategory] : []
  const chapters = Array.isArray(payload.chapters) ? payload.chapters : []
  const legalPdfs = normalizePdfRows(payload.pdfs)

  const law = await prisma.law.create({
    data: {
      title,
      slug: slugify(payload.slug || title),
      categoryId: category.id,
      subcategoryShortName: payload.subcategoryShortName || payload.subcategory || '',
      jurisdiction: payload.jurisdiction || 'India',
      summary: payload.summary || '',
      status: toDbStatus(payload.status || 'Draft'),
      pdfUrl: payload.pdfUrl || null,
      pdfExtractedText: payload.pdfExtractedText || null,
      subcategories: {
        create: legalSubcategories.map((name) => ({ name })),
      },
      chapters: {
        create: chapters.map((chapter) => ({
          title: chapter.title || 'Untitled chapter',
          content: chapter.content || '',
        })),
      },
      ...(legalPdfs.length ? { pdfs: { create: legalPdfs } } : {}),
    },
    include: {
      category: true,
      subcategories: true,
      chapters: true,
      pdfs: { orderBy: { sortOrder: 'asc' } },
    },
  })

  return normalizeLaw(law)
}

export const updateLaw = async (id, payload = {}) => {
  const existing = await prisma.law.findUnique({ where: { id: Number(id) } })

  if (!existing) {
    throw new Error('Law not found')
  }

  const categoryName = payload.category || (await prisma.category.findUnique({ where: { id: existing.categoryId } }))?.name || 'Civil Law'
  const category = await ensureCategory(categoryName)

  const updated = await prisma.law.update({
    where: { id: Number(id) },
    data: {
      title: payload.title || existing.title,
      slug: payload.slug ? slugify(payload.slug) : existing.slug,
      categoryId: category ? category.id : existing.categoryId,
      subcategoryShortName: payload.subcategoryShortName ?? payload.subcategory ?? existing.subcategoryShortName ?? '',
      jurisdiction: payload.jurisdiction || existing.jurisdiction,
      summary: payload.summary || existing.summary,
      status: payload.status ? toDbStatus(payload.status) : existing.status,
      pdfUrl: payload.pdfUrl ?? existing.pdfUrl,
      pdfExtractedText: payload.pdfExtractedText ?? existing.pdfExtractedText,
    },
    include: {
      category: true,
      subcategories: true,
      chapters: true,
      pdfs: { orderBy: { sortOrder: 'asc' } },
    },
  })

  const legalSubcategories = Array.isArray(payload.subcategories) ? payload.subcategories : payload.subcategory ? [payload.subcategory] : updated.subcategories.map((item) => item.name)

  if (legalSubcategories.length) {
    await prisma.subcategory.deleteMany({ where: { lawId: updated.id } })
    await prisma.subcategory.createMany({
      data: legalSubcategories.map((name) => ({ lawId: updated.id, name })),
    })
  }

  if (Array.isArray(payload.chapters)) {
    await prisma.chapter.deleteMany({ where: { lawId: updated.id } })
    await prisma.chapter.createMany({
      data: payload.chapters.map((chapter) => ({
        lawId: updated.id,
        title: chapter.title || 'Untitled chapter',
        content: chapter.content || '',
      })),
    })
  }

  if (Array.isArray(payload.pdfs)) {
    const nextPdfs = normalizePdfRows(payload.pdfs)
    const previousPdfs = await prisma.lawPdf.findMany({ where: { lawId: updated.id } })

    await prisma.lawPdf.deleteMany({ where: { lawId: updated.id } })
    if (nextPdfs.length) {
      await prisma.lawPdf.createMany({
        data: nextPdfs.map((pdf) => ({ ...pdf, lawId: updated.id })),
      })
    }

    // Drop the stored files that were detached during this save.
    const keep = new Set(nextPdfs.map((pdf) => pdf.key))
    const removed = previousPdfs.filter((pdf) => !keep.has(pdf.key)).map((pdf) => pdf.key)
    await Promise.all(removed.map((key) => deletePdfByKey(key)))
  }

  return getLawById(updated.id)
}

export const deleteLaw = async (id) => {
  const numericId = Number(id)
  const existing = await prisma.law.findUnique({
    where: { id: numericId },
    include: { pdfs: true },
  })

  await prisma.law.delete({ where: { id: numericId } })

  const keys = (existing?.pdfs || []).map((pdf) => pdf.key)
  await Promise.all(keys.map((key) => deletePdfByKey(key)))

  return true
}
