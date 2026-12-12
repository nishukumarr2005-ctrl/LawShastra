import { Buffer } from 'node:buffer'

/**
 * Reads a binary request body into `req.body`.
 *
 * The app-level JSON parser intentionally ignores non-JSON payloads in the
 * Workers runtime, and body-parser is stubbed out there. This small reader lets
 * the authenticated PDF upload endpoint accept raw `application/pdf` bytes
 * without pulling in a dependency that does not run on Workers.
 */
export const rawBody =
  ({ limit = 25 * 1024 * 1024, types = ['application/pdf'] } = {}) =>
  (req, res, next) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase()
    const matches = types.some((type) => contentType.includes(type))
    if (!matches) return next()

    const chunks = []
    let total = 0
    let tooLarge = false

    req.on('data', (chunk) => {
      if (tooLarge) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      total += buffer.length
      if (total > limit) {
        tooLarge = true
        return
      }
      chunks.push(buffer)
    })

    req.on('end', () => {
      if (tooLarge) {
        return res.status(413).json({
          success: false,
          message: `Uploaded file is larger than the ${Math.round(limit / (1024 * 1024))} MB limit`,
          errors: [],
        })
      }
      req.body = Buffer.concat(chunks)
      return next()
    })

    req.on('error', next)
  }
