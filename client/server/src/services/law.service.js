import { prisma } from '../config/database.js'
import { sanitizeRichHtml } from '../utils/sanitize.js'
import { deletePdfByKey, isPdfKey, isPdfPageKey } from './pdfStorage.service.js'
import {
  CONTENT_STATUS,
  contentStatusToDb,
  contentStatusToDisplay,
} from '../config/contentStatus.js'

const slugify = (value = '') =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'law'

const toDisplayStatus = contentStatusToDisplay
const toDbStatus = contentStatusToDb

/** Sanitises the rendered page images attached to an uploaded PDF. */
const normalizePdfPageRows = (pages) => {
  if (!Array.isArray(pages)) return []

  const seen = new Set()
  return pages
    .filter((page) => page && isPdfPageKey(page.key))
    .filter((page) => {
      const key = String(page.key)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .map((page) => ({
      pageNumber: Number(page.pageNumber) > 0 ? Math.floor(Number(page.pageNumber)) : 1,
      key: String(page.key),
      width: Number(page.width) > 0 ? Math.floor(Number(page.width)) : 0,
      height: Number(page.height) > 0 ? Math.floor(Number(page.height)) : 0,
      size: Number(page.size) > 0 ? Math.floor(Number(page.size)) : 0,
      text: page.text ? String(page.text).slice(0, 120000) : null,
    }))
    .sort((a, b) => a.pageNumber - b.pageNumber)
}

/** Sanitises the `pdfs` array sent by the admin before it reaches D1. */
const normalizePdfRows = (pdfs) => {
  if (!Array.isArray(pdfs)) return []

  const seen = new Set()
  return pdfs
    .filter((pdf) => pdf && isPdfKey(pdf.key))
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
      pages: normalizePdfPageRows(pdf.pages),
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

const normalizeLaw = (law, { includePdfs = true } = {}) => {
  // Pull the storage-only fields out of the spread so public responses can
  // never leak a PDF file reference or an external download link.
  const { pdfs, pdfUrl, ...rest } = law

  return {
    ...rest,
    pdfHtml: rest.pdfHtml || '',
    category: law.category.name,
    subcategory: law.subcategories?.[0]?.name || '',
    subcategoryShortName: law.subcategoryShortName || '',
    subcategories: law.subcategories.map((subcategory) => subcategory.name),
    chapters: law.chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      content: chapter.content,
    })),
    // Stored files are an admin-side source only. Public responses deliberately
    // omit them so no PDF can be viewed or downloaded from the website. Only
    // the rendered page images (and their searchable text) are exposed.
    ...(includePdfs
      ? {
          pdfUrl: pdfUrl || '',
          pdfs: Array.isArray(pdfs)
            ? pdfs.map((pdf) => ({
                id: pdf.id,
                key: pdf.key,
                fileName: pdf.fileName,
                label: pdf.label || '',
                size: pdf.size || 0,
                pageCount: pdf.pageCount ?? null,
                url: `/admin/pdfs/${pdf.key}`,
                pages: Array.isArray(pdf.pages)
                  ? pdf.pages.map((page) => ({
                      id: page.id,
                      pageNumber: page.pageNumber,
                      key: page.key,
                      width: page.width || 0,
                      height: page.height || 0,
                      size: page.size || 0,
                      url: `/public/act-pages/${page.key}`,
                    }))
                  : [],
              }))
            : [],
        }
      : {
          // Keep the exact uploaded order: PDFs by sortOrder, each PDF's pages
          // by pageNumber. A global pageNumber sort would interleave pages when
          // several PDFs are attached to one act.
          pages: (Array.isArray(pdfs) ? pdfs : [])
            .flatMap((pdf) => Array.isArray(pdf.pages) ? pdf.pages : [])
            .map((page, index) => ({
              pageNumber: index + 1,
              key: page.key,
              imageUrl: `/public/act-pages/${page.key}`,
              width: page.width || 0,
              height: page.height || 0,
              text: page.text || '',
            })),
        }),
    status: toDisplayStatus(law.status),
  }
}

export const getAllLaws = async () => {
  const laws = await prisma.law.findMany({
    orderBy: { id: 'asc' },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' }, include: { pages: { orderBy: { pageNumber: 'asc' } } } },
    },
  })

  return laws.map(normalizeLaw)
}

