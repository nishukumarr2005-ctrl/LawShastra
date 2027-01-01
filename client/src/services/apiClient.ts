export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://lexquora-api.amanj0314.workers.dev/api/v1'
).replace(/\/$/, '')

export function setAuthSession(active: boolean) {
  try {
    if (active) localStorage.setItem('lawshastra_admin_session', '1')
    else localStorage.removeItem('lawshastra_admin_session')
  } catch {}
}

export function hasAuthSession(): boolean {
  try {
    return localStorage.getItem('lawshastra_admin_session') === '1'
  } catch {
    return false
  }
}
export function getAuthToken(): string | null { return null }

const TENANT_KEY = 'lawshastra_tenant_slug'

export function getTenantSlug(): string | null {
  try {
    if (typeof window !== 'undefined') {
      const fromUrl = new URLSearchParams(window.location.search).get('tenant')
      if (fromUrl) {
        localStorage.setItem(TENANT_KEY, fromUrl.trim().toLowerCase())
        return fromUrl.trim().toLowerCase()
      }
    }
    return localStorage.getItem(TENANT_KEY)
  } catch {
    return null
  }
}

export function setTenantSlug(slug: string) {
  try {
    const clean = (slug || '').trim().toLowerCase()
    if (clean) localStorage.setItem(TENANT_KEY, clean)
    else localStorage.removeItem(TENANT_KEY)
  } catch {
    // ignore
  }
}

/** Resolve an API-relative path (e.g. `/admin/pdfs/...`) to an absolute URL. */
export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

/** Resolve a CMS-stored asset path; static `/...` files and external URLs stay as-is. */
export function resolveAssetUrl(path: string): string {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  if (path.startsWith('/public/')) return resolveApiUrl(path)
  return path
}

export type ApiResponse<T> = {
  success: boolean
  message: string
  data: T
}

export async function apiRequest<T>(
  endpoint: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  // Public reads opt out of the admin bearer token so they always receive the
  // public response shape (rendered page images, no internal PDF references).
  const tenantSlug = getTenantSlug()
  const tenantHost = typeof window !== 'undefined' ? window.location.host : ''

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      // Bearer token intentionally not sent from localStorage; cookie auth is primary.
      ...(tenantSlug ? { 'x-tenant-slug': tenantSlug } : {}),
      ...(tenantHost ? { 'x-tenant-host': tenantHost } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (response.status === 401) {
    // Token invalid/expired (e.g. issued by a different backend). Clear stale
    // auth and send the user to login so they can re-authenticate.
    try {
      localStorage.removeItem('lawshastra_admin_token')
      localStorage.removeItem('lawshastra_admin_user')
    } catch {
      // ignore storage errors
    }
    // Only send signed-in staff to the login screen. Public visitors must never
    // be bounced out of the website because of a stale admin token in storage.
    if (
      typeof window !== 'undefined' &&
      window.location.pathname.startsWith('/admin') &&
      !window.location.pathname.startsWith('/admin/login')
    ) {
      const current = window.location.pathname + window.location.search
      window.location.assign(`/admin/login?redirect=${encodeURIComponent(current)}`)
    }
    throw new Error('Session expired. Please sign in again.')
  }

  if (response.status === 429) {
    // Don't clear auth on throttling â€” the credentials are still valid.
    throw new Error('Too many requests. Please wait a moment and try again.')
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null)
    throw new Error(errorBody?.message || 'Request failed')
  }

  const text = await response.text()
  if (!text) {
    return undefined as T
  }

  const body: ApiResponse<T> = JSON.parse(text)
  return body.data
}
