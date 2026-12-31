import { getPdfBucket } from '../config/storage.js'
import { getTenantContext } from '../config/tenantContext.js'

/**
 * Cloudflare Workers KV stores one value per key and caps a value at 25 MiB.
 * Keeping the limits here lets the API reject oversized uploads with a clear
 * message instead of failing deep inside the storage call.
 *
 * Keys are tenant-namespaced:
 *   t<tenantId>:<uuid>.pdf       — private original file, staff-only
 *   t<tenantId>:page-<uuid>.webp — one rendered page image, public read-only
 * Legacy (tenant 1) keys without prefix remain readable for backwards
 * compatibility: <uuid>.pdf and page-<uuid>.webp.
 */
export const MAX_PDF_BYTES = 25 * 1024 * 1024
export const MAX_PAGE_BYTES = 10 * 1024 * 1024

const LEGACY_PDF_KEY_PATTERN = /^[a-z0-9-]{36}\.pdf$/i
const LEGACY_PAGE_KEY_PATTERN = /^page-[a-z0-9-]{36}\.webp$/i
const TENANT_PDF_KEY_PATTERN = /^t(\d+):([a-z0-9-]{36}\.pdf)$/i
const TENANT_PAGE_KEY_PATTERN = /^t(\d+):(page-[a-z0-9-]{36}\.webp)$/i
const PDF_MAGIC = '%PDF-'

const IMAGE_TYPES = new Set(['image/webp', 'image/png', 'image/jpeg'])

const getBucket = () => {
  const bucket = getPdfBucket()
  if (!bucket) {
    const error = new Error('PDF storage is not configured')
    error.code = 'PDF_STORAGE_UNAVAILABLE'
    throw error
  }
  return bucket
}

const toUint8Array = (value) => {
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  }
  return null
}

const cleanFileName = (value) =>
  String(value || 'document.pdf')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180) || 'document.pdf'

const cleanLabel = (value) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 160)

const keyTenantId = (key) => {
  const s = String(key || '')
  const pdf = s.match(TENANT_PDF_KEY_PATTERN)
  if (pdf) return Number(pdf[1])
  const page = s.match(TENANT_PAGE_KEY_PATTERN)
  if (page) return Number(page[1])
  // Legacy unprefixed keys belong to the original default tenant.
  if (LEGACY_PDF_KEY_PATTERN.test(s) || LEGACY_PAGE_KEY_PATTERN.test(s)) return 1
  return null
}

const activeTenantId = () => {
  const { tenantId } = getTenantContext()
  return tenantId === null || tenantId === undefined ? 1 : Number(tenantId)
}

export const isPdfKey = (key) =>
  LEGACY_PDF_KEY_PATTERN.test(String(key || '')) || TENANT_PDF_KEY_PATTERN.test(String(key || ''))

export const isPdfPageKey = (key) =>
  LEGACY_PAGE_KEY_PATTERN.test(String(key || '')) || TENANT_PAGE_KEY_PATTERN.test(String(key || ''))

export const isStoredPdfKey = (key) => isPdfKey(key) || isPdfPageKey(key)

/** Prevent cross-tenant reads when a tenant context is active. */
export const keyBelongsToTenant = (key, tenantId = activeTenantId()) => {
  const owner = keyTenantId(key)
  return owner !== null && owner === Number(tenantId)
}

export const isPdfBuffer = (bytes) => {
  if (!bytes || bytes.length < PDF_MAGIC.length) return false
  return String.fromCharCode(...bytes.subarray(0, PDF_MAGIC.length)) === PDF_MAGIC
}

/** Returns the MIME type for a rendered page image, or null for invalid bytes. */
export const detectPageImageType = (bytes) => {
  if (!bytes || bytes.length < 12) return null
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png'
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

const toPayload = (bytes) =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)