/** Published-only listing for unauthenticated public callers. */
export const getPublicLaws = async () => {
  const laws = await prisma.law.findMany({
    where: { status: CONTENT_STATUS.PUBLISHED },
    orderBy: { id: 'asc' },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' }, include: { pages: { orderBy: { pageNumber: 'asc' } } } },
    },
  })

  return laws.map((law) => normalizeLaw(law, { includePdfs: false }))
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
      pdfs: { orderBy: { sortOrder: 'asc' }, include: { pages: { orderBy: { pageNumber: 'asc' } } } },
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
      pdfs: { orderBy: { sortOrder: 'asc' }, include: { pages: { orderBy: { pageNumber: 'asc' } } } },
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
    where: { slug, status: CONTENT_STATUS.PUBLISHED },
    include: {
      category: true,
      subcategories: { orderBy: { id: 'asc' } },
      chapters: { orderBy: { id: 'asc' } },
      pdfs: { orderBy: { sortOrder: 'asc' }, include: { pages: { orderBy: { pageNumber: 'asc' } } } },
    },
  })

  if (!law) {
    return null
  }

  return normalizeLaw(law, { includePdfs: false })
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
      pdfHtml: payload.pdfHtml ? sanitizeRichHtml(payload.pdfHtml) : null,
      subcategories: {
        create: legalSubcategories.map((name) => ({ name })),
      },
      chapters: {
        create: chapters.map((chapter) => ({
          title: chapter.title || 'Untitled chapter',
          content: sanitizeRichHtml(chapter.content || ''),
        })),
      },
      ...(legalPdfs.length
        ? {
            pdfs: {
              create: legalPdfs.map(({ pages, ...pdf }) => ({
                ...pdf,
                ...(pages.length ? { pages: { create: pages } } : {}),
              })),
            },
          }
        : {}),
    },
    include: {
      category: true,
      subcategories: true,
      chapters: true,
      pdfs: { orderBy: { sortOrder: 'asc' }, include: { pages: { orderBy: { pageNumber: 'asc' } } } },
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
      pdfHtml: payload.pdfHtml !== undefined ? (payload.pdfHtml ? sanitizeRichHtml(payload.pdfHtml) : null) : existing.pdfHtml,
    },
    include: {
      category: true,
      subcategories: true,
      chapters: true,
      pdfs: { orderBy: { sortOrder: 'asc' }, include: { pages: { orderBy: { pageNumber: 'asc' } } } },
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
        content: sanitizeRichHtml(chapter.content || ''),
      })),
    })
  }

  if (Array.isArray(payload.pdfs)) {
    const nextPdfs = normalizePdfRows(payload.pdfs)
    const previousPdfs = await prisma.lawPdf.findMany({
      where: { lawId: updated.id },
      include: { pages: true },
    })

    await prisma.lawPdf.deleteMany({ where: { lawId: updated.id } })
    for (const { pages, ...pdf } of nextPdfs) {
      await prisma.lawPdf.create({
        data: {
          ...pdf,
          lawId: updated.id,
          ...(pages.length ? { pages: { create: pages } } : {}),
        },
      })
    }

    // Drop stored files and page images detached during this save.
    const keep = new Set(nextPdfs.map((pdf) => pdf.key))
    const keepPages = new Set(nextPdfs.flatMap((pdf) => pdf.pages.map((page) => page.key)))
    const removedKeys = previousPdfs.flatMap((pdf) =>
      keep.has(pdf.key)
        ? pdf.pages.filter((page) => !keepPages.has(page.key)).map((page) => page.key)
        : [pdf.key, ...pdf.pages.map((page) => page.key)],
    )
    await Promise.all(removedKeys.map((key) => deletePdfByKey(key)))
  }

  return getLawById(updated.id)
}

export const deleteLaw = async (id) => {
  const numericId = Number(id)
  const existing = await prisma.law.findUnique({
    where: { id: numericId },
    include: { pdfs: { include: { pages: true } } },
  })

  await prisma.law.delete({ where: { id: numericId } })

  const keys = (existing?.pdfs || []).flatMap((pdf) => [
    pdf.key,
    ...pdf.pages.map((page) => page.key),
  ])
  await Promise.all(keys.map((key) => deletePdfByKey(key)))

  return true
}
