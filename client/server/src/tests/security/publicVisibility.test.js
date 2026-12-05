import { jest } from '@jest/globals'

const lawFindMany = jest.fn()
const lawFindFirst = jest.fn()
const categoryFindFirst = jest.fn()
const courseFindMany = jest.fn()
const courseFindFirst = jest.fn()

const prisma = {
  law: { findMany: lawFindMany, findFirst: lawFindFirst },
  category: { findFirst: categoryFindFirst },
  course: { findMany: courseFindMany, findFirst: courseFindFirst },
}

// Replace the generated Prisma client accessor so this suite runs without a DB.
jest.unstable_mockModule('../../config/database.js', () => ({
  prisma,
  getPrisma: () => prisma,
  setPrisma: () => {},
}))

const { getPublicLaws, getPublicLawBySlug } = await import('../../services/law.service.js')
const { getPublicCategoryById } = await import('../../services/category.service.js')
const { getPublicCourses, getPublicCourseById } = await import('../../services/course.service.js')

describe('Public read services only expose published / live content', () => {
  beforeEach(() => jest.clearAllMocks())

  it('lists only PUBLISHED laws for public callers', async () => {
    lawFindMany.mockResolvedValue([])

    const result = await getPublicLaws()

    expect(result).toEqual([])
    expect(lawFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'PUBLISHED' } }),
    )
  })

  it('looks up a law by slug with a PUBLISHED constraint', async () => {
    lawFindFirst.mockResolvedValue(null)

    const result = await getPublicLawBySlug('draft-act')

    expect(result).toBeNull()
    expect(lawFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: 'draft-act', status: 'PUBLISHED' } }),
    )
  })

  it('finds a category by id only when it is LIVE and visible on the website', async () => {
    categoryFindFirst.mockResolvedValue(null)

    const result = await getPublicCategoryById(7)

    expect(result).toBeNull()
    expect(categoryFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 7, status: 'LIVE', showOnWebsite: true } }),
    )
  })

  it('lists only PUBLISHED courses for public callers', async () => {
    courseFindMany.mockResolvedValue([])

    const result = await getPublicCourses()

    expect(result).toEqual([])
    expect(courseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'PUBLISHED' } }),
    )
  })

  it('looks up a course by id with a PUBLISHED constraint', async () => {
    courseFindFirst.mockResolvedValue(null)

    const result = await getPublicCourseById(3)

    expect(result).toBeNull()
    expect(courseFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 3, status: 'PUBLISHED' } }),
    )
  })
})
