import { sendSuccess, sendError } from '../utils/response.js'
import { loginUser, getUserById } from '../services/auth.service.js'
import { env } from '../config/env.js'

export const loginController = async (req, res, next) => {
  try {
    const { email, password } = req.body || {}
    if (!email || !password) {
      return sendError(res, 'Email and password are required', [], 400)
    }

    const result = await loginUser({ email, password })

    // HttpOnly cookies are the primary session transport.
    res.cookie('access_token', result.accessToken, {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: 'strict',
      maxAge: 15 * 60 * 1000, // 15 mins
      path: '/',
    })

    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/',
    })

    return sendSuccess(res, 'Login successful', {
      user: {
        ...result.user,
        tenant: req.tenant ? { id: req.tenant.id, name: req.tenant.name, slug: req.tenant.slug } : null,
      },
      // Returned for backward-compatible clients; cookie auth is preferred.
      token: result.accessToken,
    })
  } catch (error) {
    return sendError(res, error.message || 'Login failed', [], 401)
  }
}

export const getMeController = async (req, res, next) => {
  try {
    if (!req.user || !req.user.id) {
      return sendError(res, 'Unauthorized', [], 401)
    }

    const user = await getUserById(req.user.id)
    if (!user || user.isActive === false) {
      return sendError(res, 'Session invalid. Please sign in again.', [], 401)
    }

    return sendSuccess(res, 'Current user profile fetched', {
      ...user,
      tenant: req.tenant ? { id: req.tenant.id, name: req.tenant.name, slug: req.tenant.slug } : null,
    })
  } catch (error) {
    return next(error)
  }
}

export const logoutController = async (req, res) => {
  res.clearCookie('access_token')
  res.clearCookie('refresh_token')
  return sendSuccess(res, 'Logged out successfully', { loggedOut: true })
}
