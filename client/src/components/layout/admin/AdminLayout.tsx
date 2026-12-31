import React, { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AdminSidebar } from './AdminSidebar'
import { AdminHeader } from './AdminHeader'
import { AdminBreadcrumb } from './AdminBreadcrumb'
import { ToastProvider } from '@/components/ui/Toast'
import { cn } from '@/utils/cn'
import { adminActions, useAdminStore } from '@/features/admin/shared/adminStore'
import { BrandLoader } from '@/components/common/BrandLoader'
import { SiteTour } from '@/features/tour/SiteTour'

export interface AdminLayoutProps {
  children?: React.ReactNode
  className?: string
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children, className }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const hydrated = useAdminStore((s) => s.hydrated)
  const hydrating = useAdminStore((s) => s.hydrating)
  const mainScrollRef = useRef<HTMLDivElement | null>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    void adminActions.hydrate()
  }, [])

  useEffect(() => {
    if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0
  }, [pathname])

  return (
    <ToastProvider>
      <SiteTour />
      {!hydrated && <BrandLoader fullScreen size="lg" label="Loading admin workspace" />}
      {hydrated && hydrating && (
        <div className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-amber-100" aria-hidden="true">
          <div className="h-full w-1/3 animate-[admin-progress_1.1s_ease-in-out_infinite] bg-amber-500" />
        </div>
      )}
      <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 font-sans antialiased">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex shrink-0">
          <AdminSidebar
            isCollapsed={isSidebarCollapsed}
            onToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          />
        </div>

        {/* Mobile Sidebar with backdrop */}
        {isMobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
            <div className="relative z-10 flex">
              <AdminSidebar
                isCollapsed={false}
                onToggle={() => setIsMobileSidebarOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main Content Area — only this column scrolls, so the sidebar stays fixed */}
        <div
          ref={mainScrollRef}
          className="admin-scroll flex h-screen flex-1 flex-col min-w-0 overflow-y-auto"
        >
          <AdminHeader onMenuClick={() => setIsMobileSidebarOpen(true)} />

          <main className={cn('flex-1 w-full min-w-0', className)}>
            <div className="border-b border-slate-200/70 bg-white/70 px-4 py-2.5 dark:border-slate-800/70 dark:bg-slate-900/40 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-7xl">
                <AdminBreadcrumb />
              </div>
            </div>
            <div className="mx-auto max-w-[1600px]">
              {children ?? <Outlet />}
            </div>
          </main>
        </div>
      </div>
    </ToastProvider>
  )
}
