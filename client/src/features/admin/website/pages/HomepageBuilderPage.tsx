import React, { useState } from 'react'
import { LayoutTemplate, Plus } from 'lucide-react'
import { adminActions, useAdminStore, type HomepageBlock } from '@/features/admin/shared/adminStore'
import { PageShell, SectionCard, SimpleTable, Pill, ActionButton, Field, TextInput, SelectInput, TextArea } from '@/features/admin/shared/AdminPrimitives'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Switch'

const BLOCK_TYPES = ['Hero', 'Categories', 'Featured', 'Why', 'Instructors', 'Testimonials', 'CTA', 'Custom']

const CONTENT_HINTS: Record<string, string> = {
  Hero: 'Keys: eyebrow, headline, highlightWord, subtitle, searchPlaceholder, searchButtonLabel, quickPills[], stats[], avatars[], featuredKicker, featuredTitle, featuredImage, featuredPoints[], featuredCtaLabel, featuredCtaPath',
  Categories: 'Keys: eyebrow, title, highlightWord, description, buttonLabel, limit',
  Featured: 'Keys: eyebrow, title, highlightWord, description, buttonLabel, tabs[{id,label}], limit',
  Why: 'Keys: eyebrow, title, highlightWord, description, footerLabel, pillars[{icon,accent,title,description,highlight}]',
  Instructors: 'Keys: eyebrow, title, highlightWord, description, items[{name,role,company,bio,avatar,rating,studentsCount,coursesCount,badge}]',
  Testimonials: 'Keys: eyebrow, title, highlightWord, description, items[{name,role,company,content,avatar,rating,courseTaken}]',
  CTA: 'Keys: eyebrow, title, subtitle, primaryLabel, primaryPath, secondaryLabel, secondaryPath, guarantees[], shieldLabel',
}

const blockContentText = (block: Partial<HomepageBlock> | null) => {
  if (!block?.content) return '{}'
  if (typeof block.content === 'string') return block.content
  return JSON.stringify(block.content, null, 2)
}

export const HomepageBuilderPage: React.FC = () => {
  const blocks = useAdminStore((s) => [...s.homepageBlocks].sort((a, b) => a.order - b.order))
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Partial<HomepageBlock> | null>(null)
  const [contentText, setContentText] = useState('{}')
  const [contentError, setContentError] = useState<string | null>(null)

  const openEditor = (block: Partial<HomepageBlock>) => {
    setEditing(block)
    setContentText(blockContentText(block))
    setContentError(null)
    setOpen(true)
  }

  const rows = blocks.map((b) => [
    String(b.order),
    <span key="t" className="font-semibold">{b.title}</span>,
    b.type,
    b.enabled ? <Pill tone="green">Enabled</Pill> : <Pill>Hidden</Pill>,
    <div key="a" className="flex gap-1">
      <ActionButton onClick={() => { void adminActions.saveHomepageBlock({ ...b, enabled: !b.enabled }) }}>{b.enabled ? 'Disable' : 'Enable'}</ActionButton>
      <ActionButton onClick={() => openEditor(b)}>Edit</ActionButton>
      <ActionButton tone="danger" onClick={() => { void adminActions.removeHomepageBlock(b.id) }}>Delete</ActionButton>
    </div>,
  ])

  const save = async () => {
    if (!editing) return
    let content: Record<string, unknown> = {}
    const trimmed = contentText.trim()
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setContentError('Content must be a JSON object, e.g. { "eyebrow": "..." }.')
          return
        }
        content = parsed as Record<string, unknown>
      } catch (error) {
        setContentError(error instanceof Error ? `Invalid JSON: ${error.message}` : 'Invalid JSON.')
        return
      }
    }
    await adminActions.saveHomepageBlock({ ...editing, order: Number(editing.order || 1), content })
    setOpen(false)
    setEditing(null)
    setContentError(null)
  }

  return (
    <PageShell title="Homepage Builder" subtitle="Compose, order and edit homepage sections without code changes." icon={<LayoutTemplate className="h-5 w-5 text-amber-500" />} actions={<Button onClick={() => openEditor({ title: '', type: 'Custom', enabled: true, order: blocks.length + 1, content: {} })}><Plus className="h-4 w-4 mr-2" />Add Block</Button>}>
      <SectionCard title="Homepage Blocks" description="Control visibility, ordering and the copy shown in each section">
        <SimpleTable headers={['Order', 'Block', 'Type', 'Status', 'Actions']} rows={rows} />
      </SectionCard>
      <Dialog isOpen={open} onClose={() => setOpen(false)} title={editing?.id ? 'Edit Block' : 'Add Block'} maxWidth="2xl" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { void save() }}>Save</Button></>}>
        {editing && <div className="grid gap-4">
          <Field label="Title"><TextInput value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
          <Field label="Type"><SelectInput value={editing.type || 'Custom'} onChange={(e) => setEditing({ ...editing, type: e.target.value })}>{BLOCK_TYPES.map((type) => <option key={type}>{type}</option>)}</SelectInput></Field>
          <Field label="Order"><TextInput type="number" min={1} value={editing.order ?? 1} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })} /></Field>
          <Field label="Content (JSON)" hint={CONTENT_HINTS[editing.type || ''] || 'Optional JSON object with section copy. Empty values fall back to the built-in defaults.'}>
            <TextArea rows={12} spellCheck={false} className="font-mono text-xs" value={contentText} onChange={(e) => { setContentText(e.target.value); setContentError(null) }} />
          </Field>
          {contentError && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{contentError}</p>}
          <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-sm font-medium">Enabled</span><Switch checked={!!editing.enabled} onCheckedChange={(v) => setEditing({ ...editing, enabled: v })} /></div>
        </div>}
      </Dialog>
    </PageShell>
  )
}
