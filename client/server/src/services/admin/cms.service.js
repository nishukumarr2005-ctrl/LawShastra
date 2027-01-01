import { prisma } from '../../config/database.js'
import { sanitizeRichHtml } from '../../utils/sanitize.js'
import {
  isBannerVisible,
  isPublishedStatus,
} from '../../config/contentStatus.js'

export { isBannerVisible }

const uid = () => Date.now() + Math.floor(Math.random() * 1000)
const now = () => new Date()
const nowIso = () => now().toISOString()

export const slugify = (value = '') =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')

const parseJson = (value, fallback) => {
  if (value === null || value === undefined || value === '') return fallback
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const toJson = (value, fallback) => JSON.stringify(value ?? fallback)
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
const toDate = (value) => {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}
const asText = (value, fallback = '') => (value === undefined || value === null ? fallback : String(value))

const COLLECTIONS = {
  subcategories: {
    model: 'cmsSubcategory',
    orderBy: [{ id: 'desc' }],
    defaults: () => [
      { name: 'Fundamental Rights', slug: 'fundamental-rights', categoryId: 1, status: 'Published' },
      { name: 'Directive Principles', slug: 'directive-principles', categoryId: 1, status: 'Published' },
      { name: 'Bail and Procedure', slug: 'bail-and-procedure', categoryId: 2, status: 'Published' },
    ],
    normalizeCreate: (b = {}) => ({
      name: asText(b.name, 'Untitled'),
      slug: asText(b.slug, '') || slugify(b.name || 'untitled'),
      categoryId: b.categoryId === null || b.categoryId === undefined || b.categoryId === '' ? null : toInt(b.categoryId, 0),
      status: asText(b.status, 'Draft'),
    }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.name !== undefined) data.name = asText(b.name)
      if (b.slug !== undefined || b.name !== undefined) data.slug = asText(b.slug, '') || slugify(b.name || b.slug || 'untitled')
      if (b.categoryId !== undefined) data.categoryId = b.categoryId === null || b.categoryId === '' ? null : toInt(b.categoryId, 0)
      if (b.status !== undefined) data.status = asText(b.status)
      return data
    },
    serialize: (row) => row,
  },
  articles: {
    model: 'article',
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    defaults: () => [
      { title: 'Understanding Article 21: Right to Life and Personal Liberty', slug: 'understanding-article-21', categoryId: 1, excerpt: 'A practical guide to the scope, interpretation, and landmark jurisprudence around Article 21.', content: '<p>Article 21 protects life and personal liberty except according to procedure established by law. Courts have expanded its scope through landmark decisions.</p>', status: 'Published', author: 'LexQuora Editorial', tags: toJson(['constitution', 'fundamental-rights']), updatedAt: now() },
      { title: 'Bail Principles Under Indian Criminal Law', slug: 'bail-principles-indian-criminal-law', categoryId: 2, excerpt: 'Key considerations courts evaluate when granting regular or anticipatory bail.', content: '<p>Bail decisions balance personal liberty, the seriousness of allegations, flight risk, and the integrity of investigation.</p>', status: 'Published', author: 'Legal Desk', tags: toJson(['criminal-law', 'bail']), updatedAt: now() },
      { title: 'How to Read a Bare Act Effectively', slug: 'how-to-read-a-bare-act', categoryId: null, excerpt: 'A student-friendly method for navigating sections, provisos, and definitions.', content: '<p>Start with definitions, identify the operative section, read provisos carefully, and trace related rules or amendments.</p>', status: 'Published', author: 'LexQuora Academy', tags: toJson(['study-skills', 'bare-acts']), updatedAt: now() },
    ],
    normalizeCreate: (b = {}) => ({
      title: asText(b.title, 'Untitled'),
      slug: asText(b.slug, '') || slugify(b.title || 'untitled'),
      categoryId: b.categoryId === null || b.categoryId === undefined || b.categoryId === '' ? null : toInt(b.categoryId, 0),
      excerpt: asText(b.excerpt, ''),
      content: asText(b.content, ''),
      status: asText(b.status, 'Draft'),
      author: asText(b.author, 'Admin'),
      tags: toJson(Array.isArray(b.tags) ? b.tags.map(String) : parseJson(b.tags, []), []),
      updatedAt: now(),
    }),
    normalizeUpdate: (b = {}) => {
      const data = { updatedAt: now() }
      if (b.title !== undefined) data.title = asText(b.title)
      if (b.slug !== undefined || b.title !== undefined) data.slug = asText(b.slug, '') || slugify(b.title || b.slug || 'untitled')
      if (b.categoryId !== undefined) data.categoryId = b.categoryId === null || b.categoryId === '' ? null : toInt(b.categoryId, 0)
      if (b.excerpt !== undefined) data.excerpt = asText(b.excerpt)
      if (b.content !== undefined) data.content = sanitizeRichHtml(asText(b.content))
      if (b.status !== undefined) data.status = asText(b.status)
      if (b.author !== undefined) data.author = asText(b.author)
      if (b.tags !== undefined) data.tags = toJson(Array.isArray(b.tags) ? b.tags.map(String) : parseJson(b.tags, []), [])
      return data
    },
    serialize: (row) => ({ ...row, tags: parseJson(row.tags, []) }),
  },
  pages: {
    model: 'page',
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    defaults: () => [
      { title: 'About LexQuora', slug: 'about', status: 'Published', template: 'Standard', content: '<p>LexQuora is a structured legal knowledge platform for students, researchers, and practitioners. We organize bare acts, categories, and legal resources in a clear, accessible format.</p>', updatedAt: now() },
      { title: 'Contact', slug: 'contact', status: 'Published', template: 'Contact', content: '<p>For support, partnerships, or corrections, email us at support@lexquora.in.</p>', updatedAt: now() },
      { title: 'Privacy Policy', slug: 'privacy-policy', status: 'Published', template: 'Legal', content: '<p>We collect only the information needed to operate LexQuora and improve the learning experience. We do not sell personal data.</p>', updatedAt: now() },
      { title: 'Terms of Use', slug: 'terms-of-use', status: 'Published', template: 'Legal', content: '<p>By using LexQuora, you agree to use content for lawful informational purposes. Legal content is provided for education and reference, not as legal advice.</p>', updatedAt: now() },
      { title: 'Disclaimer', slug: 'disclaimer', status: 'Published', template: 'Legal', content: '<p>LexQuora content is for informational purposes only. Always verify statutory text from official sources and consult a qualified legal professional for advice.</p>', updatedAt: now() },
    ],
    normalizeCreate: (b = {}) => ({
      title: asText(b.title, 'Untitled'),
      slug: asText(b.slug, '') || slugify(b.title || 'untitled'),
      status: asText(b.status, 'Draft'),
      template: asText(b.template, 'Standard'),
      content: asText(b.content, ''),
      updatedAt: now(),
    }),
    normalizeUpdate: (b = {}) => {
      const data = { updatedAt: now() }
      if (b.title !== undefined) data.title = asText(b.title)
      if (b.slug !== undefined || b.title !== undefined) data.slug = asText(b.slug, '') || slugify(b.title || b.slug || 'untitled')
      if (b.status !== undefined) data.status = asText(b.status)
      if (b.template !== undefined) data.template = asText(b.template)
      if (b.content !== undefined) data.content = sanitizeRichHtml(asText(b.content))
      return data
    },
    serialize: (row) => row,
  },
  media: {
    model: 'media',
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    defaults: () => [
      { name: 'lexquora-hero.jpg', type: 'Image', url: '/uploads/lexquora-hero.jpg', size: '420 KB', updatedAt: now() },
      { name: 'constitution-guide.pdf', type: 'Document', url: '/uploads/constitution-guide.pdf', size: '2.1 MB', updatedAt: now() },
    ],
    normalizeCreate: (b = {}) => ({
      name: asText(b.name, 'file'),
      type: asText(b.type, 'Document'),
      url: asText(b.url, '') || `/uploads/${slugify(b.name || 'file')}`,
      size: asText(b.size, '—'),
      updatedAt: now(),
    }),
    normalizeUpdate: (b = {}) => {
      const data = { updatedAt: now() }
      if (b.name !== undefined) data.name = asText(b.name)
      if (b.type !== undefined) data.type = asText(b.type)
      if (b.url !== undefined) data.url = asText(b.url)
      if (b.size !== undefined) data.size = asText(b.size)
      return data
    },
    serialize: (row) => row,
  },
  tags: {
    model: 'tag',
    orderBy: [{ id: 'desc' }],
    defaults: () => [
      { name: 'constitution', slug: 'constitution', usage: 14 },
      { name: 'criminal-law', slug: 'criminal-law', usage: 9 },
      { name: 'bare-acts', slug: 'bare-acts', usage: 11 },
    ],
    normalizeCreate: (b = {}) => ({
      name: asText(b.name, 'tag'),
      slug: asText(b.slug, '') || slugify(b.name || 'tag'),
      usage: toInt(b.usage, 0),
    }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.name !== undefined) data.name = asText(b.name)
      if (b.slug !== undefined || b.name !== undefined) data.slug = asText(b.slug, '') || slugify(b.name || b.slug || 'tag')
      if (b.usage !== undefined) data.usage = toInt(b.usage, 0)
      return data
    },
    serialize: (row) => row,
  },
  homepageBlocks: {
    model: 'homepageBlock',
    orderBy: [{ order: 'asc' }, { id: 'asc' }],
    defaults: () => [
      { title: 'Hero Section', type: 'Hero', enabled: true, order: 1, content: toJson({ eyebrow: 'Legal knowledge, structured', heading: 'Understand Indian law with clarity.', subheading: 'Explore bare acts, categories, and curated resources built for students, researchers, and practitioners.', primaryCtaLabel: 'Explore Bare Acts', primaryCtaPath: '/bare-acts', secondaryCtaLabel: 'Read Articles', secondaryCtaPath: '/articles', image: '', imageAlt: 'LexQuora legal knowledge platform' }, {}) },
      { title: 'Categories', type: 'Categories', enabled: true, order: 2, content: toJson({ eyebrow: 'Browse by domain', heading: 'Find the area of law you need.', subheading: 'Organized categories help you move from broad domains to specific acts and resources.' }, {}) },
      { title: 'Featured Content', type: 'Featured', enabled: true, order: 3, content: toJson({ eyebrow: 'Featured', heading: 'Start with essential legal resources.', subheading: 'Curated acts and guides selected for clarity and practical relevance.', items: [] }, {}) },
      { title: 'Why LexQuora', type: 'Why', enabled: true, order: 4, content: toJson({ eyebrow: 'Why LexQuora', heading: 'Built for serious legal learning.', subheading: 'Clean structure, reliable references, and a focused reading experience.', items: [{ title: 'Structured Content', description: 'Acts and resources organized by domain and topic.' }, { title: 'Reliable References', description: 'Clear source-oriented presentation for legal study.' }, { title: 'Focused Experience', description: 'Designed for reading, research, and revision.' }] }, {}) },
      { title: 'Instructors / Experts', type: 'Instructors', enabled: true, order: 5, content: toJson({ eyebrow: 'Guided by expertise', heading: 'Learn with confidence.', subheading: 'Content shaped by legal educators and practitioners.', items: [] }, {}) },
      { title: 'Testimonials', type: 'Testimonials', enabled: true, order: 6, content: toJson({ eyebrow: 'Trusted by learners', heading: 'What users say.', subheading: 'Feedback from students and professionals using LexQuora.', items: [{ quote: 'LexQuora makes it easy to find and understand bare acts.', author: 'Law Student' }, { quote: 'A clean reference for quick legal research.', author: 'Legal Researcher' }] }, {}) },
      { title: 'Call To Action', type: 'CTA', enabled: true, order: 7, content: toJson({ eyebrow: 'Start exploring', heading: 'Build your legal understanding today.', subheading: 'Browse categories, read articles, and access structured legal resources.', ctaLabel: 'Browse Categories', ctaPath: '/bare-acts' }, {}) },
    ],
    normalizeCreate: (b = {}) => ({
      title: asText(b.title, 'Block'),
      type: asText(b.type, 'Custom'),
      enabled: toBool(b.enabled, true),
      order: toInt(b.order, 0),
      content: b.content === undefined ? null : toJson(typeof b.content === 'string' ? parseJson(b.content, b.content) : b.content, {}),
    }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.title !== undefined) data.title = asText(b.title)
      if (b.type !== undefined) data.type = asText(b.type)
      if (b.enabled !== undefined) data.enabled = toBool(b.enabled)
      if (b.order !== undefined) data.order = toInt(b.order, 0)
      if (b.content !== undefined) data.content = b.content === null ? null : toJson(typeof b.content === 'string' ? parseJson(b.content, b.content) : b.content, {})
      return data
    },
    serialize: (row) => ({ ...row, content: parseJson(row.content, null) }),
  },
  banners: {
    model: 'banner',
    orderBy: [{ order: 'asc' }, { id: 'desc' }],
    defaults: () => [
      { title: 'Explore New Legal Explainers', location: 'Homepage Top', status: 'Active', link: '/articles', image: '', content: toJson({ subtitle: 'Fresh guides on constitutional and criminal law.', ctaLabel: 'Read Now', ctaPath: '/articles', theme: 'brand', imageAlt: 'Legal explainer banner' }, {}), order: 1, startAt: null, endAt: null, deviceTarget: 'All' },
    ],
    normalizeCreate: (b = {}) => ({
      title: asText(b.title, 'Banner'),
      location: asText(b.location, 'Homepage'),
      status: asText(b.status, 'Active'),
      link: b.link === undefined || b.link === null ? '' : asText(b.link),
      image: b.image === undefined || b.image === null ? '' : asText(b.image),
      content: b.content === undefined ? null : toJson(typeof b.content === 'string' ? parseJson(b.content, b.content) : b.content, {}),
      order: toInt(b.order, 0),
      startAt: toDate(b.startAt),
      endAt: toDate(b.endAt),
      deviceTarget: asText(b.deviceTarget, 'All'),
    }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.title !== undefined) data.title = asText(b.title)
      if (b.location !== undefined) data.location = asText(b.location)
      if (b.status !== undefined) data.status = asText(b.status)
      if (b.link !== undefined) data.link = b.link === null ? '' : asText(b.link)
      if (b.image !== undefined) data.image = b.image === null ? '' : asText(b.image)
      if (b.content !== undefined) data.content = b.content === null ? null : toJson(typeof b.content === 'string' ? parseJson(b.content, b.content) : b.content, {})
      if (b.order !== undefined) data.order = toInt(b.order, 0)
      if (b.startAt !== undefined) data.startAt = toDate(b.startAt)
      if (b.endAt !== undefined) data.endAt = toDate(b.endAt)
      if (b.deviceTarget !== undefined) data.deviceTarget = asText(b.deviceTarget, 'All')
      return data
    },
    serialize: (row) => ({ ...row, content: parseJson(row.content, null) }),
  },
  visibilityRules: {
    model: 'visibilityRule',
    orderBy: [{ id: 'desc' }],
    defaults: () => [
      { component: 'Homepage Hero', desktop: true, tablet: true, mobile: true, note: 'Primary entry point' },
      { component: 'Sidebar Promo', desktop: true, tablet: false, mobile: false, note: 'Desktop only' },
      { component: 'Sticky CTA', desktop: false, tablet: true, mobile: true, note: 'Touch devices' },
    ],
    normalizeCreate: (b = {}) => ({ component: asText(b.component, 'Component'), desktop: toBool(b.desktop, true), tablet: toBool(b.tablet, true), mobile: toBool(b.mobile, true), note: asText(b.note, '') }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.component !== undefined) data.component = asText(b.component)
      if (b.desktop !== undefined) data.desktop = toBool(b.desktop)
      if (b.tablet !== undefined) data.tablet = toBool(b.tablet)
      if (b.mobile !== undefined) data.mobile = toBool(b.mobile)
      if (b.note !== undefined) data.note = asText(b.note)
      return data
    },
    serialize: (row) => row,
  },
  seoEntries: {
    model: 'seoEntry',
    orderBy: [{ id: 'desc' }],
    defaults: () => [
      { path: '/', title: 'LexQuora - Structured Legal Knowledge for India', description: 'Explore bare acts, legal categories, and curated resources for Indian law.', noindex: false, image: '', canonicalUrl: '/', nofollow: false },
      { path: '/bare-acts', title: 'Bare Acts | LexQuora', description: 'Browse organized legal categories and discover relevant acts and resources.', noindex: false, image: '', canonicalUrl: '/bare-acts', nofollow: false },
      { path: '/articles', title: 'Legal Articles | LexQuora', description: 'Read practical legal explainers, guides, and updates.', noindex: false, image: '', canonicalUrl: '/articles', nofollow: false },
    ],
    normalizeCreate: (b = {}) => ({ path: asText(b.path, '/'), title: asText(b.title, ''), description: asText(b.description, ''), noindex: toBool(b.noindex, false), image: asText(b.image, ''), canonicalUrl: asText(b.canonicalUrl, ''), nofollow: toBool(b.nofollow, false) }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.path !== undefined) data.path = asText(b.path)
      if (b.title !== undefined) data.title = asText(b.title)
      if (b.description !== undefined) data.description = asText(b.description)
      if (b.noindex !== undefined) data.noindex = toBool(b.noindex)
      if (b.image !== undefined) data.image = asText(b.image)
      if (b.canonicalUrl !== undefined) data.canonicalUrl = asText(b.canonicalUrl)
      if (b.nofollow !== undefined) data.nofollow = toBool(b.nofollow)
      return data
    },
    serialize: (row) => row,
  },
  roles: {
    model: 'adminRole',
    orderBy: [{ id: 'asc' }],
    defaults: () => [
      { name: 'SUPER_ADMIN', description: 'Full system access', permissions: toJson(['*'], []) },
      { name: 'ADMIN', description: 'Administrative access', permissions: toJson(['categories.read','categories.create','categories.update','categories.delete','articles.read','articles.create','articles.update','articles.publish','articles.delete','media.upload','media.delete','users.read','settings.manage','features.manage','audit.read'], []) },
      { name: 'EDITOR', description: 'Manage content and media', permissions: toJson(['categories.read','categories.create','categories.update','articles.read','articles.create','articles.update','media.upload'], []) },
      { name: 'VIEWER', description: 'Read-only access', permissions: toJson(['categories.read','articles.read','audit.read'], []) },
    ],
    normalizeCreate: (b = {}) => ({ name: asText(b.name, 'ROLE'), description: asText(b.description, ''), permissions: toJson(Array.isArray(b.permissions) ? b.permissions : parseJson(b.permissions, []), []) }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.name !== undefined) data.name = asText(b.name)
      if (b.description !== undefined) data.description = asText(b.description)
      if (b.permissions !== undefined) data.permissions = toJson(Array.isArray(b.permissions) ? b.permissions : parseJson(b.permissions, []), [])
      return data
    },
    serialize: (row) => ({ ...row, permissions: parseJson(row.permissions, []) }),
  },
  featureFlags: {
    model: 'featureFlag',
    orderBy: [{ id: 'desc' }],
    defaults: () => [
      { key: 'new-homepage', label: 'New Homepage', enabled: true, description: 'Enable redesigned homepage layout' },
      { key: 'ai-summaries', label: 'AI Summaries', enabled: false, description: 'Show AI-generated act summaries' },
    ],
    normalizeCreate: (b = {}) => ({ key: asText(b.key, '') || slugify(b.label || 'flag'), label: asText(b.label, 'Flag'), enabled: toBool(b.enabled, false), description: asText(b.description, '') }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.key !== undefined) data.key = asText(b.key)
      if (b.label !== undefined) data.label = asText(b.label)
      if (b.enabled !== undefined) data.enabled = toBool(b.enabled)
      if (b.description !== undefined) data.description = asText(b.description)
      return data
    },
    serialize: (row) => row,
  },
  activityLogs: {
    model: 'adminActivityLog',
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    defaults: () => [],
    normalizeCreate: (b = {}) => ({ actor: asText(b.actor, 'Admin'), action: asText(b.action, 'Action'), target: asText(b.target, ''), level: asText(b.level, 'info'), createdAt: toDate(b.createdAt) || now() }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.actor !== undefined) data.actor = asText(b.actor)
      if (b.action !== undefined) data.action = asText(b.action)
      if (b.target !== undefined) data.target = asText(b.target)
      if (b.level !== undefined) data.level = asText(b.level)
      if (b.createdAt !== undefined) data.createdAt = toDate(b.createdAt) || now()
      return data
    },
    serialize: (row) => row,
  },
  notifications: {
    model: 'notification',
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    defaults: () => [
      { title: 'Review pending', message: 'New article draft is awaiting editorial review.', channel: 'In-App', read: false, createdAt: now() },
    ],
    normalizeCreate: (b = {}) => ({ title: asText(b.title, 'Notification'), message: asText(b.message, ''), channel: asText(b.channel, 'In-App'), read: toBool(b.read, false), createdAt: toDate(b.createdAt) || now() }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.title !== undefined) data.title = asText(b.title)
      if (b.message !== undefined) data.message = asText(b.message)
      if (b.channel !== undefined) data.channel = asText(b.channel)
      if (b.read !== undefined) data.read = toBool(b.read)
      if (b.createdAt !== undefined) data.createdAt = toDate(b.createdAt) || now()
      return data
    },
    serialize: (row) => row,
  },
  backups: {
    model: 'backup',
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    defaults: () => [
      { label: 'Initial backup', size: '128 MB', status: 'Completed', createdAt: now() },
    ],
    normalizeCreate: (b = {}) => ({ label: asText(b.label, 'Backup'), size: asText(b.size, ''), status: asText(b.status, 'Completed'), createdAt: toDate(b.createdAt) || now() }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.label !== undefined) data.label = asText(b.label)
      if (b.size !== undefined) data.size = asText(b.size)
      if (b.status !== undefined) data.status = asText(b.status)
      if (b.createdAt !== undefined) data.createdAt = toDate(b.createdAt) || now()
      return data
    },
    serialize: (row) => row,
  },
  maintenance: {
    model: 'maintenanceTask',
    orderBy: [{ id: 'asc' }],
    defaults: () => [
      { name: 'Database cleanup', schedule: 'Daily 02:00', lastRun: now(), enabled: true },
      { name: 'Search reindex', schedule: 'Weekly Sun 03:00', lastRun: now(), enabled: false },
    ],
    normalizeCreate: (b = {}) => ({ name: asText(b.name, 'Task'), schedule: asText(b.schedule, ''), lastRun: toDate(b.lastRun), enabled: toBool(b.enabled, false) }),
    normalizeUpdate: (b = {}) => {
      const data = {}
      if (b.name !== undefined) data.name = asText(b.name)
      if (b.schedule !== undefined) data.schedule = asText(b.schedule)
      if (b.lastRun !== undefined) data.lastRun = toDate(b.lastRun)
      if (b.enabled !== undefined) data.enabled = toBool(b.enabled)
      return data
    },
    serialize: (row) => row,
  },
}

