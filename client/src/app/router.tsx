import { Navigate, createBrowserRouter, useLocation } from 'react-router-dom'
import { MainLayout } from '@/components/layout/MainLayout'
import { HomePage } from '@/features/home/pages/HomePage'
import { CategoriesPage } from '@/features/categories/pages/CategoriesPage'
import { LawDetailPage } from '@/features/categories/pages/LawDetailPage'
import { PageViewPage } from '@/features/content/pages/PageViewPage'
import { ArticlesListPage } from '@/features/content/pages/ArticlesListPage'
import { ArticleDetailPage } from '@/features/content/pages/ArticleDetailPage'
import { NotFoundPage } from '@/components/common/NotFoundPage'
import { AdminLoginPage } from '@/features/admin/pages/AdminLoginPage'
import { ProtectedRoute } from '@/components/common/ProtectedRoute'
import { AdminLayout } from '@/components/layout/admin/AdminLayout'
import { AdminOverviewPage } from '@/features/admin/dashboard/pages/AdminOverviewPage'
import { AnalyticsPage } from '@/features/admin/analytics/pages/AnalyticsPage'
import { AdminCategoriesPage } from '@/features/admin/categories/pages/AdminCategoriesPage'
import { ArticlesPage } from '@/features/admin/content/pages/ArticlesPage'
import { LegalResourcesPage } from '@/features/admin/content/pages/LegalResourcesPage'
import { PagesManagementPage } from '@/features/admin/content/pages/PagesManagementPage'
import { MediaLibraryPage } from '@/features/admin/content/pages/MediaLibraryPage'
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
import { ActivityLogsPage } from '@/features/admin/system/pages/ActivityLogsPage'
import { NotificationsPage } from '@/features/admin/system/pages/NotificationsPage'
import { BackupMaintenancePage } from '@/features/admin/system/pages/BackupMaintenancePage'

/** Redirect legacy paths while keeping query strings and nested segments intact. */
function LegacyRedirect({ prefix, to }: { prefix: string; to: string }) {
  const location = useLocation()
  const suffix = location.pathname.startsWith(prefix) ? location.pathname.slice(prefix.length) : ''
  return <Navigate to={{ pathname: `${to}${suffix}`, search: location.search, hash: location.hash }} replace />
}

export const router = createBrowserRouter([
  {
    path: '/admin/login',
    element: <AdminLoginPage />,
  },
  {
    path: '/admin',
    element: (
      <ProtectedRoute>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <AdminOverviewPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'activities', element: <ActivityLogsPage /> },
      { path: 'categories', element: <AdminCategoriesPage /> },
      { path: 'subcategories', element: <AdminCategoriesPage /> },
      { path: 'articles', element: <ArticlesPage /> },
      { path: 'laws', element: <LegalResourcesPage /> },
      { path: 'pages', element: <PagesManagementPage /> },
      { path: 'tags', element: <TagsPage /> },
      { path: 'media', element: <MediaLibraryPage /> },
      { path: 'homepage-builder', element: <HomepageBuilderPage /> },
      { path: 'sections', element: <HomepageBuilderPage /> },
      { path: 'banners', element: <BannersPage /> },
      { path: 'menus', element: <MenusPage /> },
      { path: 'footer', element: <FooterPage /> },
      { path: 'visibility', element: <VisibilityPage /> },
      { path: 'seo', element: <SeoPage /> },
      { path: 'redirects', element: <SeoPage /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'roles', element: <RolesPage /> },
      { path: 'permissions', element: <RolesPage /> },
      { path: 'user-activity', element: <ActivityLogsPage /> },
      { path: 'feature-flags', element: <FeatureFlagsPage /> },
      { path: 'settings', element: <WebsiteSettingsPage /> },
      { path: 'tenants', element: <TenantManagementPage /> },
      { path: 'audit-logs', element: <ActivityLogsPage /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'backups', element: <BackupMaintenancePage /> },
      { path: 'maintenance', element: <BackupMaintenancePage /> },
    ],
  },
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <NotFoundPage />,
    children: [
      {
        index: true,
        element: <HomePage />,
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
        element: <CategoriesPage />,
      },
      {
        path: 'bare-acts/:lawSlug',
        element: <LawDetailPage />,
      },
      {
        path: 'articles',
        element: <ArticlesListPage />,
      },
      {
        path: 'articles/:slug',
        element: <ArticleDetailPage />,
      },
      {
        path: 'insights',
        element: <Navigate to="/articles" replace />,
      },
      {
        path: 'pages/:slug',
        element: <PageViewPage />,
      },
      {
        path: 'about',
        element: <PageViewPage slug="about" />,
      },
      {
        path: 'contact',
        element: <PageViewPage slug="contact" />,
      },
      {
        path: 'privacy-policy',
        element: <PageViewPage slug="privacy-policy" />,
      },
      {
        path: 'terms',
        element: <PageViewPage slug="terms-of-use" />,
      },
      {
        path: 'terms-of-use',
        element: <PageViewPage slug="terms-of-use" />,
      },
      {
        path: 'disclaimer',
        element: <PageViewPage slug="disclaimer" />,
      },
      {
        path: 'faq',
        element: <PageViewPage slug="faq" />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
])
