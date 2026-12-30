import { API_BASE_URL, apiRequest, getAuthToken, resolveApiUrl } from './apiClient'
import type { PublicArticle, PublicCms, PublicMenu, PublicPage } from '@/types/site'

export type { PublicArticle, PublicCms, PublicMenu, PublicPage }

export type LawChapterItem = { id?: number; title: string; content: string }

/** One rendered page image of an uploaded PDF, shown faithfully on the public site. */
export type LawPdfPage = {
  id?: number
  pageNumber: number
  key: string
  width?: number
  height?: number
  size?: number
  url?: string
  imageUrl?: string
  text?: string
}

/** An original PDF stored in LexQuora's KV bucket and attached to an act. */
export type LawPdfFile = {
  id?: number
  key?: string
  fileName: string
  label?: string
  size?: number
  pageCount?: number | null
  url?: string
  pages?: LawPdfPage[]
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
  pdfHtml?: string
  pdfs?: LawPdfFile[]
  pages?: LawPdfPage[]
  slug?: string
  views?: number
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
  pdfHtml?: string
  pdfs?: Array<Omit<LawPdfFile, 'pages'> & { pages?: LawPdfPage[] }>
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

/**
 * Upload one rendered PDF page image into its own KV value. On the public site
 * these images are shown stacked as the document, with no PDF viewer or file.
 */
export async function uploadLawPdfPage(
  blob: Blob,
  meta: { pageNumber: number; width: number; height: number },
): Promise<LawPdfPage> {
  const params = new URLSearchParams({
    pageNumber: String(meta.pageNumber),
    width: String(meta.width),
    height: String(meta.height),
  })
  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}/admin/pdfs/pages?${params.toString()}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': blob.type || 'image/webp',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: blob,
  })

  const body = await response.json().catch(() => null)
  if (response.status === 401) {
    throw new Error('Your session expired. Please sign in again before uploading PDF pages.')
  }
  if (!response.ok || !body?.success) {
    throw new Error(body?.message || `Could not upload page ${meta.pageNumber}`)
  }
  return body.data as LawPdfPage
}

/** Upload a logo or favicon image for the public website. Returns an API-relative URL. */
export async function uploadBrandAsset(file: File): Promise<{ key: string; url: string; contentType: string; size: number }> {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}/admin/assets`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': file.type || 'image/png',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: file,
  })

  const body = await response.json().catch(() => null)
  if (response.status === 401) {
    throw new Error('Your session expired. Please sign in again before uploading images.')
  }
  if (!response.ok || !body?.success) {
    throw new Error(body?.message || `Could not upload ${file.name}`)
  }
  const data = body.data as { key: string; url: string; contentType: string; size: number }
  return { ...data, url: resolveApiUrl(data.url) }
}

export type PdfToHtmlResponse = {
  engine: string
  pageCount: number
  pages: Array<{ pageNumber: number; type: string; width?: number; height?: number }>
  fileName: string
  html: string
  bodyHtml?: string
  warnings?: string[]
}

/**
 * Convert a PDF into pixel-accurate HTML via the Node.js conversion API (`POST /api/pdf/convert`).
 */
export async function convertPdfToHtmlApi(file: File): Promise<PdfToHtmlResponse> {
  const customBase = (import.meta.env.VITE_PDF_CONVERTER_URL || '').replace(/\/$/, '')
  const apiRoot = customBase || API_BASE_URL.replace(/\/v\d+$/i, '')
  const endpoint = `${apiRoot}/pdf/convert?format=json`
  const token = getAuthToken()

  const formData = new FormData()
  formData.append('pdf', file)

  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })

  const body = await response.json().catch(() => null)
  if (response.status === 401) {
    throw new Error('Your session expired. Please sign in again before converting PDFs.')
  }
  if (!response.ok || !body?.success || !body?.data?.html) {
    throw new Error(body?.message || `PDF-to-HTML conversion failed (${response.status})`)
  }
  return body.data as PdfToHtmlResponse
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

/**
 * Public act reads always include the exact rendered PDF pages and never send
 * the admin token, so viewing an act right after uploading in Admin CMS works
 * identically for staff and anonymous visitors.
 */
export async function getPublicLaws(): Promise<LawApiItem[]> {
  return apiRequest<LawApiItem[]>('/public/laws', { auth: false })
}

export async function getPublicLawBySlug(slug: string): Promise<LawApiItem> {
  return apiRequest<LawApiItem>(`/public/laws/slug/${encodeURIComponent(slug)}`, { auth: false })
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
