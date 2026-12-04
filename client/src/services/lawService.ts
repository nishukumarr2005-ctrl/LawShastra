import { apiRequest } from './apiClient'
import type { PublicArticle, PublicCms, PublicMenu, PublicPage } from '@/types/site'

export type { PublicArticle, PublicCms, PublicMenu, PublicPage }

export type LawChapterItem = { id?: number; title: string; content: string }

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
  slug?: string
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