export const savePdf = async ({ buffer, fileName, label, pageCount, size, tenantId = activeTenantId() }) => {
  const bytes = toUint8Array(buffer)
  if (!bytes || bytes.length === 0) {
    const error = new Error('The uploaded file is empty')
    error.code = 'PDF_EMPTY'
    throw error
  }
  if (bytes.length > MAX_PDF_BYTES) {
    const error = new Error('PDF is larger than the 25 MB limit')
    error.code = 'PDF_TOO_LARGE'
    throw error
  }
  if (!isPdfBuffer(bytes)) {
    const error = new Error('The uploaded file is not a valid PDF')
    error.code = 'PDF_INVALID'
    throw error
  }

  const bucket = getBucket()
  const key = `t${Number(tenantId)}:${crypto.randomUUID()}.pdf`
  const normalizedSize = Number(size) > 0 ? Number(size) : bytes.length
  const cleanPages = Number(pageCount) > 0 ? Math.floor(Number(pageCount)) : null
  const metadata = {
    tenantId: Number(tenantId),
    fileName: cleanFileName(fileName),
    label: cleanLabel(label),
    size: normalizedSize,
    pageCount: cleanPages,
    uploadedAt: new Date().toISOString(),
  }

  await bucket.put(key, toPayload(bytes), { metadata })

  return {
    key,
    fileName: metadata.fileName,
    label: metadata.label,
    size: normalizedSize,
    pageCount: cleanPages,
  }
}

export const readPdf = async (key) => {
  if (!isPdfKey(key)) return null
  const bucket = getBucket()
  const stored = await bucket.getWithMetadata(key, 'arrayBuffer')
  if (!stored || !stored.value) return null

  return {
    buffer: stored.value,
    metadata: stored.metadata || {},
  }
}

/** Store one rendered page image in its own KV value so large acts stay under 25 MiB. */
export const savePdfPage = async ({ buffer, pageNumber, width, height, size, tenantId = activeTenantId() }) => {
  const bytes = toUint8Array(buffer)
  if (!bytes || bytes.length === 0) {
    const error = new Error('The uploaded page image is empty')
    error.code = 'PAGE_EMPTY'
    throw error
  }
  if (bytes.length > MAX_PAGE_BYTES) {
    const error = new Error('A rendered PDF page is larger than the 10 MB limit')
    error.code = 'PAGE_TOO_LARGE'
    throw error
  }

  const contentType = detectPageImageType(bytes)
  if (!contentType) {
    const error = new Error('The uploaded page is not a supported image')
    error.code = 'PAGE_INVALID'
    throw error
  }

  const page = Number(pageNumber)
  if (!Number.isInteger(page) || page < 1 || page > 5000) {
    const error = new Error('Invalid page number')
    error.code = 'PAGE_INVALID'
    throw error
  }

  const bucket = getBucket()
  const key = `t${Number(tenantId)}:page-${crypto.randomUUID()}.webp`
  const normalizedWidth = Math.max(0, Math.min(10000, Math.floor(Number(width) || 0)))
  const normalizedHeight = Math.max(0, Math.min(10000, Math.floor(Number(height) || 0)))
  const metadata = {
    tenantId: Number(tenantId),
    contentType,
    pageNumber: page,
    width: normalizedWidth,
    height: normalizedHeight,
    size: Number(size) > 0 ? Math.floor(Number(size)) : bytes.length,
    uploadedAt: new Date().toISOString(),
  }

  await bucket.put(key, toPayload(bytes), { metadata })

  return {
    key,
    pageNumber: page,
    width: normalizedWidth,
    height: normalizedHeight,
    size: metadata.size,
  }
}

export const readPdfPage = async (key) => {
  if (!isPdfPageKey(key)) return null
  const bucket = getBucket()
  const stored = await bucket.getWithMetadata(key, 'arrayBuffer')
  if (!stored || !stored.value) return null

  const contentType = String(stored.metadata?.contentType || 'image/webp')
  return {
    buffer: stored.value,
    contentType: IMAGE_TYPES.has(contentType) ? contentType : 'image/webp',
    metadata: stored.metadata || {},
  }
}

export const deletePdfByKey = async (key) => {
  if (!isStoredPdfKey(key)) return false
  try {
    const bucket = getBucket()
    await bucket.delete(key)
    return true
  } catch {
    return false
  }
}