const seeded = new Set()
async function ensureSeed(key) {
  const cfg = COLLECTIONS[key]
  if (!cfg || seeded.has(key)) return
  if (key === 'activityLogs') { seeded.add(key); return }
  const delegate = prisma[cfg.model]
  try {
    const count = await delegate.count()
    if (count === 0) {
      const defaults = cfg.defaults()
      if (defaults.length) await delegate.createMany({ data: defaults })
    }
    seeded.add(key)
  } catch (error) {
    // Do not block requests on seed race/failure; next call can retry.
    console.error(`[cms] seed failed for ${key}`, error?.message || error)
  }
}

async function ensureAllSeeds() {
  await Promise.all(Object.keys(COLLECTIONS).filter((k) => k !== 'activityLogs').map((k) => ensureSeed(k)))
}

function getCfg(key) {
  const cfg = COLLECTIONS[key]
  if (!cfg) throw new Error(`Unknown CMS collection: ${key}`)
  return cfg
}

export async function list(key) {
  const cfg = getCfg(key)
  await ensureSeed(key)
  const rows = await prisma[cfg.model].findMany({ orderBy: cfg.orderBy })
  return rows.map(cfg.serialize)
}

export async function getById(key, id) {
  const cfg = getCfg(key)
  await ensureSeed(key)
  const row = await prisma[cfg.model].findUnique({ where: { id: toInt(id) } })
  return row ? cfg.serialize(row) : null
}

