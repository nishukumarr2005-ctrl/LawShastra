import React, { Suspense, lazy } from 'react'
import { Navigate, createBrowserRouter, useLocation } from 'react-router-dom'
import { MainLayout } from '@/components/layout/MainLayout'
const HomePage = lazy(() => import('@/features/home/pages/HomePage').then(m=>({default:m.HomePage})))
const CategoriesPage = lazy(() => import('@/features/categories/pages/CategoriesPage').then(m=>({default:m.CategoriesPage})))
const LawDetailPage = lazy(() => import('@/features/categories/pages/LawDetailPage').then(m=>({default:m.LawDetailPage})))
const PageViewPage = lazy(() => import('@/features/content/pages/PageViewPage').then(m=>({default:m.PageViewPage})))
const ArticlesListPage = lazy(() => import('@/features/content/pages/ArticlesListPage').then(m=>({default:m.ArticlesListPage})))
const ArticleDetailPage = lazy(() => import('@/features/content/pages/ArticleDetailPage').then(m=>({default:m.ArticleDetailPage})))
const NotFoundPage = lazy(() => import('@/components/common/NotFoundPage').then(m=>({default:m.NotFoundPage})))
const AdminLoginPage = lazy(() => import('@/features/admin/pages/AdminLoginPage').then(m=>({default:m.AdminLoginPage})))
import { ProtectedRoute } from '@/components/common/ProtectedRoute'
import { AdminLayout } from '@/components/layout/admin/AdminLayout'
const AdminOverviewPage = lazy(() => import('@/features/admin/dashboard/pages/AdminOverviewPage').then(m=>({default:m.AdminOverviewPage})))
const AnalyticsPage = lazy(() => import('@/features/admin/analytics/pages/AnalyticsPage').then(m=>({default:m.AnalyticsPage})))
const AdminCategoriesPage = lazy(() => import('@/features/admin/categories/pages/AdminCategoriesPage').then(m=>({default:m.AdminCategoriesPage})))
const ArticlesPage = lazy(() => import('@/features/admin/content/pages/ArticlesPage').then(m=>({default:m.ArticlesPage})))
const LegalResourcesPage = lazy(() => import('@/features/admin/content/pages/LegalResourcesPage').then(m=>({default:m.LegalResourcesPage})))
import { PagesManagementPage } from '@/features/admin/content/pages/PagesManagementPage'
const MediaLibraryPage = lazy(() => import('@/features/admin/content/pages/MediaLibraryPage').then(m=>({default:m.MediaLibraryPage})))
import { TagsPage } from '@/features/admin/content/pages/TagsPage'
import { HomepageBuilderPage } from '@/features/admin/website/pages/HomepageBuilderPage'
import { BannersPage } from '@/features/admin/website/pages/BannersPage'
import { MenusPage } from '@/features/admin/website/pages/MenusPage'
import { FooterPage } from '@/features/admin/website/pages/FooterPage'
import { VisibilityPage } from '@/features/admin/website/pages/VisibilityPage'
import { SeoPage } from '@/features/admin/website/pages/SeoPage'
import { UsersPage } from '@/features/admin/users/pages/UsersPage'
import { RolesPage } from '@/features/admin/users/pages/RolesPage'
import { FeatureFlagsPage } from '@/features/admin/system/pages/FeatureFlagsPage'
import { WebsiteSettingsPage } from '@/features/admin/system/pages/WebsiteSettingsPage'
import { TenantManagementPage } from '@/features/admin/system/pages/TenantManagementPage'
const ActivityLogsPage = lazy(() => import('@/features/admin/system/pages/ActivityLogsPage').then(m=>({default:m.ActivityLogsPage})))
const NotificationsPage = lazy(() => import('@/features/admin/system/pages/NotificationsPage').then(m=>({default:m.NotificationsPage})))
import { BackupMaintenancePage } from '@/features/admin/system/pages/BackupMaintenancePage'

/** Redirect legacy paths while keeping query strings and nested segments intact. */
function LegacyRedirect({ prefix, to }: { prefix: string; to: string }) {
  const location = useLocation()
  const suffix = location.pathname.startsWith(prefix) ? location.pathname.slice(prefix.length) : ''
  return <Navigate to={{ pathname: `${to}${suffix}`, search: location.search, hash: location.hash }} replace />
}

const withSuspense = (node: React.ReactElement) => <Suspense fallback={<div className='min-h-[40vh] grid place-items-center text-slate-400 text-sm'>Loading?</div>}>{node}</Suspense>

