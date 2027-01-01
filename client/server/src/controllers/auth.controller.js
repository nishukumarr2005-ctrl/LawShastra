import { sendSuccess, sendError } from '../utils/response.js'
import { loginUser, getUserById, changeUserPassword } from '../services/auth.service.js'
import { env } from '../config/env.js'

const cookieBase = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'none' : 'lax',
  path: '/',
})

export const loginController = async (req, res, next) => {
  try {
    const { email, password } = req.body || {}
    if (!email || !password) {
      return sendError(res, 'Email and password are required', [], 400)
    }

    const result = await loginUser({ email, password })

    // HttpOnly cookies are the primary session transport.
    res.cookie('access_token', result.accessToken, {
      ...cookieBase(),
      maxAge: 15 * 60 * 1000, // 15 mins
    })

    res.cookie('refresh_token', result.refreshToken, {
      ...cookieBase(),
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    })

    return sendSuccess(res, 'Login successful', {
      user: {
        ...result.user,
        tenant: req.tenant ? { id: req.tenant.id, name: req.tenant.name, slug: req.tenant.slug } : null,
      },
      // Also returned for cross-origin clients where cookies may be blocked.
      token: result.accessToken,
    })
  } catch (error) {
    return sendError(res, error.message || 'Login failed', [], 401)
  }
}

export const getMeController = async (req, res, next) => {
  try {
    const user = await getUserById(req.user.id)
    if (!user || user.isActive === false) {
      return sendError(res, 'Session invalid. Please sign in again.', [], 401)
    }

    const tenant = req.tenant ? { id: req.tenant.id, name: req.tenant.name, slug: req.tenant.slug } : null
    return sendSuccess(res, 'Profile fetched successfully', { ...user, tenant })
  } catch (error) {
    return sendError(res, error.message || 'Could not fetch profile', [], 500)
  }
}

export const logoutController = async (_req, res) => {
  const base = cookieBase()
  res.clearCookie('access_token', base)
  res.clearCookie('refresh_token', base)
  return sendSuccess(res, 'Logged out successfully', null)
}

export const changePasswordController = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {}
    await changeUserPassword({
      userId: req.user?.id,
      currentPassword,
      newPassword,
    })
    return sendSuccess(res, 'Password updated successfully. Use your new password next time you sign in.', { changed: true })
  } catch (error) {
    const message = error.message || 'Could not change password'
    const status = /incorrect|required|least 8|different|too long|invalid/i.test(message) ? 400 : 500
    return sendError(res, message, [], status)
  }
}
