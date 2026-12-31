import React, { useCallback, useEffect, useState } from 'react'
import {
  Building2,
  Plus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Globe,
  ArrowRightLeft,
  PauseCircle,
  PlayCircle,
  Layers,
} from 'lucide-react'
import { apiRequest, getTenantSlug, setTenantSlug } from '@/services/apiClient'
import { useAuth } from '@/features/admin/auth/AuthContext'
import { adminActions } from '@/features/admin/shared/adminStore'
import { BrandLoader } from '@/components/common/BrandLoader'

export interface TenantRecord {
  id: number
  name: string
  slug: string
  domain?: string | null
  status: 'ACTIVE' | 'SUSPENDED'
  plan: string
  isDefault: boolean
  createdAt?: string
}

const emptyForm = {
  name: '',
  slug: '',
  domain: '',
  adminEmail: '',
  adminPassword: '',
}

const inputClass =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-3 focus:ring-amber-500/15'

const labelClass = 'block text-[11px] font-bold uppercase tracking-wider text-slate-500'

export const TenantManagementPage: React.FC = () => {
  const { user } = useAuth()
  const isSuperAdmin = user?.role === 'SUPER_ADMIN'
  const [tenants, setTenants] = useState<TenantRecord[]>([])
  const [current, setCurrent] = useState<TenantRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [list, currentTenant] = await Promise.all([
        apiRequest<TenantRecord[]>('/admin/tenants').catch(() => [] as TenantRecord[]),
        apiRequest<TenantRecord>('/admin/tenants/current'),
      ])
      setTenants(Array.isArray(list) ? list : [])
      setCurrent(currentTenant || null)
    } catch (err: any) {
      setError(err?.message || 'Failed to load tenants')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      const created = await apiRequest<TenantRecord>('/admin/tenants', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          slug: form.slug.trim() || undefined,
          domain: form.domain.trim() || null,
          adminEmail: form.adminEmail.trim() || undefined,
          adminPassword: form.adminPassword || undefined,
        },
      })
      setSuccess(`Created tenant "${created.name}" (slug: ${created.slug})`)
      setForm(emptyForm)
      await load()
    } catch (err: any) {
      setError(err?.message || 'Could not create tenant')
    } finally {
      setSaving(false)
    }
  }

  const handleSwitch = async (tenant: TenantRecord) => {
    setError(null)
    setSuccess(null)
    if (!isSuperAdmin && tenant.slug !== getTenantSlug()) {
      setError('Only a super administrator can switch tenants.')
      return
    }
    setTenantSlug(tenant.slug)
    setSuccess(`Active tenant switched to "${tenant.name}". Reloading workspace...`)
    await adminActions.hydrate()
    await load()
    window.location.assign(`/admin?tenant=${encodeURIComponent(tenant.slug)}`)
  }

  const handleDelete = async (tenant: TenantRecord) => {
    if (!window.confirm(`Delete tenant "${tenant.name}" and all of its content, users and uploaded files?`)) {
      return
    }
    setError(null)
    setSuccess(null)
    try {
      await apiRequest(`/admin/tenants/${tenant.id}`, { method: 'DELETE' })
      setSuccess(`Deleted tenant "${tenant.name}"`)
      await load()
    } catch (err: any) {
      setError(err?.message || 'Could not delete tenant')
    }
  }

  const handleToggleStatus = async (tenant: TenantRecord) => {
    try {
      await apiRequest(`/admin/tenants/${tenant.id}`, {
        method: 'PUT',
        body: { status: tenant.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' },
      })
      await load()
    } catch (err: any) {
      setError(err?.message || 'Could not update tenant')
    }
  }

  return (
    <div className="space-y-6 p-5 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-amber-600">
            <Layers className="h-3.5 w-3.5" /> Platform
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-[-0.04em] text-slate-900">Tenant Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Each workspace has isolated users, laws, categories, settings, branding and uploaded PDF pages.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div role="status" className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <div className="grid min-h-[280px] place-items-center rounded-2xl border border-slate-200 bg-white">
          <BrandLoader size="md" label="Loading workspaces" />
        </div>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-amber-400 to-amber-600" aria-hidden="true" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-amber-100 text-amber-700">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">Active Workspace</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="text-base font-black text-slate-900">{current?.name || 'LexQuora'}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      #{current?.id ?? 1} · {current?.slug || 'lexquora'}
                    </span>
                    {current?.isDefault && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase text-amber-800">Default</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {current?.domain || 'Default host'} · {current?.plan || 'STANDARD'} · {current?.status || 'ACTIVE'}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">All Tenants</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-600">
                {tenants.length}
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {tenants.map((tenant) => {
                const isCurrent = current?.id === tenant.id
                return (
                  <article
                    key={tenant.id}
                    className={`flex flex-col gap-3 rounded-xl border p-4 transition-all ${
                      isCurrent
                        ? 'border-amber-300 bg-amber-50/40 shadow-xs'
                        : 'border-slate-200 bg-slate-50/40 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
                        <Globe className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-sm font-bold text-slate-900">{tenant.name}</h3>
                          {tenant.isDefault && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-black uppercase text-amber-800">Default</span>
                          )}
                          {isCurrent && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-700">Active</span>
                          )}
                          {tenant.status === 'SUSPENDED' && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[9px] font-black uppercase text-rose-700">Suspended</span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          #{tenant.id} · /{tenant.slug} · {tenant.domain || 'No domain'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
                      <button
                        type="button"
                        onClick={() => void handleSwitch(tenant)}
                        disabled={isCurrent}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" /> {isCurrent ? 'Current' : 'Switch'}
                      </button>
                      {isSuperAdmin && !tenant.isDefault && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(tenant)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                          >
                            {tenant.status === 'ACTIVE' ? (
                              <><PauseCircle className="h-3.5 w-3.5" /> Suspend</>
                            ) : (
                              <><PlayCircle className="h-3.5 w-3.5" /> Activate</>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(tenant)}
                            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>

          {isSuperAdmin && (
            <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-100 text-amber-700">
                  <Plus className="h-4 w-4" />
                </span>
                <h2 className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Create New Tenant</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className={labelClass}>
                  Tenant name
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Bharat Legal Academy"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Slug (URL / header)
                  <input
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                    placeholder="bharat-legal"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Custom domain (optional)
                  <input
                    value={form.domain}
                    onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
                    placeholder="legal.example.in"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Admin email (optional)
                  <input
                    type="email"
                    value={form.adminEmail}
                    onChange={(e) => setForm((f) => ({ ...f, adminEmail: e.target.value }))}
                    placeholder="admin@bharat-legal.in"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Admin password (optional, defaults to Admin@1234)
                  <input
                    type="password"
                    value={form.adminPassword}
                    onChange={(e) => setForm((f) => ({ ...f, adminPassword: e.target.value }))}
                    placeholder="At least 8 characters"
                    className={inputClass}
                  />
                </label>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-400">A new tenant starts with its own admin user, settings and isolated storage.</p>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" /> {saving ? 'Creating...' : 'Create tenant'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  )
}
