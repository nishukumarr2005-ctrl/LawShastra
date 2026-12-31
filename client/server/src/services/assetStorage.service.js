import { getPdfBucket } from '../config/storage.js'
import { getTenantContext } from '../config/tenantContext.js'

/**
 * Public brand assets (logo / favicon) stored in the same Workers KV bucket as
 * the rendered PDF pages, under a dedicated tenant-namespaced key:
 *   t<tenantId>:logo-<uuid>.<png|jpg|jpeg|webp|svg>
 * Legacy tenant-1 keys (logo-*.ext) remain readable. The public read route only
 * accepts this namespace, so private PDF keys can never be served through it.
 */
export const MAX_ASSET_BYTES = 5 * 1024 * 1024
export const MAX_SVG_BYTES = 256 * 1024

const LEGACY_ASSET_KEY_PATTERN = /^logo-[a-z0-9-]{36}\.(png|jpe?g|webp|svg)$/i
const TENANT_ASSET_KEY_PATTERN = /^t(\d+):logo-[a-z0-9-]{36}\.(png|jpe?g|webp|svg)$/i

const MIME_BY_EXT = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

const toUint8Array = (value) => {
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  }
  return null
}

const toPayload = (bytes) =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)

const detectRasterType = (bytes) => {
  if (!bytes || bytes.length < 12) return null
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'png'
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg'
  }
  if (
    String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP'
  ) {
    return 'webp'
  }
  return null
}

const isSafeSvg = (bytes) => {
  const text = new TextDecoder().decode(bytes).trim()
  if (!/^(<\?xml[\s\S]*?\?>\s*)?<svg[\s>]/i.test(text)) return false
  if (/<\s*(script|foreignObject|iframe|embed|object|image|use)\b/i.test(text)) return false
  if (/\son[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html/i.test(text)) return false
  return true
}

const keyTenantId = (key) => {
  const s = String(key || '')
  const m = s.match(TENANT_ASSET_KEY_PATTERN)
  if (m) return Number(m[1])
  if (LEGACY_ASSET_KEY_PATTERN.test(s)) return 1
  return null
}

const activeTenantId = () => {
  const { tenantId } = getTenantContext()
  return tenantId === null || tenantId === undefined ? 1 : Number(tenantId)
}

export const isAssetKey = (key) =>
  LEGACY_ASSET_KEY_PATTERN.test(String(key || '')) || TENANT_ASSET_KEY_PATTERN.test(String(key || ''))

export const keyBelongsToTenant = (key, tenantId = activeTenantId()) => {
  const owner = keyTenantId(key)
  return owner !== null && owner === Number(tenantId)
}

export const saveBrandAsset = async ({ buffer, contentType, tenantId = activeTenantId() }) => {
  const bytes = toUint8Array(buffer)
  if (!bytes || bytes.length === 0) {
    const error = new Error('The uploaded image is empty')
    error.code = 'ASSET_EMPTY'
    throw error
  }

  const declared = String(contentType || '').toLowerCase()
  const isSvg = declared.includes('svg')
  const limit = isSvg ? MAX_SVG_BYTES : MAX_ASSET_BYTES
  if (bytes.length > limit) {
    const error = new Error(
      isSvg
        ? 'SVG logo is larger than the 256 KB limit'
        : 'Logo image is larger than the 5 MB limit',
    )
    error.code = 'ASSET_TOO_LARGE'
    throw error
  }

  let ext = isSvg ? 'svg' : detectRasterType(bytes)
  if (!ext || (isSvg && !isSafeSvg(bytes))) {
    const error = new Error('Upload a PNG, JPEG, WebP or safe SVG image')
    error.code = 'ASSET_INVALID'
    throw error
  }

  const bucket = getPdfBucket()
  if (!bucket) {
    const error = new Error('Asset storage is not configured')
    error.code = 'ASSET_STORAGE_UNAVAILABLE'
    throw error
  }

  const key = `t${Number(tenantId)}:logo-${crypto.randomUUID()}.${ext}`
  const metadata = {
    tenantId: Number(tenantId),
    contentType: MIME_BY_EXT[ext],
    size: bytes.length,
    uploadedAt: new Date().toISOString(),
  }
  await bucket.put(key, toPayload(bytes), { metadata })

  return { key, url: `/public/assets/${key}`, contentType: metadata.contentType, size: bytes.length }
}

export const readBrandAsset = async (key) => {
  if (!isAssetKey(key)) return null
  const bucket = getPdfBucket()
  if (!bucket) return null

  const stored = await bucket.getWithMetadata(key, 'arrayBuffer')
  if (!stored || !stored.value) return null

  const ext = String(key).split('.').pop().toLowerCase()
  const contentType = MIME_BY_EXT[ext] || 'image/png'
  return { buffer: stored.value, contentType }
}
