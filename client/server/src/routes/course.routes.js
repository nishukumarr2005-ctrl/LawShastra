import { Router } from 'express'
import { createCourseController, deleteCourseController, getCourse, getCourses, updateCourseController } from '../controllers/course.controller.js'
import { authenticate, optionalAuthenticate, requirePermission } from '../middlewares/auth.js'
import { PERMISSIONS } from '../config/rbac.js'

const router = Router()

// Public reads: unauthenticated callers only receive published courses.
router.get('/', optionalAuthenticate, getCourses)
router.get('/:id', optionalAuthenticate, getCourse)

// Writes require an authenticated staff member with the matching permission.
router.post('/', authenticate, requirePermission(PERMISSIONS.COURSES_CREATE), createCourseController)
router.put('/:id', authenticate, requirePermission(PERMISSIONS.COURSES_UPDATE), updateCourseController)
router.delete('/:id', authenticate, requirePermission(PERMISSIONS.COURSES_DELETE), deleteCourseController)

export default router
