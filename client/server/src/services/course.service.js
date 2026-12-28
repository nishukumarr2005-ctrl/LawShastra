import { prisma } from '../config/database.js'
import {
  CONTENT_STATUS,
  contentStatusToDb,
  contentStatusToDisplay,
} from '../config/contentStatus.js'

const toDisplayStatus = contentStatusToDisplay
const toDbStatus = contentStatusToDb

const toDisplayLevel = (level) => {
  if (level === 'BEGINNER') return 'Beginner'
  if (level === 'INTERMEDIATE') return 'Intermediate'
  return 'Advanced'
}

const normalizeCourse = (course) => ({
  ...course,
  category: course.category,
  level: toDisplayLevel(course.level),
  status: toDisplayStatus(course.status),
})

export const getAllCourses = async () => {
  const courses = await prisma.course.findMany({
    orderBy: { id: 'asc' },
  })

  return courses.map(normalizeCourse)
}

/** Published-only listing for unauthenticated public callers. */
export const getPublicCourses = async () => {
  const courses = await prisma.course.findMany({
    where: { status: CONTENT_STATUS.PUBLISHED },
    orderBy: { id: 'asc' },
  })

  return courses.map(normalizeCourse)
}

export const getCourseById = async (id) => {
  const course = await prisma.course.findUnique({ where: { id: Number(id) } })

  if (!course) {
    return null
  }

  return normalizeCourse(course)
}

/** Published-only lookup for unauthenticated public callers. */
export const getPublicCourseById = async (id) => {
  const course = await prisma.course.findFirst({
    where: { id: Number(id), status: CONTENT_STATUS.PUBLISHED },
  })

  return course ? normalizeCourse(course) : null
}

export const createCourse = async (payload = {}) => {
  const course = await prisma.course.create({
    data: {
      title: payload.title || 'New Course',
      category: payload.category || 'Civil Law',
      level: payload.level === 'Intermediate' ? 'INTERMEDIATE' : payload.level === 'Advanced' ? 'ADVANCED' : 'BEGINNER',
      duration: payload.duration || '4 weeks',
      status: toDbStatus(payload.status || 'Draft'),
      summary: payload.summary || '',
    },
  })

  return {
    ...course,
    category: course.category,
    level: toDisplayLevel(course.level),
    status: toDisplayStatus(course.status),
  }
}

export const updateCourse = async (id, payload = {}) => {
  const existing = await prisma.course.findUnique({ where: { id: Number(id) } })

  if (!existing) {
    throw new Error('Course not found')
  }

  const course = await prisma.course.update({
    where: { id: Number(id) },
    data: {
      title: payload.title || existing.title,
      category: payload.category || existing.category,
      level: payload.level === 'Intermediate' ? 'INTERMEDIATE' : payload.level === 'Advanced' ? 'ADVANCED' : 'BEGINNER',
      duration: payload.duration || existing.duration,
      status: payload.status ? toDbStatus(payload.status) : existing.status,
      summary: payload.summary || existing.summary,
    },
  })

  return {
    ...course,
    category: course.category,
    level: toDisplayLevel(course.level),
    status: toDisplayStatus(course.status),
  }
}

export const deleteCourse = async (id) => {
  await prisma.course.delete({ where: { id: Number(id) } })
  return true
}
