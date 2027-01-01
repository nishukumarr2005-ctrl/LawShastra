import React, { createContext, useContext, useEffect, useState } from 'react'
import { adminActions } from '@/features/admin/shared/adminStore'
import { setAuthSession, setTenantSlug } from '@/services/apiClient'

export interface AuthUser {
  id: number
  tenantId?: number
  name: string
  email: string
  role: string
  permissions: string[]
  tenant?: { id: number; name: string; slug: string } | null
}

interface AuthContextValue {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (userData: AuthUser, token?: string) => void
  logout: () => void
  hasPermission: (permission: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem('lawshastra_admin_user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })
  const [isLoading] = useState(false)

  useEffect(() => {
    const isAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
    if (isAdminRoute && user) {
      void adminActions.hydrate()
    }
  }, [user])

  const login = (userData: AuthUser, token?: string) => {
    setUser(userData)
    setTenantSlug(userData.tenant?.slug || '')
    setAuthSession(true, token)
    localStorage.setItem('lawshastra_admin_user', JSON.stringify(userData))
    void adminActions.hydrate()
  }

  const logout = () => {
    setUser(null)
    setAuthSession(false)
    localStorage.removeItem('lawshastra_admin_user')
    localStorage.removeItem('lawshastra_admin_token')
    fetch((import.meta.env.VITE_API_BASE_URL || 'https://lexquora-api.amanj0314.workers.dev/api/v1').replace(/\/$/, '') + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {})
  }

  const hasPermission = (requiredPermission: string): boolean => {
    if (!user || !user.permissions) return false
    if (user.permissions.includes('*')) return true
    return user.permissions.includes(requiredPermission)
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  )
}
