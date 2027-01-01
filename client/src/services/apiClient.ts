export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://lexquora-api.amanj0314.workers.dev/api/v1'
).replace(/\/$/, '')

const TOKEN_KEY = 'lawshastra_admin_token'
const SESSION_KEY = 'lawshastra_admin_session'

export function setAuthSession(active: boolean, token?: string) {
  try {
    if (active) {
      sessionStorage.setItem(SESSION_KEY, '1')
      if (token) sessionStorage.setItem(TOKEN_KEY, token)
    } else {
      sessionStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem('lawshastra_admin_token') // legacy cleanup
    }
  } catch {}
}

export function getAuthToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem('lawshastra_admin_token')
  } catch {
    return null
  }
}

export function hasAuthSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1' || !!getAuthToken()
  } catch {
    return false
  }
}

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

type ApiResponse<T> = {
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
  const token = options.auth === false ? null : getAuthToken()
  const tenantSlug = getTenantSlug()
  const tenantHost = typeof window !== 'undefined' ? window.location.host : ''

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(tenantSlug ? { 'x-tenant-slug': tenantSlug } : {}),
      ...(tenantHost ? { 'x-tenant-host': tenantHost } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  })

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null

  if (!response.ok || !payload?.success) {
    if (response.status === 401 && options.auth !== false) {
      try {
        sessionStorage.removeItem(SESSION_KEY)
        sessionStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem('lawshastra_admin_token')
        localStorage.removeItem('lawshastra_admin_user')
      } catch {
        // ignore storage errors
      }
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
        window.location.href = '/admin/login'
      }
    }
    throw new Error(payload?.message || `Request failed with status ${response.status}`)
  }

  return payload.data
}

export function resolveApiUrl(path?: string): string {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  if (path.startsWith('/')) return `${API_BASE_URL}${path}`
  return `${API_BASE_URL}/${path}`
}

/** Resolve a stored asset URL (logo, image, /uploads/*) to an absolute URL. */
export function resolveAssetUrl(path?: string | null): string {
  if (!path) return ''
  const clean = String(path).trim()
  if (!clean) return ''
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:') || clean.startsWith('blob:')) return clean
  const origin = API_BASE_URL.replace(/\/api(?:\/v\d+)?\/?$/i, '')
  if (clean.startsWith('/')) return `${origin}${clean}`
  return `${origin}/${clean}`
}
