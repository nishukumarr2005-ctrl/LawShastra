import { Buffer } from 'node:buffer'
import { sendError, sendSuccess } from '../utils/response.js'
import { keyBelongsToTenant, readBrandAsset, saveBrandAsset } from '../services/assetStorage.service.js'

const errorStatus = (code) => {
  if (code === 'ASSET_TOO_LARGE') return 413
  if (code === 'ASSET_STORAGE_UNAVAILABLE') return 503
  return 400
}

export const uploadBrandAssetController = async (req, res, next) => {
  try {
    const buffer = Buffer.isBuffer(req.body) ? req.body : null
    if (!buffer || buffer.length === 0) {
      return sendError(res, 'No image was uploaded', [], 400)
    }

    const stored = await saveBrandAsset({
      buffer,
      contentType: req.headers['content-type'],
    })
    return sendSuccess(res, 'Brand image uploaded', stored, 201)
  } catch (error) {
    return sendError(res, error.message || 'Brand image upload failed', [], errorStatus(error.code))
  }
}

export const getBrandAssetController = async (req, res, next) => {
  try {
    // Brand asset keys are tenant-namespaced and capability-based (UUID). They
    // are public by design, so direct <img> loads work without tenant headers.
    const stored = await readBrandAsset(req.params.key)
    if (!stored) {
      return sendError(res, 'Image not found', [], 404)
    }

    const buffer = Buffer.from(stored.buffer)
    res.setHeader('Content-Type', stored.contentType)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    if (stored.contentType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
    }
    res.setHeader('Content-Length', String(buffer.length))
    return res.status(200).end(buffer)
  } catch (error) {
    return next(error)
  }
}
