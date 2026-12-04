import { Router } from 'express'
import {
  getPublicCatalog,
  getPublicCms,
  getPublicPageBySlug,
  getPublicArticles,
  getPublicArticleBySlug,
} from '../../controllers/public/catalog.controller.js'

const router = Router()

router.get('/catalog', getPublicCatalog)
router.get('/cms', getPublicCms)
router.get('/pages/:slug', getPublicPageBySlug)
router.get('/articles', getPublicArticles)
router.get('/articles/:slug', getPublicArticleBySlug)

export default router