export async function create(key, data) {
  const cfg = getCfg(key)
  await ensureSeed(key)
  const row = await prisma[cfg.model].create({ data: cfg.normalizeCreate(data || {}) })
  return cfg.serialize(row)
}

export async function update(key, id, data) {
  const cfg = getCfg(key)
  await ensureSeed(key)
  const existing = await prisma[cfg.model].findUnique({ where: { id: toInt(id) } })
  if (!existing) return null
  const row = await prisma[cfg.model].update({ where: { id: toInt(id) }, data: cfg.normalizeUpdate(data || {}) })
  return cfg.serialize(row)
}

export async function remove(key, id) {
  const cfg = getCfg(key)
  await ensureSeed(key)
  const existing = await prisma[cfg.model].findUnique({ where: { id: toInt(id) } })
  if (!existing) return false
  await prisma[cfg.model].delete({ where: { id: toInt(id) } })
  return true
}

export async function logActivity(actor, action, target, level = 'info') {
  try {
    return await prisma.adminActivityLog.create({
      data: { actor: actor || 'Admin', action: asText(action), target: asText(target), level: asText(level, 'info'), createdAt: now() },
    })
  } catch (error) {
    console.error('[cms] logActivity failed', error?.message || error)
    return null
  }
}

export async function getAll() {
  await ensureAllSeeds()
  const [subcategories, articles, pages, media, tags, homepageBlocks, banners, visibilityRules, seoEntries, roles, featureFlags, activityLogs, notifications, backups, maintenance] = await Promise.all([
    list('subcategories'),
    list('articles'),
    list('pages'),
    list('media'),
    list('tags'),
    list('homepageBlocks'),
    list('banners'),
    list('visibilityRules'),
    list('seoEntries'),
    list('roles'),
    list('featureFlags'),
    prisma.adminActivityLog.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 200 }).catch(() => []),
    list('notifications'),
    list('backups'),
    list('maintenance'),
  ])
  return {
    subcategories,
    articles,
    pages,
    media,
    tags,
    homepageBlocks,
    banners,
    menus: [],
    visibilityRules,
    seoEntries,
    roles,
    featureFlags,
    settings: {},
    activityLogs,
    notifications,
    backups,
    maintenance,
  }
}

