import { getPdfBucket } from '../config/storage.js'

/**
 * Cloudflare Workers KV stores one value per key and caps a value at 25 MiB.
 * Keeping the limit here lets the API reject oversized uploads with a clear
 * message instead of failing deep inside the storage call.
 */
export const MAX_PDF_BYTES = 25 * 1024 * 1024

const PDF_KEY_PATTERN = /^[a-z0-9-]{36}\.pdf$/i
const PDF_MAGIC = '%PDF-'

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

export const isPdfKey = (key) => PDF_KEY_PATTERN.test(String(key || ''))

export const isPdfBuffer = (bytes) => {
  if (!bytes || bytes.length < PDF_MAGIC.length) return false
  return String.fromCharCode(...bytes.subarray(0, PDF_MAGIC.length)) === PDF_MAGIC
}

export const savePdf = async ({ buffer, fileName, label, pageCount, size }) => {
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
  const key = `${crypto.randomUUID()}.pdf`
  const normalizedSize = Number(size) > 0 ? Number(size) : bytes.length
  const cleanPages = Number(pageCount) > 0 ? Math.floor(Number(pageCount)) : null
  const metadata = {
    fileName: cleanFileName(fileName),
    label: cleanLabel(label),
    size: normalizedSize,
    pageCount: cleanPages,
    uploadedAt: new Date().toISOString(),
  }

  // KV accepts an ArrayBuffer. Slice to the exact byte range so pooled buffers
  // do not leak unrelated bytes into storage.
  const payload = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  await bucket.put(key, payload, { metadata })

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

export const deletePdfByKey = async (key) => {
  if (!isPdfKey(key)) return false
  try {
    const bucket = getBucket()
    await bucket.delete(key)
    return true
  } catch {
    return false
  }
}
