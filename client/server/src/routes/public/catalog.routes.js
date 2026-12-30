import { Router } from 'express'
import {
  getPublicCatalog,
  getPublicCms,
  getPublicPageBySlug,
  getPublicArticles,
  getPublicArticleBySlug,
  getPublicLawList,
  getPublicLawDetail,
  recordLawView,
  recordArticleView,
} from '../../controllers/public/catalog.controller.js'

const router = Router()

router.get('/catalog', getPublicCatalog)
router.get('/cms', getPublicCms)
router.get('/laws', getPublicLawList)
router.get('/laws/slug/:slug', getPublicLawDetail)
router.get('/pages/:slug', getPublicPageBySlug)
router.get('/articles', getPublicArticles)
router.get('/articles/:slug', getPublicArticleBySlug)
router.post('/articles/:slug/view', recordArticleView)
router.post('/laws/:slug/view', recordLawView)

export default router