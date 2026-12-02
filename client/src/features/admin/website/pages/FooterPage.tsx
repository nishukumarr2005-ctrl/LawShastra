import React, { useEffect, useMemo, useState } from 'react'
import { PanelBottom, Plus, Trash2 } from 'lucide-react'
import { adminActions, useAdminStore, type MenuItem } from '@/features/admin/shared/adminStore'
import {
  PageShell,
  SectionCard,
  SimpleTable,
  Pill,
  ActionButton,
  Field,
  TextInput,
  TextArea,
  SelectInput,
} from '@/features/admin/shared/AdminPrimitives'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Switch'
import type { FooterConfig } from '@/types/site'

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)))

export const FooterPage: React.FC = () => {
  const settings = useAdminStore((s) => s.settings)
  const menus = useAdminStore((s) => s.menus)

  const [draft, setDraft] = useState<FooterConfig>(settings.footer)
  const [saved, setSaved] = useState(false)

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Partial<MenuItem> | null>(null)

  // Re-sync the form when the store hydrates or a saved value comes back.
  useEffect(() => {
    setDraft(settings.footer)
  }, [settings.footer])

  const footerMenus = useMemo(
    () =>
      menus
        .filter((m) => String(m.location || '').toLowerCase() === 'footer')
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [menus]
  )

  const existingSections = unique(footerMenus.map((m) => m.section || 'General'))
  const sectionOptions = existingSections.length > 0 ? existingSections : ['General']

  const socialLinks = draft.socialLinks || []

  const save = async () => {
    await adminActions.updateSettings({ footer: draft })
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2000)
  }

  const updateSocial = (index: number, patch: { platform?: string; url?: string }) => {
    setDraft((prev) => ({
      ...prev,
      socialLinks: (prev.socialLinks || []).map((link, i) =>
        i === index ? { ...link, ...patch } : link
      ),
    }))
  }

  const removeSocial = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      socialLinks: (prev.socialLinks || []).filter((_, i) => i !== index),
    }))
  }

  const addSocial = () => {
    setDraft((prev) => ({
      ...prev,
      socialLinks: [...(prev.socialLinks || []), { platform: 'website', url: '' }],
    }))
  }

  const openCreate = () => {
    setEditing({
      label: '',
      path: '/',
      location: 'Footer',
      section: sectionOptions[0] || 'General',
      visible: true,
      order: footerMenus.length + 1,
    })
    setOpen(true)
  }

  const saveMenu = async () => {
    if (!editing) return
    await adminActions.saveMenu({
      ...editing,
      location: 'Footer',
      section: editing.section || 'General',
      order: Number(editing.order) || 1,
    })
    setOpen(false)
    setEditing(null)
  }

  const linkRows = footerMenus.map((item) => [
    <Pill tone="blue">{item.section || 'General'}</Pill>,
    String(item.order),
    <span className="font-semibold">{item.label}</span>,
    <span className="font-mono text-xs text-slate-500">{item.path}</span>,
    item.visible ? <Pill tone="green">Visible</Pill> : <Pill>Hidden</Pill>,
    <div key="actions" className="flex gap-1">
      <ActionButton
        onClick={() => {
          setEditing(item)
          setOpen(true)
        }}
      >
        Edit
      </ActionButton>
      <ActionButton tone="danger" onClick={() => { void adminActions.removeMenu(item.id) }}>
        Delete
      </ActionButton>
    </div>,
  ])

  return (
    <PageShell
      title="Footer Content"
      subtitle="Manage everything shown in the public website footer — brand copy, newsletter, social links and link columns."
      icon={<PanelBottom className="h-5 w-5 text-amber-500" />}
      actions={
        <Button onClick={() => { void save() }}>{saved ? 'Saved' : 'Save Footer'}</Button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Brand & Legal" description="Shown next to the footer logo.">
          <div className="grid gap-4">
            <Field label="Brand Description">
              <TextArea
                rows={4}
                value={draft.brandDescription}
                onChange={(e) => setDraft({ ...draft, brandDescription: e.target.value })}
                placeholder="Short description of the website..."
              />
            </Field>
            <Field label="Copyright Text" hint="Use {year} to insert the current year automatically.">
              <TextInput
                value={draft.copyrightText}
                onChange={(e) => setDraft({ ...draft, copyrightText: e.target.value })}
              />
            </Field>
            <Field label="Credit / Bottom Bar Text">
              <TextInput
                value={draft.creditText}
                onChange={(e) => setDraft({ ...draft, creditText: e.target.value })}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard title="Newsletter Callout" description="The highlighted signup bar above the footer links.">
          <div className="grid gap-4">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold">Show Newsletter</p>
                <p className="text-xs text-slate-500">Display the signup callout in the footer</p>
              </div>
              <Switch
                checked={!!draft.newsletterEnabled}
                onCheckedChange={(checked) => setDraft({ ...draft, newsletterEnabled: checked })}
              />
            </div>
            <Field label="Badge">
              <TextInput
                value={draft.newsletterBadge}
                onChange={(e) => setDraft({ ...draft, newsletterBadge: e.target.value })}
              />
            </Field>
            <Field label="Heading">
              <TextInput
                value={draft.newsletterTitle}
                onChange={(e) => setDraft({ ...draft, newsletterTitle: e.target.value })}
              />
            </Field>
            <Field label="Subheading">
              <TextArea
                rows={2}
                value={draft.newsletterSubtitle}
                onChange={(e) => setDraft({ ...draft, newsletterSubtitle: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Email Placeholder">
                <TextInput
                  value={draft.newsletterPlaceholder}
                  onChange={(e) => setDraft({ ...draft, newsletterPlaceholder: e.target.value })}
                />
              </Field>
              <Field label="Button Label">
                <TextInput
                  value={draft.newsletterButtonLabel}
                  onChange={(e) => setDraft({ ...draft, newsletterButtonLabel: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Success Message">
              <TextInput
                value={draft.newsletterSuccessMessage}
                onChange={(e) => setDraft({ ...draft, newsletterSuccessMessage: e.target.value })}
              />
            </Field>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Social Links"
        description="Icons shown under the brand description. Leave the URL empty to remove a link."
        actions={
          <Button variant="outline" size="sm" onClick={addSocial}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add Social Link
          </Button>
        }
      >
        {socialLinks.length === 0 ? (
          <p className="text-sm text-slate-500">No social links configured.</p>
        ) : (
          <div className="space-y-3">
            {socialLinks.map((link, index) => (
              <div key={index} className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-end dark:border-slate-800">
                <Field label="Platform" className="sm:w-44">
                  <SelectInput
                    value={link.platform}
                    onChange={(e) => updateSocial(index, { platform: e.target.value })}
                  >
                    <option value="x">X / Twitter</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="youtube">YouTube</option>
                    <option value="instagram">Instagram</option>
                    <option value="github">GitHub</option>
                    <option value="website">Website</option>
                  </SelectInput>
                </Field>
                <Field label="URL" className="flex-1">
                  <TextInput
                    value={link.url}
                    onChange={(e) => updateSocial(index, { url: e.target.value })}
                    placeholder="https://..."
                  />
                </Field>
                <ActionButton tone="danger" onClick={() => removeSocial(index)}>
                  <Trash2 className="h-4 w-4" />
                </ActionButton>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Footer Link Columns"
        description="Links are grouped into columns by their section name."
        actions={
          <Button variant="outline" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add Footer Link
          </Button>
        }
      >
        <SimpleTable
          headers={['Column', 'Order', 'Label', 'Path', 'Visibility', 'Actions']}
          rows={linkRows}
          empty="No footer links yet. Add links to build the public footer columns."
        />
      </SectionCard>

      <Dialog
        isOpen={open}
        onClose={() => setOpen(false)}
        title={editing?.id ? 'Edit Footer Link' : 'Add Footer Link'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => { void saveMenu() }}>Save</Button>
          </>
        }
      >
        {editing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Label">
              <TextInput
                value={editing.label || ''}
                onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                placeholder="e.g. Civil Law"
              />
            </Field>
            <Field label="Path / URL">
              <TextInput
                value={editing.path || ''}
                onChange={(e) => setEditing({ ...editing, path: e.target.value })}
                placeholder="/categories or https://..."
              />
            </Field>
            <Field label="Column" hint="Links with the same column name appear together.">
              <TextInput
                list="footer-column-options"
                value={editing.section || 'General'}
                onChange={(e) => setEditing({ ...editing, section: e.target.value })}
              />
              <datalist id="footer-column-options">
                {unique([...sectionOptions, 'Explore Topics', 'Platform', 'Resources', 'General']).map((section) => (
                  <option key={section} value={section} />
                ))}
              </datalist>
            </Field>
            <Field label="Order">
              <TextInput
                type="number"
                min={1}
                value={editing.order ?? 1}
                onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })}
              />
            </Field>
            <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold">Visible</p>
                <p className="text-xs text-slate-500">Show this link on the public website</p>
              </div>
              <Switch
                checked={!!editing.visible}
                onCheckedChange={(checked) => setEditing({ ...editing, visible: checked })}
              />
            </div>
          </div>
        )}
      </Dialog>
    </PageShell>
  )
}
