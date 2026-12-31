import { Router } from 'express'
import { authenticate, requirePermission } from '../../middlewares/auth.js'
import { requirePlatformAdmin } from '../../middlewares/tenant.js'
import { PERMISSIONS } from '../../config/rbac.js'
import {
  createTenantController,
  currentTenantController,
  deleteTenantController,
  listTenantsController,
  updateTenantController,
} from '../../controllers/tenant.controller.js'

const router = Router()

router.get('/current', authenticate, currentTenantController)
router.get('/', authenticate, requirePlatformAdmin, listTenantsController)
router.post('/', authenticate, requirePlatformAdmin, createTenantController)
router.put('/:id', authenticate, requirePlatformAdmin, updateTenantController)
router.delete('/:id', authenticate, requirePlatformAdmin, deleteTenantController)

export default router
