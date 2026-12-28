import { prisma } from '../config/database.js'
import {
  CATEGORY_STATUS,
  CONTENT_STATUS,
  categoryStatusToDb,
  categoryStatusToDisplay,
} from '../config/contentStatus.js'

const slugify = (value = '') =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'category'

const toBool = (value, fallback = false) => {
  if (value === undefined || value === null) return fallback
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const v = String(value).toLowerCase().trim()
  if (['true', '1', 'yes'].includes(v)) return true
  if (['false', '0', 'no'].includes(v)) return false
  return fallback
}
const toInt = (value, fallback = 0) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : fallback
}
const asText = (value, fallback = '') => (value === undefined || value === null ? fallback : String(value))

const normalizeStatus = categoryStatusToDisplay
const toDbStatus = categoryStatusToDb

function serializeCategory(category) {
  return {
    ...category,
    count: category._count?.laws ?? category.count ?? 0,
    status: normalizeStatus(category.status),
    icon: category.icon ?? null,
    image: category.image ?? null,
    accentColor: category.accentColor ?? null,
    displayOrder: toInt(category.displayOrder, 0),
    featured: toBool(category.featured, false),
    showOnWebsite: toBool(category.showOnWebsite, true),
    seoTitle: category.seoTitle ?? null,
    seoDescription: category.seoDescription ?? null,
    parentId: category.parentId ?? null,
  }
}

export const getAllCategories = async () => {
  const categories = await prisma.category.findMany({
    orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    include: { _count: { select: { laws: true } } },
  })
  return categories.map(serializeCategory)
}

export const getCategoryById = async (id) => {
  const category = await prisma.category.findUnique({
    where: { id: Number(id) },
    include: {
      _count: { select: { laws: true } },
      laws: {
        include: { category: true, subcategories: true, chapters: true },
      },
    },
  })
  return category ? serializeCategory(category) : null
}

/** Published/live-only lookup for unauthenticated public callers. */
export const getPublicCategoryById = async (id) => {
  const category = await prisma.category.findFirst({
    where: { id: Number(id), status: CATEGORY_STATUS.LIVE, showOnWebsite: true },
    include: {
      _count: { select: { laws: true } },
      laws: {
        where: { status: CONTENT_STATUS.PUBLISHED },
        include: { category: true, subcategories: true, chapters: true },
      },
    },
  })
  return category ? serializeCategory(category) : null
}

export const createCategory = async (payload = {}) => {
  const name = asText(payload.name, 'New Category').trim() || 'New Category'
  const slug = slugify(payload.slug || name)
  const category = await prisma.category.create({
    data: {
      name,
      slug,
      description: asText(payload.description, `${name} legal resource library`),
      status: toDbStatus(payload.status),
      icon: asText(payload.icon, '') || null,
      image: asText(payload.image, '') || null,
      accentColor: asText(payload.accentColor, '') || null,
      displayOrder: toInt(payload.displayOrder, 0),
      featured: toBool(payload.featured, false),
      showOnWebsite: toBool(payload.showOnWebsite, true),
      seoTitle: asText(payload.seoTitle, '') || null,
      seoDescription: asText(payload.seoDescription, '') || null,
      parentId: payload.parentId === null || payload.parentId === undefined || payload.parentId === '' ? null : toInt(payload.parentId, 0),
    },
    include: { _count: { select: { laws: true } } },
  })
  return serializeCategory(category)
}

export const updateCategory = async (id, payload = {}) => {
  const existing = await prisma.category.findUnique({ where: { id: Number(id) } })
  if (!existing) return null

  const data = {}
  if (payload.name !== undefined) data.name = asText(payload.name).trim() || existing.name
  if (payload.slug !== undefined || payload.name !== undefined) data.slug = slugify(payload.slug || payload.name || existing.slug)
  if (payload.description !== undefined) data.description = asText(payload.description)
  if (payload.status !== undefined) data.status = toDbStatus(payload.status)
  if (payload.icon !== undefined) data.icon = asText(payload.icon, '') || null
  if (payload.image !== undefined) data.image = asText(payload.image, '') || null
  if (payload.accentColor !== undefined) data.accentColor = asText(payload.accentColor, '') || null
  if (payload.displayOrder !== undefined) data.displayOrder = toInt(payload.displayOrder, 0)
  if (payload.featured !== undefined) data.featured = toBool(payload.featured)
  if (payload.showOnWebsite !== undefined) data.showOnWebsite = toBool(payload.showOnWebsite)
  if (payload.seoTitle !== undefined) data.seoTitle = asText(payload.seoTitle, '') || null
  if (payload.seoDescription !== undefined) data.seoDescription = asText(payload.seoDescription, '') || null
  if (payload.parentId !== undefined) data.parentId = payload.parentId === null || payload.parentId === '' ? null : toInt(payload.parentId, 0)

  const category = await prisma.category.update({
    where: { id: Number(id) },
    data,
    include: { _count: { select: { laws: true } } },
  })
  return serializeCategory(category)
}

export const deleteCategory = async (id) => {
  const catId = Number(id)
  const lawCount = await prisma.law.count({ where: { categoryId: catId } })
  if (lawCount > 0) {
    throw new Error('Cannot delete category containing published content. Reassign content or archive category instead.')
  }
  const existing = await prisma.category.findUnique({ where: { id: catId } })
  if (!existing) return false
  await prisma.category.delete({ where: { id: catId } })
  return true
}

export const getPublicCategories = async () => {
  const all = await getAllCategories()
  return all
    .filter((cat) => cat.status === 'Live' && cat.showOnWebsite !== false)
    .sort((a, b) => (toInt(a.displayOrder, 0) - toInt(b.displayOrder, 0)) || a.name.localeCompare(b.name))
    .map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      icon: cat.icon || '⚖',
      image: cat.image || null,
      accentColor: cat.accentColor || null,
      displayOrder: toInt(cat.displayOrder, 0),
      featured: !!cat.featured,
      showOnWebsite: cat.showOnWebsite !== false,
      seoTitle: cat.seoTitle || null,
      seoDescription: cat.seoDescription || null,
      count: cat.count || 0,
      status: 'Live',
    }))
}
