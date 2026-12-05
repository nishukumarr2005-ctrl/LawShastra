/**
 * Canonical content lifecycle and visibility semantics.
 *
 * Historically each service carried its own case-insensitive status checks
 * ("Published", "PUBLISHED", "Live", "Active", "Draft", ...). That made it easy
 * for a new endpoint to accidentally expose drafts or hide published content.
 *
 * This module is the single source of truth:
 *   - Database values are canonical upper-case enums.
 *   - Display values are the labels shown in the Admin UI.
 *   - Public visibility is always derived from these helpers.
 *
 * Laws, articles, pages and courses share CONTENT_STATUS. Categories use
 * CATEGORY_STATUS (LIVE instead of PUBLISHED). Banners use BANNER_STATUS.
 */

export const CONTENT_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  REVIEW: 'REVIEW',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
})

export const CATEGORY_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  LIVE: 'LIVE',
  ARCHIVED: 'ARCHIVED',
})

export const BANNER_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
})

const toToken = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')

const CONTENT_ALIASES = {
  draft: CONTENT_STATUS.DRAFT,
  unpublished: CONTENT_STATUS.DRAFT,
  inactive: CONTENT_STATUS.DRAFT,
  hidden: CONTENT_STATUS.DRAFT,
  review: CONTENT_STATUS.REVIEW,
  in_review: CONTENT_STATUS.REVIEW,
  pending: CONTENT_STATUS.REVIEW,
  published: CONTENT_STATUS.PUBLISHED,
  live: CONTENT_STATUS.PUBLISHED,
  active: CONTENT_STATUS.PUBLISHED,
  archived: CONTENT_STATUS.ARCHIVED,
  archive: CONTENT_STATUS.ARCHIVED,
}

const CATEGORY_ALIASES = {
  draft: CATEGORY_STATUS.DRAFT,
  unpublished: CATEGORY_STATUS.DRAFT,
  inactive: CATEGORY_STATUS.DRAFT,
  hidden: CATEGORY_STATUS.DRAFT,
  live: CATEGORY_STATUS.LIVE,
  published: CATEGORY_STATUS.LIVE,
  active: CATEGORY_STATUS.LIVE,
  enabled: CATEGORY_STATUS.LIVE,
  archived: CATEGORY_STATUS.ARCHIVED,
  archive: CATEGORY_STATUS.ARCHIVED,
}

const BANNER_ALIASES = {
  active: BANNER_STATUS.ACTIVE,
  published: BANNER_STATUS.ACTIVE,
  live: BANNER_STATUS.ACTIVE,
  enabled: BANNER_STATUS.ACTIVE,
  inactive: BANNER_STATUS.INACTIVE,
  disabled: BANNER_STATUS.INACTIVE,
  draft: BANNER_STATUS.INACTIVE,
  paused: BANNER_STATUS.INACTIVE,
}

export const normalizeContentStatus = (value, fallback = CONTENT_STATUS.DRAFT) =>
  CONTENT_ALIASES[toToken(value)] ?? fallback

export const normalizeCategoryStatus = (value, fallback = CATEGORY_STATUS.LIVE) =>
  CATEGORY_ALIASES[toToken(value)] ?? fallback

export const normalizeBannerStatus = (value, fallback = BANNER_STATUS.ACTIVE) =>
  BANNER_ALIASES[toToken(value)] ?? fallback

/** Database enum for a law/article/page/course status input. */
export const contentStatusToDb = (value) => normalizeContentStatus(value)
/** Admin UI label for a law/article/page/course status. */
export const contentStatusToDisplay = (value) => {
  const status = normalizeContentStatus(value)
  if (status === CONTENT_STATUS.PUBLISHED) return 'Published'
  if (status === CONTENT_STATUS.REVIEW) return 'Review'
  if (status === CONTENT_STATUS.ARCHIVED) return 'Archived'
  return 'Draft'
}

/** Database enum for a category status input. */
export const categoryStatusToDb = (value) => normalizeCategoryStatus(value)
/** Admin UI label for a category status. */
export const categoryStatusToDisplay = (value) => {
  const status = normalizeCategoryStatus(value)
  if (status === CATEGORY_STATUS.LIVE) return 'Live'
  if (status === CATEGORY_STATUS.ARCHIVED) return 'Archived'
  return 'Draft'
}

/** Database enum for a banner status input. */
export const bannerStatusToDb = (value) => normalizeBannerStatus(value)
/** Admin UI label for a banner status. */
export const bannerStatusToDisplay = (value) =>
  normalizeBannerStatus(value) === BANNER_STATUS.ACTIVE ? 'Active' : 'Inactive'

export const isPublishedStatus = (value) =>
  normalizeContentStatus(value) === CONTENT_STATUS.PUBLISHED

export const isLiveCategoryStatus = (value) =>
  normalizeCategoryStatus(value) === CATEGORY_STATUS.LIVE

export const isActiveBannerStatus = (value) =>
  normalizeBannerStatus(value) === BANNER_STATUS.ACTIVE

const toBoolean = (value, fallback = false) => {
  if (value === undefined || value === null) return fallback
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const token = toToken(value)
  if (['true', '1', 'yes', 'live', 'published', 'active', 'enabled'].includes(token)) return true
  if (['false', '0', 'no', 'draft', 'hidden', 'inactive', 'disabled'].includes(token)) return false
  return fallback
}

/** Website visibility flag. Missing values default to visible. */
export const isVisibleOnWebsite = (value, fallback = true) => toBoolean(value, fallback)

const toDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * A banner is public when it is active and the current time falls inside its
 * optional scheduling window. This is the single implementation used by both
 * the public CMS response and any future preview surfaces.
 */
export const isBannerVisible = (banner, at = new Date()) => {
  if (!isActiveBannerStatus(banner?.status)) return false
  const start = toDate(banner?.startAt)
  const end = toDate(banner?.endAt)
  if (start && at < start) return false
  if (end && at > end) return false
  return true
}

/** Public visibility for a law/article/page/course record. */
export const isPublishedRecord = (record) =>
  isPublishedStatus(record?.status) && isVisibleOnWebsite(record?.showOnWebsite, true)
