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
      return {
        value: item.value.buffer.slice(item.value.byteOffset, item.value.byteOffset + item.value.byteLength),
        metadata: item.metadata,
      }
    },
    async delete(key) {
      bucketStore.delete(key)
    },
  }),
}))

const { adminAssetRoutes, publicAssetRoutes } = await import('../../routes/assetStorage.routes.js')
const { generateAccessToken } = await import('../../utils/jwt.js')
const { PERMISSIONS } = await import('../../config/rbac.js')

const app = express()
app.use('/api/v1/admin/assets', adminAssetRoutes)
app.use('/api/v1/public/assets', publicAssetRoutes)

// 1x1 PNG
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW0sAAAAASUVORK5CYII=',
  'base64',
)
const token = generateAccessToken({
  sub: 'test-admin',
  permissions: [PERMISSIONS.MEDIA_UPLOAD],
})

describe('Uploaded brand logo / favicon routes', () => {
  beforeEach(() => bucketStore.clear())

  it('requires staff authentication for image uploads', async () => {
    const res = await request(app)
      .post('/api/v1/admin/assets')
      .set('Content-Type', 'image/png')
      .send(png)

    expect(res.status).toBe(401)
  })

  it('stores an uploaded logo under a public-only key and serves it publicly', async () => {
    const upload = await request(app)
      .post('/api/v1/admin/assets')
      .set('Content-Type', 'image/png')
      .set('Authorization', `Bearer ${token}`)
      .send(png)

    expect(upload.status).toBe(201)
    const { key, url } = upload.body.data
    // New uploads are tenant-namespaced (t<id>:...) to isolate brand assets per tenant.
    expect(key).toMatch(/^(?:t\d+:)?logo-[a-z0-9-]{36}\.png$/)
    expect(url).toBe(`/public/assets/${key}`)

    const read = await request(app).get(`/api/v1${url}`)
    expect(read.status).toBe(200)
    expect(read.headers['content-type']).toContain('image/png')
    expect(read.headers['cache-control']).toContain('immutable')
    expect(Buffer.compare(read.body, png)).toBe(0)
  })

  it('accepts a safe SVG logo and rejects unsafe SVG or non-image bytes', async () => {
    const safeSvg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>'
    const ok = await request(app)
      .post('/api/v1/admin/assets')
      .set('Content-Type', 'image/svg+xml')
      .set('Authorization', `Bearer ${token}`)
      .send(safeSvg)
    expect(ok.status).toBe(201)
    expect(ok.body.data.key).toMatch(/^(?:t\d+:)?logo-[a-z0-9-]{36}\.svg$/)
    const read = await request(app).get(`/api/v1${ok.body.data.url}`)
    expect(read.status).toBe(200)
    expect(read.headers['content-type']).toContain('image/svg+xml')

    const unsafeSvg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    const badSvg = await request(app)
      .post('/api/v1/admin/assets')
      .set('Content-Type', 'image/svg+xml')
      .set('Authorization', `Bearer ${token}`)
      .send(unsafeSvg)
    expect(badSvg.status).toBe(400)

    const badBytes = await request(app)
      .post('/api/v1/admin/assets')
      .set('Content-Type', 'image/png')
      .set('Authorization', `Bearer ${token}`)
      .send(Buffer.from('%PDF-1.7 fake pdf'))
    expect(badBytes.status).toBe(400)
  })

  it('never serves private PDF keys through the public asset route', async () => {
    const pdfKey = '12345678-1234-1234-1234-123456789012.pdf'
    const res = await request(app).get(`/api/v1/public/assets/${pdfKey}`)
    expect(res.status).toBe(404)
  })
})
