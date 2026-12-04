import React, { useEffect, useState } from 'react'
import { Settings } from 'lucide-react'
import { adminActions, useAdminStore } from '@/features/admin/shared/adminStore'
import { PageShell, SectionCard, Field, TextInput, SelectInput, TextArea } from '@/features/admin/shared/AdminPrimitives'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Switch'

export const WebsiteSettingsPage: React.FC = () => {
  const settings = useAdminStore((s) => s.settings)
  const [draft, setDraft] = useState(settings)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setDraft(settings)
  }, [settings])

  const save = async () => { await adminActions.updateSettings(draft); setSaved(true); setTimeout(() => setSaved(false), 2000) }
  return (
    <PageShell title="Website Settings" subtitle="Configure global site identity and behavior. These values are used across the public website." icon={<Settings className="h-5 w-5 text-amber-500" />} actions={<Button onClick={() => { void save() }}>{saved ? 'Saved' : 'Save Settings'}</Button>}>
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Identity" description="Public-facing site information">
          <div className="grid gap-4">
            <Field label="Site Name" hint="Used in the public header, footer and browser title."><TextInput value={draft.siteName} onChange={(e) => setDraft({ ...draft, siteName: e.target.value })} /></Field>
            <Field label="Tagline"><TextInput value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} /></Field>
            <Field label="Logo URL" hint="Shown in the header when set."><TextInput value={draft.logoUrl || ''} onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })} placeholder="https://..." /></Field>
            <Field label="Favicon URL"><TextInput value={draft.faviconUrl || ''} onChange={(e) => setDraft({ ...draft, faviconUrl: e.target.value })} placeholder="/favicon.svg" /></Field>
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
      </div>
    </PageShell>
  )
}
