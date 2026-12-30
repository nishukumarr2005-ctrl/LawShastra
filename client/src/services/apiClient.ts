export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://lexquora-api.amanj0314.workers.dev/api/v1'
).replace(/\/$/, '')

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem('lawshastra_admin_token')
  } catch {
    return null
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
  const token = options.auth === false ? null : getAuthToken()

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
    // Don't clear auth on throttling — the credentials are still valid.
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
