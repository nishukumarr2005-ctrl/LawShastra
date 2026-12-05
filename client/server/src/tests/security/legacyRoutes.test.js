import { jest } from '@jest/globals'
import request from 'supertest'
import express from 'express'
import { generateAccessToken } from '../../utils/jwt.js'
import { ROLES, getPermissionsForRole } from '../../config/rbac.js'

// Controllers are replaced with lightweight stubs so these tests exercise only
// authentication/permission wiring and never touch the database.
const okHandler = (_req, res) => res.json({ success: true, message: 'ok', data: {} })

jest.unstable_mockModule('../../controllers/law.controller.js', () => ({
  getLaws: okHandler,
  getLaw: okHandler,
  createLawController: okHandler,
  updateLawController: okHandler,
  deleteLawController: okHandler,
}))

jest.unstable_mockModule('../../controllers/category.controller.js', () => ({
  getCategories: okHandler,
  getCategory: okHandler,
  createCategoryController: okHandler,
  updateCategoryController: okHandler,
  deleteCategoryController: okHandler,
}))

jest.unstable_mockModule('../../controllers/course.controller.js', () => ({
  getCourses: okHandler,
  getCourse: okHandler,
  createCourseController: okHandler,
  updateCourseController: okHandler,
  deleteCourseController: okHandler,
}))

const lawRoutes = (await import('../../routes/law.routes.js')).default
const categoryRoutes = (await import('../../routes/category.routes.js')).default
const courseRoutes = (await import('../../routes/course.routes.js')).default

const buildApp = () => {
  const app = express()
  app.use(express.json())
  app.use('/api/laws', lawRoutes)
  app.use('/api/categories', categoryRoutes)
  app.use('/api/courses', courseRoutes)
  return app
}

const app = buildApp()

const tokenFor = (role) =>
  generateAccessToken({
    id: 1,
    name: `${role} User`,
    email: `${role.toLowerCase()}@lexquora.in`,
    role,
    permissions: getPermissionsForRole(role),
  })

describe('Legacy resource routes are read-only in public and protected for writes', () => {
  it.each([
    ['/laws', 'post'],
    ['/categories', 'post'],
    ['/courses', 'post'],
  ])('rejects unauthenticated %s %s with 401', async (path, method) => {
    const res = await request(app)[method](`/api${path}`).send({ title: 'Hack' })
    expect(res.status).toBe(401)
    expect(res.body.success).toBe(false)
  })

  it.each([
    ['/laws/1', 'put'],
    ['/categories/1', 'put'],
    ['/courses/1', 'put'],
  ])('rejects unauthenticated %s %s with 401', async (path, method) => {
    const res = await request(app)[method](`/api${path}`).send({ title: 'Hack' })
    expect(res.status).toBe(401)
  })

  it.each([
    ['/laws/1', 'delete'],
    ['/categories/1', 'delete'],
    ['/courses/1', 'delete'],
  ])('rejects unauthenticated %s %s with 401', async (path, method) => {
    const res = await request(app)[method](`/api${path}`)
    expect(res.status).toBe(401)
  })

  it('allows an ADMIN to create a legal resource', async () => {
    const res = await request(app)
      .post('/api/laws')
      .set('Authorization', `Bearer ${tokenFor(ROLES.ADMIN)}`)
      .send({ title: 'New Act' })

    expect(res.status).toBe(200)
  })

  it('rejects an ANALYST creating a legal resource with 403', async () => {
    const res = await request(app)
      .post('/api/laws')
      .set('Authorization', `Bearer ${tokenFor(ROLES.ANALYST)}`)
      .send({ title: 'Unauthorized Act' })

    expect(res.status).toBe(403)
    expect(res.body.message).toMatch(/insufficient permissions/i)
  })

  it('rejects deleting a legal resource without laws.delete', async () => {
    const res = await request(app)
      .delete('/api/laws/1')
      .set('Authorization', `Bearer ${tokenFor(ROLES.EDITOR)}`)

    expect(res.status).toBe(403)
  })

  it('allows public GET access to legacy read routes', async () => {
    for (const path of ['/api/laws', '/api/laws/slug/example', '/api/categories', '/api/categories/1', '/api/courses', '/api/courses/1']) {
      const res = await request(app).get(path)
      expect(res.status).toBe(200)
    }
  })
})
