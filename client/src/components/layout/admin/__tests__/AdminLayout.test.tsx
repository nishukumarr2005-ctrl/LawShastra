import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/features/admin/auth/AuthContext'
import { AdminSidebar } from '../AdminSidebar'
import { AdminHeader } from '../AdminHeader'
import { AdminBreadcrumb } from '../AdminBreadcrumb'
import { AdminLayout } from '../AdminLayout'

const withProviders = (ui: React.ReactElement, route = '/admin') => (
  <AuthProvider>
    <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
  </AuthProvider>
)

describe('AdminSidebar Component', () => {
  it('renders all required module groups and items', () => {
    render(withProviders(<AdminSidebar isCollapsed={false} onToggle={vi.fn()} />))

    // Check Branding
    expect(screen.getByText('LEXQUORA')).toBeInTheDocument()

    // Check Module Groups
    expect(screen.getByText('Overview')).toBeInTheDocument()
    expect(screen.getByText('Content Management')).toBeInTheDocument()
    expect(screen.getByText('Website Management')).toBeInTheDocument()
    expect(screen.getByText('User Management')).toBeInTheDocument()
    expect(screen.getByText('System')).toBeInTheDocument()

    // Check Key Nav Items
    expect(screen.getByRole('link', { name: /^dashboard$/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /analytics/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /categories & subcategories/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /articles \/ posts/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /legal resources/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /pages management/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /media library/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /tags & keywords/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /homepage builder/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /banners & sliders/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /navigation menus/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /visibility & display controls/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /seo management/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /users & admins/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /roles & permissions/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /feature flags/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /website settings/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /activity logs/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /notifications/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /backup & maintenance/i })).toBeInTheDocument()
  })

  it('triggers onToggle when collapse button is clicked', () => {
    const handleToggle = vi.fn()
    render(withProviders(<AdminSidebar isCollapsed={false} onToggle={handleToggle} />))

    const toggleBtn = screen.getByRole('button', { name: /toggle sidebar/i })
    fireEvent.click(toggleBtn)
    expect(handleToggle).toHaveBeenCalledTimes(1)
  })
})

describe('AdminHeader Component', () => {
  it('renders search input, notifications bell, and user profile', () => {
    render(withProviders(<AdminHeader onMenuClick={vi.fn()} />))

    expect(screen.getByPlaceholderText(/search legal content, settings/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /notifications/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /user profile menu/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /view website/i })).toBeInTheDocument()
  })
})

describe('AdminBreadcrumb Component', () => {
  it('generates breadcrumbs from current route pathname', () => {
    render(
      <MemoryRouter initialEntries={['/admin/categories']}>
        <AdminBreadcrumb />
      </MemoryRouter>
    )

    expect(screen.getByText('Admin')).toBeInTheDocument()
    expect(screen.getByText('Categories')).toBeInTheDocument()
  })
})

describe('AdminLayout Shell Component', () => {
  it('renders sidebar, header, and page children inside the layout workspace', async () => {
    render(
      withProviders(
        <AdminLayout>
          <div data-testid="admin-page-content">Custom Content Dashboard</div>
        </AdminLayout>,
      ),
    )

    expect(await screen.findByTestId('admin-page-content')).toBeInTheDocument()
    expect(screen.getByText('LEXQUORA')).toBeInTheDocument()
    expect(screen.getByText('Custom Content Dashboard')).toBeInTheDocument()

    // Fixed-height shell keeps the sidebar anchored while only the main column scrolls.
    const shell = screen.getByText('LEXQUORA').closest('aside')?.parentElement?.parentElement
    expect(shell).toHaveClass('h-screen', 'overflow-hidden')
    expect(screen.getByTestId('admin-page-content').closest('.overflow-y-auto')).not.toBeNull()
  })
})
