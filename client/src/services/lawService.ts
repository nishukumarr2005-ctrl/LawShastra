import { API_BASE_URL, apiRequest, getAuthToken, resolveApiUrl } from './apiClient'
import type { PublicArticle, PublicCms, PublicMenu, PublicPage } from '@/types/site'

export type { PublicArticle, PublicCms, PublicMenu, PublicPage }

export { resolveApiUrl }

export type LawChapterItem = { id?: number; title: string; content: string }

/** An original PDF stored in LexQuora's KV bucket and attached to an act. */
export type LawPdfFile = {
  id?: number
  key?: string
  fileName: string
  label?: string
  size?: number
  pageCount?: number | null
  url?: string
}

export type LawApiItem = {
  id: number
  title: string
  shortTitle?: string
  category: string
  subcategory: string
  subcategoryShortName?: string
  subcategories: string[]
  chapters: LawChapterItem[]
  jurisdiction: string
  status: 'Published' | 'Review' | 'Draft'
  summary: string
  sourceUrl?: string
  sourceLabel?: string
  pdfUrl: string
  pdfExtractedText: string
  pdfs?: LawPdfFile[]
  slug?: string
  views?: number
}

/** Convert a stored PDF reference into a browser-loadable URL. */
export function lawPdfUrl(pdf: LawPdfFile): string {
  return resolveApiUrl(pdf.url || (pdf.key ? `/public/pdfs/${pdf.key}` : ''))
}

export type CategoryApiItem = {
  id: number
  name: string
  slug: string
  count: number
  status: 'Live' | 'Draft'
  description?: string
  icon?: string
  image?: string | null
  accentColor?: string | null
  displayOrder?: number
  featured?: boolean
  showOnWebsite?: boolean
  seoTitle?: string | null
  seoDescription?: string | null
  parentId?: number | null
}

export type CourseApiItem = {
  id: number
  title: string
  category: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  duration: string
  status: 'Published' | 'Draft'
}

export type CreateLawPayload = {
  title: string
  shortTitle?: string
  slug?: string
  category?: string
  subcategory?: string
  subcategoryShortName?: string
  subcategories?: string[]
  chapters?: Array<{ title: string; content: string }>
  jurisdiction?: string
  status?: 'Published' | 'Review' | 'Draft'
  summary?: string
  sourceUrl?: string
  sourceLabel?: string
  pdfUrl?: string
  pdfExtractedText?: string
  pdfs?: LawPdfFile[]
}

/**
 * Upload an original PDF for a legal resource. The backend streams the raw
 * `application/pdf` bytes into Cloudflare KV and returns the stored metadata.
 */
export async function uploadLawPdf(
  file: File,
  meta: { label?: string; pageCount?: number | null } = {},
): Promise<LawPdfFile> {
  const params = new URLSearchParams()
  params.set('fileName', file.name || 'document.pdf')
  if (meta.label) params.set('label', meta.label)
  if (meta.pageCount) params.set('pageCount', String(meta.pageCount))

  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}/admin/pdfs?${params.toString()}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/pdf',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: file,
  })

  const body = await response.json().catch(() => null)

  if (response.status === 401) {
    throw new Error('Your session expired. Please sign in again before uploading PDFs.')
  }
  if (!response.ok || !body?.success) {
    throw new Error(body?.message || `Could not upload ${file.name}`)
  }

  return body.data as LawPdfFile
}

