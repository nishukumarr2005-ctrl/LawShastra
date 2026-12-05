import { Router } from 'express'
import { createCategoryController, deleteCategoryController, getCategories, getCategory, updateCategoryController } from '../controllers/category.controller.js'
import { authenticate, optionalAuthenticate, requirePermission } from '../middlewares/auth.js'
import { PERMISSIONS } from '../config/rbac.js'

const router = Router()

// Public reads: unauthenticated callers only receive live, visible categories.
router.get('/', optionalAuthenticate, getCategories)
router.get('/:id', optionalAuthenticate, getCategory)

// Writes require an authenticated staff member with the matching permission.
router.post('/', authenticate, requirePermission(PERMISSIONS.CATEGORIES_CREATE), createCategoryController)
router.put('/:id', authenticate, requirePermission(PERMISSIONS.CATEGORIES_UPDATE), updateCategoryController)
router.delete('/:id', authenticate, requirePermission(PERMISSIONS.CATEGORIES_DELETE), deleteCategoryController)

export default router
