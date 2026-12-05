import fs from 'fs/promises'
import path from 'path'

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

export const slugify = (value = '') =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'page'

export const cleanupDir = async (dir) => {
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