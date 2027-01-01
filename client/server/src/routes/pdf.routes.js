import { Router } from 'express'
import { sendError } from '../utils/response.js'

// Legacy disk-based PDF routes are disabled. The platform uses KV-backed page images.
const router = Router()
router.use((_req, res) => sendError(res, 'Legacy PDF routes are disabled. Use /api/v1/admin/pdfs and /api/v1/public/act-pages.', [], 410))
export default router
