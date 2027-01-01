import React, { useEffect, useRef, useState } from 'react'
import { Download, Eye, ImagePlus, KeyRound, Settings, Trash2, Upload } from 'lucide-react'
import { adminActions, useAdminStore } from '@/features/admin/shared/adminStore'
import { PageShell, SectionCard, Field, TextInput, SelectInput, TextArea } from '@/features/admin/shared/AdminPrimitives'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Switch'
import { apiRequest, resolveAssetUrl } from '@/services/apiClient'
import { uploadBrandAsset } from '@/services/lawService'
import { splitSiteName } from '@/utils/siteBrand'
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal'

export const WebsiteSettingsPage: React.FC = () => {
  const settings = useAdminStore((s) => s.settings)
  const [draft, setDraft] = useState(settings)
  const [saved, setSaved] = useState(false)
  const [uploading, setUploading] = useState<'logo' | 'favicon' | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [preview, setPreview] = useState<{ src: string; title: string; caption?: string } | null>(null)
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pwBusy, setPwBusy] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const faviconInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setDraft(settings)
  }, [settings])

  const markSaved = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const save = async () => {
    await adminActions.updateSettings(draft)
    markSaved()
  }

  const uploadImage = async (kind: 'logo' | 'favicon', file?: File) => {
    if (!file) return
    const field = kind === 'logo' ? 'logoUrl' : 'faviconUrl'
    setUploading(kind)
    setUploadError('')
    try {
      const stored = await uploadBrandAsset(file)
      setDraft((prev) => ({ ...prev, [field]: stored.url }))
      await adminActions.updateSettings({ [field]: stored.url })
      markSaved()
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not upload image')
    } finally {
      setUploading(null)
      if (logoInputRef.current) logoInputRef.current.value = ''
      if (faviconInputRef.current) faviconInputRef.current.value = ''
    }
  }

  const clearImage = async (kind: 'logo' | 'favicon') => {
    const field = kind === 'logo' ? 'logoUrl' : 'faviconUrl'
    setDraft((prev) => ({ ...prev, [field]: '' }))
    await adminActions.updateSettings({ [field]: '' })
    markSaved()
  }

  const changePassword = async () => {
    setPwMsg(null)
    if (!pw.currentPassword || !pw.newPassword) {
      setPwMsg({ tone: 'err', text: 'Enter your current password and a new password.' })
      return
    }
    if (pw.newPassword.length < 8) {
      setPwMsg({ tone: 'err', text: 'New password must be at least 8 characters.' })
      return
    }
    if (pw.newPassword !== pw.confirmPassword) {
      setPwMsg({ tone: 'err', text: 'New password and confirmation do not match.' })
      return
    }
    setPwBusy(true)
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword },
      })
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPwMsg({ tone: 'ok', text: 'Password updated. Use the new password next time you sign in.' })
    } catch (error) {
      setPwMsg({ tone: 'err', text: error instanceof Error ? error.message : 'Could not change password.' })
    } finally {
      setPwBusy(false)
    }
  }

  const brand = splitSiteName(draft.siteName || 'LexQuora')
  const logoPreview = resolveAssetUrl(draft.logoUrl || '')

  return (
    <PageShell title="Website Settings" subtitle="Configure global site identity and behavior. These values are used across the public website." icon={<Settings className="h-5 w-5 text-amber-500" />} actions={<Button onClick={() => { void save() }}>{saved ? 'Saved' : 'Save Settings'}</Button>}>
      {uploadError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {uploadError}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Identity" description="Public-facing site information">
          <div className="grid gap-4">
            {/* Live brand preview and upload */}
            <div className="rounded-2xl border border-[#EFE7DA] bg-[#FFFDF8] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#25232B]">Website Logo</p>
                  <p className="text-xs text-slate-500">Appears in the header, footer, maintenance screen, printed pages and browser tab.</p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href="/lexquora-logo.svg"
                    download="lexquora-logo.svg"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Full logo (SVG)
                  </a>
                  <a
                    href="/lexquora-mark.svg"
                    download="lexquora-mark.svg"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Icon (SVG)
                  </a>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-[#E2D7C5] bg-white p-4">
                {logoPreview ? (
                  <img src={logoPreview} alt="Current website logo" loading="eager" decoding="async" className="h-12 w-auto max-w-[220px] object-contain" />
                ) : (
                  <div className="flex items-center gap-2.5">
                    <img src="/lexquora-mark.svg" alt="" loading="eager" decoding="async" className="h-10 w-10 rounded-2xl shadow-xs" />
                    <span className="text-xl font-extrabold tracking-tight text-[#25232B]">
                      {brand.lead}
                      {brand.accent && <span className="text-[#FF8A45]">{brand.accent}</span>}
                    </span>
                  </div>
                )}
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => { void uploadImage('logo', e.target.files?.[0]) }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    leftIcon={<Eye className="h-4 w-4" />}
                    onClick={() => setPreview({
                      src: logoPreview || '/lexquora-logo.svg',
                      title: 'Website logo',
                      caption: logoPreview ? 'Current public site logo' : 'Default LexQuora logo',
                    })}
                  >
                    View
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    isLoading={uploading === 'logo'}
                    leftIcon={<Upload className="h-4 w-4" />}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    Upload logo
                  </Button>
                  {draft.logoUrl && (
                    <Button type="button" size="sm" variant="outline" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => { void clearImage('logo') }}>
                      Reset
                    </Button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">PNG, JPEG, WebP or SVG A— up to 5 MB (SVG up to 256 KB). Uploading saves and updates the public site immediately.</p>
            </div>

            <Field label="Site Name" hint="Used in the public header, footer and browser title."><TextInput value={draft.siteName} onChange={(e) => setDraft({ ...draft, siteName: e.target.value })} /></Field>
            <Field label="Tagline"><TextInput value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} /></Field>
            <Field label="Logo URL" hint="Optional. Set automatically by Upload logo, or paste an image URL.">
              <TextInput value={draft.logoUrl || ''} onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })} placeholder="https://..." />
            </Field>
            <Field label="Favicon" hint="Optional. Uses the uploaded logo automatically when left blank.">
              <div className="flex flex-wrap items-center gap-2">
                <TextInput value={draft.faviconUrl || ''} onChange={(e) => setDraft({ ...draft, faviconUrl: e.target.value })} placeholder="/favicon.svg" className="min-w-[200px] flex-1" />
                <input
                  ref={faviconInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => { void uploadImage('favicon', e.target.files?.[0]) }}
                />
                <Button type="button" size="sm" variant="outline" isLoading={uploading === 'favicon'} leftIcon={<ImagePlus className="h-4 w-4" />} onClick={() => faviconInputRef.current?.click()}>
                  Upload icon
                </Button>
                {draft.faviconUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    leftIcon={<Eye className="h-4 w-4" />}
                    onClick={() => setPreview({ src: resolveAssetUrl(draft.faviconUrl || ''), title: 'Favicon', caption: 'Browser tab icon' })}
                  >
                    View
                  </Button>
                )}
              </div>
              {draft.faviconUrl && (
                <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
                  <img
                    src={resolveAssetUrl(draft.faviconUrl)}
                    alt="Current favicon"
                    loading="lazy"
                    decoding="async"
                    className="h-6 w-6 rounded border border-slate-200 bg-white object-contain"
                  />
                  <span>Favicon preview</span>
                </div>
              )}
            </Field>
            <Field label="Support Email"><TextInput type="email" value={draft.supportEmail} onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })} /></Field>
            <Field label="Contact Phone"><TextInput value={draft.contactPhone} onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })} /></Field>
            <Field label="Address" hint="Optional. Used in the footer and contact page when set."><TextArea rows={2} value={draft.address || ''} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></Field>
          </div>
        </SectionCard>
        <SectionCard title="Behavior & SEO" description="Runtime, analytics and default call-to-action">
          <div className="grid gap-4">
            <Field label="Default Theme"><SelectInput value={draft.defaultTheme} onChange={(e) => setDraft({ ...draft, defaultTheme: e.target.value })}><option>Light</option><option>Dark</option><option>System</option></SelectInput></Field>
            <Field label="Analytics ID" hint="Google Analytics / Tag Manager measurement ID, e.g. G-XXXXXXX."><TextInput value={draft.analyticsId || ''} onChange={(e) => setDraft({ ...draft, analyticsId: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Default CTA Label"><TextInput value={draft.defaultCtaLabel || ''} onChange={(e) => setDraft({ ...draft, defaultCtaLabel: e.target.value })} /></Field>
              <Field label="Default CTA Path"><TextInput value={draft.defaultCtaPath || ''} onChange={(e) => setDraft({ ...draft, defaultCtaPath: e.target.value })} /></Field>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-800">
              <div><p className="text-sm font-semibold">Maintenance Mode</p><p className="text-xs text-slate-500">Temporarily disable public access</p></div>
              <Switch checked={draft.maintenanceMode} onCheckedChange={(v) => setDraft({ ...draft, maintenanceMode: v })} />
            </div>
            {draft.maintenanceMode && (
              <Field label="Maintenance Message" hint="Shown to visitors while maintenance mode is on.">
                <TextArea rows={3} value={draft.maintenanceMessage || ''} onChange={(e) => setDraft({ ...draft, maintenanceMessage: e.target.value })} />
              </Field>
            )}
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">Changes are saved to the CMS database and reflected on the public website. Footer-specific content is managed in <strong>Footer Content</strong>.</div>
          </div>
        </SectionCard>

        <SectionCard title="Change Password" description="Update the password for your current admin account.">
          <div className="grid gap-4">
            <Field label="Current password">
              <TextInput type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </Field>
            <Field label="New password" hint="At least 8 characters.">
              <TextInput type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </Field>
            <Field label="Confirm new password">
              <TextInput type="password" autoComplete="new-password" value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} />
            </Field>
            {pwMsg && (
              <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${pwMsg.tone === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>
                {pwMsg.text}
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500">This changes only your own account password.</p>
              <Button type="button" isLoading={pwBusy} leftIcon={<KeyRound className="h-4 w-4" />} onClick={() => { void changePassword() }}>
                Update password
              </Button>
            </div>
          </div>
        </SectionCard>
      </div>
      <ImagePreviewModal
        open={Boolean(preview)}
        src={preview?.src}
        title={preview?.title || 'Image preview'}
        caption={preview?.caption}
        onClose={() => setPreview(null)}
      />
    </PageShell>
  )
}
