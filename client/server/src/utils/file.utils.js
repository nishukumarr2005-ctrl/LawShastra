import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

const PDF_MAGIC = Buffer.from('%PDF-')

export const MAX_PDF_CONVERT_BYTES =
  Math.max(1, Number(process.env.PDF_MAX_SIZE_MB || 25)) * 1024 * 1024

/**
 * Validate that a buffer starts with the `%PDF-` header (allowing leading BOM/whitespace).
 */
export const isPdfMagicBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < PDF_MAGIC.length) return false
  const head = buffer.subarray(0, Math.min(buffer.length, 1024))
  const idx = head.indexOf(PDF_MAGIC)
  return idx >= 0 && idx <= 16
}

/**
 * Sanitize an uploaded filename to a safe ASCII stem.
 */
export const sanitizeFileStem = (fileName = 'document.pdf') => {
  const base = path.basename(String(fileName || 'document.pdf')).replace(/\.pdf$/i, '')
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100)
  return cleaned || 'document'
}

/**
 * Create a unique temporary working directory inside os.tmpdir().
 */
export const createUniqueWorkDir = async (prefix = 'lexquora-pdf-') => {
  const safePrefix = `${prefix}${crypto.randomBytes(4).toString('hex')}-`
  return fs.mkdtemp(path.join(os.tmpdir(), safePrefix))
}

/**
 * Remove a temporary directory recursively without throwing on cleanup errors.
 */
export const safeCleanupDir = async (dirPath) => {
  if (!dirPath) return
  try {
    await fs.rm(dirPath, { recursive: true, force: true })
  } catch {
    // Ignore cleanup errors so conversion responses are not masked.
  }
}
