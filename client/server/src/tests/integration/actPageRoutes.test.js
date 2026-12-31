import { jest } from '@jest/globals'
import express from 'express'
import request from 'supertest'

const bucketStore = new Map()

jest.unstable_mockModule('../../config/storage.js', () => ({
  getPdfBucket: () => ({
    async put(key, value, options) {
      bucketStore.set(key, {
        value: Buffer.from(value),
        metadata: options?.metadata || {},
      })
    },
    async getWithMetadata(key) {
      const item = bucketStore.get(key)
      if (!item) return { value: null, metadata: null }
      return { value: item.value.buffer.slice(item.value.byteOffset, item.value.byteOffset + item.value.byteLength), metadata: item.metadata }
    },
    async delete(key) {
      bucketStore.delete(key)
    },
  }),
}))

const { adminPdfRoutes, publicPageRoutes } = await import('../../routes/pdfStorage.routes.js')
const { generateAccessToken } = await import('../../utils/jwt.js')
const { PERMISSIONS } = await import('../../config/rbac.js')

const app = express()
app.use('/api/v1/admin/pdfs', adminPdfRoutes)
app.use('/api/v1/public/act-pages', publicPageRoutes)

// 1x1 PNG
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW0sAAAAASUVORK5CYII=',
  'base64',
)
const token = generateAccessToken({
  sub: 'test-admin',
  permissions: [PERMISSIONS.MEDIA_UPLOAD, PERMISSIONS.MEDIA_DELETE],
})

describe('Rendered PDF page image routes', () => {
  beforeEach(() => bucketStore.clear())

  it('requires staff authentication for page uploads', async () => {
    const res = await request(app)
      .post('/api/v1/admin/pdfs/pages?pageNumber=1&width=1&height=1')
      .set('Content-Type', 'image/png')
      .send(png)

    expect(res.status).toBe(401)
  })

  it('stores a page image under a page-only key and serves it publicly', async () => {
    const upload = await request(app)
      .post('/api/v1/admin/pdfs/pages?pageNumber=1&width=1&height=1')
      .set('Content-Type', 'image/png')
      .set('Authorization', `Bearer ${token}`)
      .send(png)

    expect(upload.status).toBe(201)
    const { key, url } = upload.body.data
    // New uploads are tenant-namespaced (t<id>:...) to isolate assets per tenant.
    expect(key).toMatch(/^(?:t\d+:)?page-[a-z0-9-]{36}\.webp$/)
    expect(url).toBe(`/public/act-pages/${key}`)

    const read = await request(app).get(`/api/v1${url}`)
    expect(read.status).toBe(200)
    expect(read.headers['content-type']).toContain('image/png')
    expect(read.headers['cache-control']).toContain('immutable')
    expect(Buffer.compare(read.body, png)).toBe(0)

    const del = await request(app)
      .delete(`/api/v1/admin/pdfs/${key}`)
      .set('Authorization', `Bearer ${token}`)
    expect(del.status).toBe(200)

    const missing = await request(app).get(`/api/v1${url}`)
    expect(missing.status).toBe(404)
  })

  it('refuses PDF bytes and private PDF keys on the public page route', async () => {
    const invalid = await request(app)
      .post('/api/v1/admin/pdfs/pages?pageNumber=1')
      .set('Content-Type', 'image/png')
      .set('Authorization', `Bearer ${token}`)
      .send(Buffer.from('%PDF-1.7 fake pdf'))

    expect(invalid.status).toBe(400)

    const pdfKey = '12345678-1234-1234-1234-123456789012.pdf'
    const read = await request(app).get(`/api/v1/public/act-pages/${pdfKey}`)
    expect(read.status).toBe(404)
  })
})
