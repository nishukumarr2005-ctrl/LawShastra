import fs from 'node:fs/promises'

export const ensureDir = async (dir) => {
  await fs.mkdir(dir, { recursive: true })
}

export const writeText = async (filePath, content) => {
  await fs.writeFile(filePath, content, 'utf8')
}

export const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

export const slugify = (value = '') =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'page'

export const cleanupDir = async (dir) => {
  if (!dir) return
  try {
    await fs.rm(dir, { recursive: true, force: true })
  } catch {
    // ignore
  }
}

export const fileExists = async (filePath) => {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

export const normalizeCssColor = (args, fallback = '#000000') => {
  if (!args || args.length === 0) return fallback
  if (typeof args[0] === 'string') return args[0]
  if (args.length === 1 && typeof args[0] === 'number') {
    const g = Math.max(0, Math.min(255, Math.round(args[0] * (args[0] <= 1 ? 255 : 1))))
    return `rgb(${g},${g},${g})`
  }
  if (args.length >= 3) {
    const scale = args[0] <= 1 && args[1] <= 1 && args[2] <= 1 ? 255 : 1
    const r = Math.max(0, Math.min(255, Math.round(args[0] * scale)))
    const g = Math.max(0, Math.min(255, Math.round(args[1] * scale)))
    const b = Math.max(0, Math.min(255, Math.round(args[2] * scale)))
    return `rgb(${r},${g},${b})`
  }
  return fallback
}

export const cmykToCss = (c, m, y, k) => {
  const norm = [c, m, y, k].map((v) => (v > 1 ? v / 100 : v))
  const r = Math.round(255 * (1 - norm[0]) * (1 - norm[3]))
  const g = Math.round(255 * (1 - norm[1]) * (1 - norm[3]))
  const b = Math.round(255 * (1 - norm[2]) * (1 - norm[3]))
  return `rgb(${Math.max(0, Math.min(255, r))},${Math.max(0, Math.min(255, g))},${Math.max(0, Math.min(255, b))})`
}

export const applyMatrix = (m, x, y) => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
]
