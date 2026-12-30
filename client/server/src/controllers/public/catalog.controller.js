import { sendSuccess, sendError } from '../../utils/response.js'
import { getPublicCategories } from '../../services/category.service.js'
import { getPublicLawBySlug, getPublicLaws, incrementLawViews } from '../../services/law.service.js'
import { listMenus } from '../../services/menu.service.js'
import { cms } from '../../services/admin/cms.service.js'
import { getSiteSettings } from '../../services/site.service.js'

const toSlug = (v = '') =>
  String(v)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const isPublished = (v) => String(v || '').toLowerCase() === 'published'

export const getPublicCatalog = async (req, res, next) => {
  try {
    const [categoriesRaw, lawsRaw, subcategoriesRaw] = await Promise.all([
      getPublicCategories(),
      getPublicLaws(),
      cms.list('subcategories').catch(() => []),
    ])

    const categories = (categoriesRaw || [])
      .filter((c) => (c.status === 'Live' || c.status === 'LIVE') && c.showOnWebsite !== false)
      .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0) || String(a.name).localeCompare(String(b.name)))
      .map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug || toSlug(c.name),
        description: c.description || '',
        icon: c.icon || '⚖',
        image: c.image || null,
        accentColor: c.accentColor || null,
        displayOrder: Number(c.displayOrder) || 0,
        featured: !!c.featured,
        showOnWebsite: c.showOnWebsite !== false,
        seoTitle: c.seoTitle || null,
        seoDescription: c.seoDescription || null,
        count: c.count ?? c._count?.laws ?? 0,
        status: 'Live',
      }))

    const subcategories = (subcategoriesRaw || [])
      .filter((s) => isPublished(s.status))
      .map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug || toSlug(s.name),
        categoryId: Number(s.categoryId) || 0,
        status: s.status,
      }))

    const laws = (lawsRaw || [])
      .filter((l) => isPublished(l.status))
      .map((l) => ({
        id: l.id,
        title: l.title,
        slug: l.slug || toSlug(l.title),
        category: l.category || '',
        subcategories: Array.isArray(l.subcategories) ? l.subcategories : [],
        jurisdiction: l.jurisdiction || 'India',
        summary: l.summary || '',
        status: l.status,
        views: Number(l.views) || 0,
      }))

    return sendSuccess(res, 'Public catalog fetched', { categories, subcategories, laws })
  } catch (error) {
    return next(error)
  }
}

/**
 * Published bare acts for the public website. Always returns rendered page
 * images without any PDF reference, even when an admin token is attached.
 */
export const getPublicLawList = async (req, res, next) => {
  try {
    const laws = await getPublicLaws()
    return sendSuccess(res, 'Public laws fetched', laws)
  } catch (error) {
    return next(error)
  }
}

export const getPublicLawDetail = async (req, res, next) => {
  try {
    const law = await getPublicLawBySlug(req.params.slug)
    if (!law) return sendError(res, 'Law not found', [], 404)
    return sendSuccess(res, 'Public law fetched', law)
  } catch (error) {
    return next(error)
  }
}

export const getPublicCms = async (req, res, next) => {
  try {
    const [cmsData, menus, settings] = await Promise.all([
      cms.getPublicCmsData(),
      listMenus({ onlyVisible: true }).catch(() => []),
      getSiteSettings(),
    ])

    const publicData = {
      settings: {
        siteName: settings.siteName,
        tagline: settings.tagline,
        supportEmail: settings.supportEmail,
        contactPhone: settings.contactPhone,
        maintenanceMode: settings.maintenanceMode,
        defaultTheme: settings.defaultTheme,
        footer: settings.footer,
        logoUrl: settings.logoUrl,
        faviconUrl: settings.faviconUrl,
        address: settings.address,
        analyticsId: settings.analyticsId,
        maintenanceMessage: settings.maintenanceMessage,
        defaultCtaLabel: settings.defaultCtaLabel,
        defaultCtaPath: settings.defaultCtaPath,
      },
      footer: settings.footer,
      homepageBlocks: cmsData.homepageBlocks,
      banners: cmsData.banners,
      menus,
      pages: cmsData.pages,
      articles: cmsData.articles,
      seoEntries: cmsData.seoEntries,
    }

    return sendSuccess(res, 'Public CMS fetched', publicData)
  } catch (error) {
    return next(error)
  }
}

export const getPublicPageBySlug = async (req, res, next) => {
  try {
    const pages = await cms.list('pages')
    const page = pages.find((p) => p.slug === req.params.slug && isPublished(p.status))
    if (!page) return sendError(res, 'Page not found', [], 404)
    return sendSuccess(res, 'Public page fetched', { id: page.id, title: page.title, slug: page.slug, status: page.status, template: page.template, content: page.content, updatedAt: page.updatedAt })
  } catch (error) {
    return next(error)
  }
}

export const getPublicArticles = async (req, res, next) => {
  try {
    const articles = await cms.list('articles')
    const data = articles.filter((a) => isPublished(a.status)).map(({ id, title, slug, categoryId, excerpt, content, status, author, tags, views, updatedAt }) => ({ id, title, slug, categoryId, excerpt, content, status, author, tags, views: Number(views) || 0, updatedAt }))
    return sendSuccess(res, 'Public articles fetched', data)
  } catch (error) {
    return next(error)
  }
}

export const getPublicArticleBySlug = async (req, res, next) => {
  try {
    const articles = await cms.list('articles')
    const article = articles.find((a) => a.slug === req.params.slug && isPublished(a.status))
    if (!article) return sendError(res, 'Article not found', [], 404)
    const { id, title, slug, categoryId, excerpt, content, status, author, tags, views, updatedAt } = article
    return sendSuccess(res, 'Public article fetched', { id, title, slug, categoryId, excerpt, content, status, author, tags, views: Number(views) || 0, updatedAt })
  } catch (error) {
    return next(error)
  }
}

/**
 * Record a page view for a bare act. The client guards against repeat views in
 * the same browser session/day, so this endpoint simply increments the counter.
 */
export const recordLawView = async (req, res, next) => {
  try {
    const views = await incrementLawViews(req.params.slug)
    if (views === null) return sendError(res, 'Law not found', [], 404)
    return sendSuccess(res, 'Law view recorded', { views })
  } catch (error) {
    return next(error)
  }
}

/** Record a page view for a published article. */
export const recordArticleView = async (req, res, next) => {
  try {
    const views = await cms.incrementArticleViews(req.params.slug)
    if (views === null) return sendError(res, 'Article not found', [], 404)
    return sendSuccess(res, 'Article view recorded', { views })
  } catch (error) {
    return next(error)
  }
}
