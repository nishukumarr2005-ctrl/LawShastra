import React, { useState } from 'react'
import { ImagePlus, Plus } from 'lucide-react'
import { adminActions, useAdminStore, type BannerItem } from '@/features/admin/shared/adminStore'
import { PageShell, SectionCard, SimpleTable, Pill, ActionButton, Field, TextInput, SelectInput, TextArea } from '@/features/admin/shared/AdminPrimitives'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'

const bannerContentText = (banner: Partial<BannerItem> | null) => {
  if (!banner?.content) return '{}'
  if (typeof banner.content === 'string') return banner.content
  return JSON.stringify(banner.content, null, 2)
}

export const BannersPage: React.FC = () => {
  const banners = useAdminStore((s) => s.banners)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Partial<BannerItem> | null>(null)
  const [contentText, setContentText] = useState('{}')
  const [contentError, setContentError] = useState<string | null>(null)

  const openEditor = (banner: Partial<BannerItem>) => {
    setEditing(banner)
    setContentText(bannerContentText(banner))
    setContentError(null)
    setOpen(true)
  }

  const rows = banners.map((b) => [
    <span key="t" className="font-semibold">{b.title}</span>,
    b.location,
    b.link,
    b.status === 'Active' ? <Pill tone="green">Active</Pill> : b.status === 'Scheduled' ? <Pill tone="amber">Scheduled</Pill> : <Pill>Hidden</Pill>,
    <div key="a" className="flex gap-1"><ActionButton onClick={() => openEditor(b)}>Edit</ActionButton><ActionButton tone="danger" onClick={() => { void adminActions.removeBanner(b.id) }}>Delete</ActionButton></div>,
  ])

  const save = async () => {
    if (!editing) return
    let content: Record<string, unknown> = {}
    const trimmed = contentText.trim()
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setContentError('Content must be a JSON object, e.g. { "subtitle": "..." }.')
          return
        }
        content = parsed as Record<string, unknown>
      } catch (error) {
        setContentError(error instanceof Error ? `Invalid JSON: ${error.message}` : 'Invalid JSON.')
        return
      }
    }
    await adminActions.saveBanner({ ...editing, content })
    setOpen(false)
    setEditing(null)
    setContentError(null)
  }

  return (
    <PageShell title="Banners & Sliders" subtitle="Manage promotional banners, their copy and schedule." icon={<ImagePlus className="h-5 w-5 text-amber-500" />} actions={<Button onClick={() => openEditor({ title: '', location: 'Homepage Top', status: 'Active', link: '/bare-acts', content: {}, order: 0, deviceTarget: 'All' })}><Plus className="h-4 w-4 mr-2" />Add Banner</Button>}>
      <SectionCard title="Banners"><SimpleTable headers={['Title', 'Location', 'Link', 'Status', 'Actions']} rows={rows} /></SectionCard>
      <Dialog isOpen={open} onClose={() => setOpen(false)} title={editing?.id ? 'Edit Banner' : 'Add Banner'} maxWidth="2xl" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { void save() }}>Save</Button></>}>
        {editing && <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" className="sm:col-span-2"><TextInput value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
          <Field label="Location"><TextInput value={editing.location || ''} onChange={(e) => setEditing({ ...editing, location: e.target.value })} placeholder="Homepage Top" /></Field>
          <Field label="Link / CTA path"><TextInput value={editing.link || ''} onChange={(e) => setEditing({ ...editing, link: e.target.value })} placeholder="/bare-acts" /></Field>
          <Field label="Image URL" className="sm:col-span-2"><TextInput value={editing.image || ''} onChange={(e) => setEditing({ ...editing, image: e.target.value })} placeholder="https://..." /></Field>
          <Field label="Status"><SelectInput value={editing.status || 'Active'} onChange={(e) => setEditing({ ...editing, status: e.target.value as BannerItem['status'] })}><option>Active</option><option>Scheduled</option><option>Hidden</option></SelectInput></Field>
          <Field label="Device target"><SelectInput value={editing.deviceTarget || 'All'} onChange={(e) => setEditing({ ...editing, deviceTarget: e.target.value })}><option>All</option><option>Desktop</option><option>Tablet</option><option>Mobile</option></SelectInput></Field>
          <Field label="Order"><TextInput type="number" min={0} value={editing.order ?? 0} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })} /></Field>
          <Field label="Start at"><TextInput type="datetime-local" value={editing.startAt ? editing.startAt.slice(0, 16) : ''} onChange={(e) => setEditing({ ...editing, startAt: e.target.value || null })} /></Field>
          <Field label="End at"><TextInput type="datetime-local" value={editing.endAt ? editing.endAt.slice(0, 16) : ''} onChange={(e) => setEditing({ ...editing, endAt: e.target.value || null })} /></Field>
          <Field label="Content (JSON)" className="sm:col-span-2" hint='Keys: subtitle, ctaLabel, ctaPath, theme, imageAlt'>
            <TextArea rows={6} spellCheck={false} className="font-mono text-xs" value={contentText} onChange={(e) => { setContentText(e.target.value); setContentError(null) }} />
          </Field>
          {contentError && <p className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{contentError}</p>}
        </div>}
      </Dialog>
    </PageShell>
  )
}