export async function getSettings() {
  const { getSiteSettings } = await import('../site.service.js')
  return getSiteSettings()
}

export async function updateSettings(patch) {
  const { updateSiteSettings } = await import('../site.service.js')
  return updateSiteSettings(patch || {})
}

export async function markNotificationRead(id) {
  return update('notifications', id, { read: true })
}

export async function runBackup() {
  const b = await create('backups', { label: 'Manual backup', createdAt: nowIso(), size: `${Math.floor(80 + Math.random() * 80)} MB`, status: 'Completed' })
  await logActivity('Admin', 'Ran backup', b.label, 'success')
  return b
}

export async function toggleMaintenance(id) {
  const item = await getById('maintenance', id)
  if (!item) return null
  return update('maintenance', id, { enabled: !item.enabled })
}

export async function runMaintenance(id) {
  const item = await getById('maintenance', id)
  if (!item) return null
  await logActivity('Admin', 'Ran maintenance', item.name, 'success')
  return update('maintenance', id, { lastRun: nowIso() })
}

export async function toggleFlag(id) {
  const item = await getById('featureFlags', id)
  if (!item) return null
  return update('featureFlags', id, { enabled: !item.enabled })
}

const isPublished = isPublishedStatus

/**
 * Record one view for a published article and return the new total.
 * Returns null when the article does not exist or is not published.
 */
