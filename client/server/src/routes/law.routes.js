import { Router } from 'express'
import { createLawController, deleteLawController, getLaw, getLaws, updateLawController } from '../controllers/law.controller.js'
import { authenticate, optionalAuthenticate, requirePermission } from '../middlewares/auth.js'
import { PERMISSIONS } from '../config/rbac.js'

const router = Router()

// Public reads: unauthenticated callers only receive published acts.
router.get('/', optionalAuthenticate, getLaws)
router.get('/slug/:slug', optionalAuthenticate, getLaw)

// Writes require an authenticated staff member with the matching permission.
router.post('/', authenticate, requirePermission(PERMISSIONS.LAWS_CREATE), createLawController)
router.put('/:id', authenticate, requirePermission(PERMISSIONS.LAWS_UPDATE), updateLawController)
router.delete('/:id', authenticate, requirePermission(PERMISSIONS.LAWS_DELETE), deleteLawController)

export default router