export const router = createBrowserRouter([
  {
    path: '/admin/login',
    element: withSuspense(<AdminLoginPage  />),
  },
  {
    path: '/admin',
    element: (
      <ProtectedRoute>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: withSuspense(<AdminOverviewPage  />) },
      { path: 'analytics', element: withSuspense(<AnalyticsPage  />) },
      { path: 'activities', element: withSuspense(<ActivityLogsPage  />) },
      { path: 'categories', element: withSuspense(<AdminCategoriesPage  />) },
      { path: 'subcategories', element: withSuspense(<AdminCategoriesPage  />) },
      { path: 'articles', element: withSuspense(<ArticlesPage  />) },
      { path: 'laws', element: withSuspense(<LegalResourcesPage  />) },
      { path: 'pages', element: withSuspense(<PagesManagementPage  />) },
      { path: 'tags', element: withSuspense(<TagsPage  />) },
      { path: 'media', element: withSuspense(<MediaLibraryPage  />) },
      { path: 'homepage-builder', element: withSuspense(<HomepageBuilderPage  />) },
      { path: 'sections', element: withSuspense(<HomepageBuilderPage  />) },
      { path: 'banners', element: withSuspense(<BannersPage  />) },
      { path: 'menus', element: withSuspense(<MenusPage  />) },
      { path: 'footer', element: withSuspense(<FooterPage  />) },
      { path: 'visibility', element: withSuspense(<VisibilityPage  />) },
      { path: 'seo', element: withSuspense(<SeoPage  />) },
      { path: 'redirects', element: withSuspense(<SeoPage  />) },
      { path: 'users', element: withSuspense(<UsersPage  />) },
      { path: 'roles', element: withSuspense(<RolesPage  />) },
      { path: 'permissions', element: withSuspense(<RolesPage  />) },
      { path: 'user-activity', element: withSuspense(<ActivityLogsPage  />) },
      { path: 'feature-flags', element: withSuspense(<FeatureFlagsPage  />) },
      { path: 'settings', element: withSuspense(<WebsiteSettingsPage  />) },
      { path: 'tenants', element: withSuspense(<TenantManagementPage  />) },
      { path: 'audit-logs', element: withSuspense(<ActivityLogsPage  />) },
      { path: 'notifications', element: withSuspense(<NotificationsPage  />) },
      { path: 'backups', element: withSuspense(<BackupMaintenancePage  />) },
      { path: 'maintenance', element: withSuspense(<BackupMaintenancePage  />) },
    ],
  },
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <NotFoundPage />,
    children: [
      {
        index: true,
        element: withSuspense(<HomePage  />),
      },
      {
        path: 'courses',
        element: <Navigate to="/bare-acts" replace />,
      },
      {
        path: 'courses/:courseId',
        element: <Navigate to="/bare-acts" replace />,
      },
      {
        path: 'categories/*',
        element: <LegacyRedirect prefix="/categories" to="/bare-acts" />,
      },
      {
        path: 'bare-acts',
        element: withSuspense(<CategoriesPage  />),
      },
      {
        path: 'bare-acts/:lawSlug',
        element: withSuspense(<LawDetailPage  />),
      },
      {
        path: 'articles',
        element: withSuspense(<ArticlesListPage  />),
      },
      {
        path: 'articles/:slug',
        element: withSuspense(<ArticleDetailPage  />),
      },
      {
        path: 'insights',
        element: <Navigate to="/articles" replace />,
      },
      {
        path: 'pages/:slug',
        element: withSuspense(<PageViewPage  />),
      },
      {
        path: 'about',
        element: withSuspense(<PageViewPage slug="about"  />),
      },
      {
        path: 'contact',
        element: withSuspense(<PageViewPage slug="contact"  />),
      },
      {
        path: 'privacy-policy',
        element: withSuspense(<PageViewPage slug="privacy-policy"  />),
      },
      {
        path: 'terms',
        element: withSuspense(<PageViewPage slug="terms-of-use"  />),
      },
      {
        path: 'terms-of-use',
        element: withSuspense(<PageViewPage slug="terms-of-use"  />),
      },
      {
        path: 'disclaimer',
        element: withSuspense(<PageViewPage slug="disclaimer"  />),
      },
      {
        path: 'faq',
        element: withSuspense(<PageViewPage slug="faq"  />),
      },
      {
        path: '*',
        element: withSuspense(<NotFoundPage  />),
      },
    ],
  },
])