export async function incrementArticleViews(slug) {
  await ensureSeed('articles')
  const article = await prisma.article.findUnique({ where: { slug } })
  if (!article || !isPublished(article.status)) return null

  const updated = await prisma.article.update({
    where: { id: article.id },
    data: { views: { increment: 1 } },
  })
  return updated.views
}

export async function getPublicCmsData() {
  await ensureAllSeeds()
  const [homepageBlocks, banners, pages, articles, seoEntries, visibilityRules, featureFlags] = await Promise.all([
    list('homepageBlocks'),
    list('banners'),
    list('pages'),
    list('articles'),
    list('seoEntries'),
    list('visibilityRules'),
    list('featureFlags'),
  ])
  return {
    homepageBlocks: homepageBlocks.filter((b) => b.enabled !== false).sort((a, b) => (toInt(a.order, 0) - toInt(b.order, 0)) || (a.id - b.id)),
    banners: banners.filter((b) => isBannerVisible(b)).sort((a, b) => (toInt(a.order, 0) - toInt(b.order, 0)) || (b.id - a.id)),
    pages: pages.filter((p) => isPublished(p.status)).map(({ id, title, slug, status, template, content, updatedAt }) => ({ id, title, slug, status, template, content, updatedAt })),
    articles: articles.filter((a) => isPublished(a.status)).map(({ id, title, slug, categoryId, excerpt, content, status, author, tags, views, updatedAt }) => ({ id, title, slug, categoryId, excerpt, content, status, author, tags: Array.isArray(tags) ? tags : parseJson(tags, []), views: Number(views) || 0, updatedAt })),
    seoEntries: seoEntries.map(({ id, path, title, description, noindex, image, canonicalUrl, nofollow }) => ({ id, path, title, description, noindex, image, canonicalUrl, nofollow })),
    // Site-wide rendering switches. Only enabled flags are exposed so the
    // public site never needs to interpret the admin's internal state.
    featureFlags: featureFlags.filter((flag) => flag.enabled).map(({ key, label, description }) => ({ key, label, description })),
    visibilityRules: visibilityRules.map(({ id, component, desktop, tablet, mobile, note }) => ({ id, component, desktop, tablet, mobile, note })),
  }
}

export const cms = {
  slugify,
  list,
  getById,
  create,
  update,
  remove,
  logActivity,
  getAll,
  getSettings,
  updateSettings,
  markNotificationRead,
  runBackup,
  toggleMaintenance,
  runMaintenance,
  toggleFlag,
  getPublicCmsData,
  isBannerVisible,
  incrementArticleViews,
}
