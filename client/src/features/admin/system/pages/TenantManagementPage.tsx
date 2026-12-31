import React, { useCallback, useEffect, useState } from 'react'
import { Building2, Plus, RefreshCw, Trash2, CheckCircle2, AlertCircle, Globe, ArrowRightLeft } from 'lucide-react'
import { apiRequest, getTenantSlug, setTenantSlug } from '@/services/apiClient'
import { useAuth } from '@/features/admin/auth/AuthContext'
import { adminActions } from '@/features/admin/shared/adminStore'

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#7C7784]">Platform</p>
          <h1 className="mt-1 text-2xl font-black tracking-[-0.04em] text-[#171936]">Tenant Management</h1>
          <p className="mt-1 text-sm text-[#5E5B6B]">
            Each tenant has isolated users, laws, categories, settings, branding and uploaded PDF pages.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E7E0D5] bg-white px-3 py-2 text-xs font-bold text-[#373347] hover:bg-[#F8F5EE]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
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

      <div className="rounded-2xl border border-[#EFE7DA] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#373347]">Active workspace</h2>
          <span className="text-xs font-semibold text-[#7C7784]">
            {current ? `#${current.id} · ${current.slug}` : 'Loading...'}
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-[#FFFDF9] p-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4CC] text-[#A87800]">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <div className="text-sm font-bold text-[#171936]">{current?.name || 'LexQuora'}</div>
            <div className="text-xs text-[#7C7784]">
              {current?.domain || 'Default host'} · {current?.plan || 'STANDARD'} · {current?.status || 'ACTIVE'}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#EFE7DA] bg-white p-4">
        <h2 className="mb-4 text-sm font-black uppercase tracking-[0.12em] text-[#373347]">All tenants</h2>
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}
          </div>
        ) : (
          <div className="space-y-3">
            {tenants.map((tenant) => {
              const isCurrent = current?.id === tenant.id
              return (
                <div
                  key={tenant.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#F0EADD] bg-[#FFFDF9] p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2EBFF] text-[#5F42D9]">
                      <Globe className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold text-[#171936]">
                        {tenant.name}
                        {tenant.isDefault && (
                          <span className="rounded-full bg-[#FFF4CC] px-2 py-0.5 text-[9px] font-black uppercase text-[#A87800]">Default</span>
                        )}
                        {isCurrent && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-700">Active</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#7C7784]">
                        #{tenant.id} · /{tenant.slug} · {tenant.domain || 'No domain'} · {tenant.status}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSwitch(tenant)}
                      disabled={isCurrent}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D5] bg-white px-3 py-1.5 text-xs font-bold text-[#373347] hover:bg-[#F8F5EE] disabled:opacity-40"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" /> Switch
                    </button>
                    {isSuperAdmin && !tenant.isDefault && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(tenant)}
                          className="rounded-xl border border-[#E7E0D5] bg-white px-3 py-1.5 text-xs font-bold text-[#373347] hover:bg-[#F8F5EE]"
                        >
                          {tenant.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(tenant)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {isSuperAdmin && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-[#EFE7DA] bg-white p-4">
          <div className="mb-4 flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#A87800]" />
            <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#373347]">Create new tenant</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[#5E5B6B]">
              Tenant name
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Bharat Legal Academy"
                className="mt-1.5 w-full rounded-xl border border-[#E7E0D5] bg-[#FFFDF9] px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-[#171936] outline-none focus:border-amber-500"
              />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5E5B6B]">
              Slug (URL / header)
              <input
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="bharat-legal"
                className="mt-1.5 w-full rounded-xl border border-[#E7E0D5] bg-[#FFFDF9] px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-[#171936] outline-none focus:border-amber-500"
              />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5E5B6B]">
              Custom domain (optional)
              <input
                value={form.domain}
                onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
                placeholder="legal.example.in"
                className="mt-1.5 w-full rounded-xl border border-[#E7E0D5] bg-[#FFFDF9] px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-[#171936] outline-none focus:border-amber-500"
              />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5E5B6B]">
              Admin email (optional)
              <input
                type="email"
                value={form.adminEmail}
                onChange={(e) => setForm((f) => ({ ...f, adminEmail: e.target.value }))}
                placeholder="admin@bharat-legal.in"
                className="mt-1.5 w-full rounded-xl border border-[#E7E0D5] bg-[#FFFDF9] px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-[#171936] outline-none focus:border-amber-500"
              />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5E5B6B] sm:col-span-2">
              Admin password (optional, defaults to Admin@1234)
              <input
                type="password"
                value={form.adminPassword}
                onChange={(e) => setForm((f) => ({ ...f, adminPassword: e.target.value }))}
                placeholder="At least 8 characters"
                className="mt-1.5 w-full rounded-xl border border-[#E7E0D5] bg-[#FFFDF9] px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-[#171936] outline-none focus:border-amber-500"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#171936] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> {saving ? 'Creating...' : 'Create tenant'}
          </button>
        </form>
      )}
    </div>
  )
}