/** Remove a stored PDF that was uploaded but never attached to a resource. */
export async function deleteLawPdf(key: string): Promise<void> {
  if (!key) return
  const token = getAuthToken()
  await fetch(`${API_BASE_URL}/admin/pdfs/${encodeURIComponent(key)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

export type PublicSubcategory = {
  id: number
  name: string
  slug: string
  categoryId: number
  status?: string
}

export type PublicCatalog = {
  categories: CategoryApiItem[]
  subcategories: PublicSubcategory[]
  laws: Array<LawApiItem & { slug?: string }>
}

export async function getLaws(): Promise<LawApiItem[]> {
  return apiRequest<LawApiItem[]>('/laws')
}

export async function getLawBySlug(slug: string): Promise<LawApiItem> {
  return apiRequest<LawApiItem>(`/laws/slug/${encodeURIComponent(slug)}`)
}

export async function getCategories(): Promise<CategoryApiItem[]> {
  return apiRequest<CategoryApiItem[]>('/categories')
}

export async function getCourses(): Promise<CourseApiItem[]> {
  return apiRequest<CourseApiItem[]>('/courses')
}

let publicCatalogPromise: Promise<PublicCatalog> | null = null

export async function getPublicCatalog(): Promise<PublicCatalog> {
  if (!publicCatalogPromise) {
    publicCatalogPromise = apiRequest<PublicCatalog>('/public/catalog').catch((error) => {
      publicCatalogPromise = null
      throw error
    })
  }
  return publicCatalogPromise
}

export async function getPublicPage(slug: string): Promise<PublicPage> {
  return apiRequest<PublicPage>(`/public/pages/${encodeURIComponent(slug)}`)
}

export async function getPublicArticles(): Promise<PublicArticle[]> {
  return apiRequest<PublicArticle[]>('/public/articles')
}

export async function getPublicArticle(slug: string): Promise<PublicArticle> {
  return apiRequest<PublicArticle>(`/public/articles/${encodeURIComponent(slug)}`)
}

let publicCmsPromise: Promise<PublicCms> | null = null

/**
 * Load the public website content (site settings, footer, menus, etc.).
 * Cached in-flight so Navbar and Footer share a single request.
 * Call invalidatePublicCms() after admin edits to pick up fresh data.
 */
export async function getPublicCms(): Promise<PublicCms> {
  if (!publicCmsPromise) {
    publicCmsPromise = apiRequest<PublicCms>('/public/cms').catch((error) => {
      publicCmsPromise = null
      throw error
    })
  }
  return publicCmsPromise
}

export function invalidatePublicCms() {
  publicCmsPromise = null
  publicCatalogPromise = null
}

const VISITOR_KEY = 'lexquora_visitor_id'
const VIEW_GUARD_PREFIX = 'lexquora_view_v1'

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function getVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY)
    if (existing) return existing
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2)}`
    window.localStorage.setItem(VISITOR_KEY, id)
    return id
  } catch {
    return 'anon'
  }
}

/**
 * Reserve a per-browser, per-day slot for this item. Returns the storage key so
 * it can be released if the request fails, or null when it was already counted.
 */
function claimViewSlot(kind: 'law' | 'article', slug: string): string | null {
  const key = `${VIEW_GUARD_PREFIX}:${kind}:${slug}:${todayKey()}`
  try {
    if (window.localStorage.getItem(key)) return null
    window.localStorage.setItem(key, '1')
    return key
  } catch {
    // Storage unavailable (private mode): still allow the view.
    return key
  }
}

function releaseViewSlot(key: string) {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

async function recordView(kind: 'law' | 'article', slug: string): Promise<number | null> {
  const clean = String(slug || '').trim()
  if (!clean) return null

  const slot = claimViewSlot(kind, clean)
  if (!slot) return null

  try {
    const path = kind === 'law' ? 'laws' : 'articles'
    const result = await apiRequest<{ views: number }>(
      `/public/${path}/${encodeURIComponent(clean)}/view`,
      { method: 'POST', body: { visitorId: getVisitorId() } }
    )
    return typeof result?.views === 'number' ? result.views : null
  } catch {
    releaseViewSlot(slot)
    return null
  }
}

/** Count one view for a bare act (once per browser per day). */
export function recordLawView(slug: string) {
  return recordView('law', slug)
}

/** Count one view for an article (once per browser per day). */
export function recordArticleView(slug: string) {
  return recordView('article', slug)
}

export async function createLaw(payload: CreateLawPayload): Promise<LawApiItem> {
  return apiRequest<LawApiItem>('/laws', { method: 'POST', body: payload })
}

export async function updateLaw(id: number, payload: Partial<CreateLawPayload>): Promise<LawApiItem> {
  return apiRequest<LawApiItem>(`/laws/${id}`, { method: 'PUT', body: payload })
}

export async function deleteLaw(id: number): Promise<{ id: number }> {
  return apiRequest<{ id: number }>(`/laws/${id}`, { method: 'DELETE' })
}

export async function createCategory(payload: { name: string; slug?: string; count?: number; status?: 'Live' | 'Draft' }): Promise<CategoryApiItem> {
  return apiRequest<CategoryApiItem>('/categories', { method: 'POST', body: payload })
}

export async function updateCategory(id: number, payload: Partial<{ name: string; slug: string; count: number; status: 'Live' | 'Draft' }>): Promise<CategoryApiItem> {
  return apiRequest<CategoryApiItem>(`/categories/${id}`, { method: 'PUT', body: payload })
}

export async function createCourse(payload: { title: string; category?: string; level?: 'Beginner' | 'Intermediate' | 'Advanced'; duration?: string; status?: 'Published' | 'Draft' }): Promise<CourseApiItem> {
  return apiRequest<CourseApiItem>('/courses', { method: 'POST', body: payload })
}

export async function updateCourse(id: number, payload: Partial<{ title: string; category: string; level: 'Beginner' | 'Intermediate' | 'Advanced'; duration: string; status: 'Published' | 'Draft' }>): Promise<CourseApiItem> {
  return apiRequest<CourseApiItem>(`/courses/${id}`, { method: 'PUT', body: payload })
}
