import React, { useMemo, useRef, useState } from 'react'
import { BookOpen, Plus, Trash2, ChevronDown, ChevronUp, FileUp, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { adminActions, useAdminStore, type AdminLegalResource, type AdminLawChapter } from '@/features/admin/shared/adminStore'
import { PageShell, SectionCard, Toolbar, TextInput, SelectInput, SimpleTable, Pill, ActionButton, Field, TextArea } from '@/features/admin/shared/AdminPrimitives'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { RichTextEditor } from '@/components/ui/RichTextEditor'
import { extractPdf, type PdfExtractionResult } from '@/utils/pdfExtraction'
import { cn } from '@/utils/cn'

const emptyChapter = (): AdminLawChapter => ({ title: '', content: '' })

const empty = (): Partial<AdminLegalResource> => ({
  title: '',
  shortTitle: '',
  slug: '',
  category: 'Civil Law',
  jurisdiction: 'India',
  status: 'Draft',
  summary: '',
  sourceUrl: '',
  sourceLabel: '',
  pdfUrl: '',
  pdfExtractedText: '',
  subcategories: [],
  chapters: [],
})

const parseSubcategories = (value: string) =>
  value.split(',').map((s) => s.trim()).filter(Boolean)

type PdfNotice = { tone: 'success' | 'warning' | 'error'; text: string }

const noticeStyles: Record<PdfNotice['tone'], string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
}

const NoticeIcon: React.FC<{ tone: PdfNotice['tone'] }> = ({ tone }) =>
  tone === 'success' ? (
    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
  ) : (
    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
  )

export const LegalResourcesPage: React.FC = () => {
  const resources = useAdminStore((s) => s.legalResources)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Partial<AdminLegalResource> | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({ 0: true })

  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfProgress, setPdfProgress] = useState<{ file: number; files: number; page: number; total: number } | null>(null)
  const [pdfNotice, setPdfNotice] = useState<PdfNotice | null>(null)
  const [pdfResult, setPdfResult] = useState<PdfExtractionResult | null>(null)
  const [pdfFileNames, setPdfFileNames] = useState<string[]>([])
  const pdfInputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(
    () => resources.filter((r) => `${r.title} ${r.category} ${r.jurisdiction} ${r.slug || ''}`.toLowerCase().includes(q.toLowerCase())),
    [resources, q],
  )

  const resetPdfState = () => {
    setPdfBusy(false)
    setPdfProgress(null)
    setPdfNotice(null)
    setPdfResult(null)
    setPdfFileNames([])
  }

  const openCreate = () => { resetPdfState(); setEditing(empty()); setExpanded({ 0: true }); setOpen(true) }
  const openEdit = (r: AdminLegalResource) => {
    resetPdfState()
    setEditing({
      ...r,
      subcategories: Array.isArray(r.subcategories) ? [...r.subcategories] : [],
      chapters: Array.isArray(r.chapters) ? r.chapters.map((c) => ({ ...c })) : [],
    })
    setExpanded({ 0: true })
    setOpen(true)
  }

  const closeDialog = () => {
    setOpen(false)
    setEditing(null)
    resetPdfState()
  }

  const setField = <K extends keyof AdminLegalResource>(key: K, value: AdminLegalResource[K]) => {
    setEditing((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  const chapters = editing?.chapters || []
  const setChapters = (next: AdminLawChapter[]) => setField('chapters', next)

  const addChapter = () => {
    const next = [...chapters, emptyChapter()]
    setChapters(next)
    setExpanded((e) => ({ ...e, [next.length - 1]: true }))
  }
  const removeChapter = (i: number) => setChapters(chapters.filter((_, idx) => idx !== i))
  const updateChapter = (i: number, patch: Partial<AdminLawChapter>) =>
    setChapters(chapters.map((c, idx) => (idx === i ? { ...c, ...patch } : c)))

  const applyPdfChapters = (mode: 'replace' | 'append') => {
    if (!pdfResult) return
    const incoming = pdfResult.chapters
      .filter((c) => c.content.trim())
      .map((c) => ({ title: c.title, content: c.content }))
    if (!incoming.length) return
    setEditing((prev) => {
      if (!prev) return prev
      const existing = mode === 'append' ? prev.chapters || [] : []
      return { ...prev, chapters: [...existing, ...incoming] }
    })
    if (mode === 'append') {
      setExpanded((e) => ({ ...e, [chapters.length]: true }))
    } else {
      setExpanded({ 0: true })
    }
  }

  const handlePdfFiles = async (selected: File[]) => {
    if (!selected.length) return

    const rejected: string[] = []
    const accepted: File[] = []
    for (const file of selected) {
      if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
        rejected.push(`${file.name}: not a PDF`)
      } else if (file.size > 40 * 1024 * 1024) {
        rejected.push(`${file.name}: larger than 40 MB`)
      } else {
        accepted.push(file)
      }
    }

    if (!accepted.length) {
      setPdfNotice({
        tone: 'error',
        text: `No usable PDFs were selected. ${rejected.join('; ')}`,
      })
      return
    }

    setPdfBusy(true)
    setPdfFileNames(accepted.map((file) => file.name))
    setPdfResult(null)
    setPdfNotice(null)
    setPdfProgress({ file: 1, files: accepted.length, page: 0, total: 0 })

    const succeeded: PdfExtractionResult[] = []
    const failures: string[] = [...rejected]
    let emptyTextCount = 0

    for (let index = 0; index < accepted.length; index += 1) {
      const file = accepted[index]
      setPdfProgress({ file: index + 1, files: accepted.length, page: 0, total: 0 })

      try {
        const result = await extractPdf(file, (progress) =>
          setPdfProgress({ file: index + 1, files: accepted.length, page: progress.page, total: progress.total }),
        )
        if (!result.text.trim()) {
          emptyTextCount += 1
          continue
        }
        succeeded.push(result)
      } catch (error) {
        failures.push(`${file.name}: ${error instanceof Error ? error.message : 'could not be read'}`)
      }
    }

    if (!succeeded.length) {
      setPdfBusy(false)
      setPdfProgress(null)
      setPdfNotice({
        tone: 'error',
        text: emptyTextCount
          ? 'No selectable text was found in the selected PDFs. They are probably scanned documents — upload text-based PDFs or paste the content manually.'
          : `PDF import failed. ${failures.join('; ')}`,
      })
      return
    }

    const combinedChapters = succeeded.flatMap((result) =>
      result.chapters.filter((chapter) => chapter.content.trim()).map((chapter) => ({ ...chapter })),
    )
    const combinedText = succeeded
      .map((result) => result.text.trim())
      .filter(Boolean)
      .join('\n\n')
    const combined: PdfExtractionResult = {
      title: succeeded.find((result) => result.title)?.title || '',
      pageCount: succeeded.reduce((total, result) => total + result.pageCount, 0),
      text: combinedText,
      chapters: combinedChapters,
      stats: succeeded.reduce(
        (total, result) => ({
          characters: total.characters + result.stats.characters,
          headings: total.headings + result.stats.headings,
          paragraphs: total.paragraphs + result.stats.paragraphs,
          lists: total.lists + result.stats.lists,
        }),
        { characters: 0, headings: 0, paragraphs: 0, lists: 0 },
      ),
    }
    setPdfResult(combined)

    const firstFileTitle = accepted[0].name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
    const detectedTitle = combined.title && !/\.(html?|docx?|pdf)$/i.test(combined.title) ? combined.title : ''

    setEditing((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        title: (prev.title || '').trim() ? prev.title : detectedTitle || firstFileTitle,
        pdfExtractedText: combinedText,
        chapters: combinedChapters.length
          ? combinedChapters.map((chapter) => ({ title: chapter.title, content: chapter.content }))
          : prev.chapters,
      }
    })
    setExpanded({ 0: true })
    setPdfBusy(false)
    setPdfProgress(null)

    const pdfCount = succeeded.length
    const chapterCount = combinedChapters.length
    const parts = [
      `${pdfCount} PDF${pdfCount === 1 ? '' : 's'} imported (${combined.pageCount} page${combined.pageCount === 1 ? '' : 's'}) into ${chapterCount} chapter${chapterCount === 1 ? '' : 's'}.`,
    ]
    if (emptyTextCount) parts.push(`${emptyTextCount} had no selectable text.`)
    if (failures.length) parts.push(`Skipped: ${failures.join('; ')}.`)
    parts.push('Review the formatted content below, then save.')

    setPdfNotice({
      tone: failures.length || emptyTextCount ? 'warning' : 'success',
      text: parts.join(' '),
    })
  }

  const save = async () => {
    if (!editing) return
    await adminActions.saveLegalResource(editing)
    closeDialog()
  }

  const rows = filtered.map((r) => [
    <div key="t">
      <div className="font-semibold">{r.title}</div>
      <div className="text-xs text-slate-400">{r.slug || 'no-slug'} · {r.jurisdiction} · {Array.isArray(r.chapters) ? r.chapters.length : 0} chapters</div>
    </div>,
    r.category,
    r.status === 'Published' ? <Pill tone="green">Published</Pill> : r.status === 'Review' ? <Pill tone="amber">Review</Pill> : <Pill>Draft</Pill>,
    <span key="v" className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">
      {(Number(r.views) || 0).toLocaleString()}
    </span>,
    <div key="a" className="flex gap-1">
      <ActionButton onClick={() => openEdit(r)}>Edit</ActionButton>
      <ActionButton tone="danger" onClick={() => { void adminActions.removeLegalResource(r.id) }}>Delete</ActionButton>
    </div>,
  ])

  return (
    <PageShell
      title="Legal Resources"
      subtitle="Manage bare acts, statutes, chapters and content shown on the public portal."
      icon={<BookOpen className="h-5 w-5 text-amber-500" />}
      actions={<Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Add Resource</Button>}
    >
      <SectionCard title="Resources Library" description={`${filtered.length} resources`}>
        <Toolbar left={<TextInput placeholder="Search resources..." value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />} />
        <div className="mt-4"><SimpleTable headers={['Title', 'Category', 'Status', 'Views', 'Actions']} rows={rows} /></div>
      </SectionCard>

      <Dialog
        isOpen={open}
        onClose={closeDialog}
        title={editing?.id ? 'Edit Legal Resource' : 'Add Legal Resource'}
        maxWidth="4xl"
        footer={<><Button variant="ghost" onClick={closeDialog}>Cancel</Button><Button onClick={() => { void save() }}>Save</Button></>}
      >
        {editing && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <FileUp className="h-4 w-4 text-amber-500" />
                    Import from PDF
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Upload one or more bare act PDFs. LexQuora reads each document, detects headings and chapters, and combines them in selection order into the chapter editors below with formatted content (headings, bold/italic, alignment, lists and paragraph spacing). Importing replaces the current chapters; nothing is saved until you press Save.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || [])
                      e.target.value = ''
                      if (files.length) void handlePdfFiles(files)
                    }}
                  />
                  <Button variant="ghost" onClick={() => pdfInputRef.current?.click()} disabled={pdfBusy}>
                    {pdfBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
                    {pdfBusy ? 'Reading PDFs…' : 'Upload PDFs'}
                  </Button>
                </div>
              </div>

              {pdfBusy && (
                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    {pdfProgress && pdfProgress.total > 0 ? (
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all"
                        style={{ width: `${Math.round((pdfProgress.page / pdfProgress.total) * 100)}%` }}
                      />
                    ) : (
                      <div className="h-full w-1/3 animate-pulse rounded-full bg-amber-400" />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {pdfProgress && pdfProgress.files > 1 ? `File ${pdfProgress.file} of ${pdfProgress.files} — ` : ''}
                    {pdfProgress && pdfProgress.total > 0
                      ? `reading page ${pdfProgress.page} of ${pdfProgress.total}…`
                      : 'opening PDF…'}
                  </div>
                </div>
              )}

              {pdfNotice && (
                <div className={cn('mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-5', noticeStyles[pdfNotice.tone])}>
                  <NoticeIcon tone={pdfNotice.tone} />
                  <span>{pdfNotice.text}</span>
                </div>
              )}

              {pdfResult && !pdfBusy && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">
                    {pdfFileNames.length > 1
                      ? `${pdfFileNames[0]} +${pdfFileNames.length - 1} more`
                      : pdfFileNames[0]}
                  </span>
                  {pdfFileNames.length > 1 && (
                    <span>{pdfFileNames.length} PDFs</span>
                  )}
                  <span>{pdfResult.pageCount} pages</span>
                  <span>{pdfResult.stats.headings} headings</span>
                  <span>{pdfResult.stats.paragraphs} paragraphs</span>
                  <span>{pdfResult.stats.characters.toLocaleString()} characters</span>
                  <button
                    type="button"
                    className="font-semibold text-amber-700 hover:underline"
                    onClick={() => applyPdfChapters('append')}
                  >
                    Append extracted chapters instead
                  </button>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" className="sm:col-span-2"><TextInput value={editing.title || ''} onChange={(e) => setField('title', e.target.value)} placeholder="e.g. Code of Civil Procedure, 1908" /></Field>
              <Field label="Short Title"><TextInput value={editing.shortTitle || ''} onChange={(e) => setField('shortTitle', e.target.value)} placeholder="e.g. CPC" /></Field>
              <Field label="Slug"><TextInput value={editing.slug || ''} onChange={(e) => setField('slug', e.target.value)} placeholder="auto if blank (e.g. code-of-civil-procedure-1908)" /></Field>
              <Field label="Category"><SelectInput value={editing.category || 'Civil Law'} onChange={(e) => setField('category', e.target.value)}><option>Civil Law</option><option>Criminal Law</option><option>Constitutional Law</option><option>Banking Law</option><option>Commercial Law</option><option>Other Laws</option></SelectInput></Field>
              <Field label="Jurisdiction"><TextInput value={editing.jurisdiction || ''} onChange={(e) => setField('jurisdiction', e.target.value)} placeholder="India" /></Field>
              <Field label="Status"><SelectInput value={editing.status || 'Draft'} onChange={(e) => setField('status', e.target.value as any)}><option>Draft</option><option>Review</option><option>Published</option></SelectInput></Field>
              <Field label="Subcategories (comma separated)" className="sm:col-span-2"><TextInput value={(editing.subcategories || []).join(', ')} onChange={(e) => setField('subcategories', parseSubcategories(e.target.value))} placeholder="Procedural Law, Civil Remedies, Evidence" /></Field>
              <Field label="Summary" className="sm:col-span-2"><TextArea rows={3} value={editing.summary || ''} onChange={(e) => setField('summary', e.target.value)} /></Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Source URL"><TextInput value={editing.sourceUrl || ''} onChange={(e) => setField('sourceUrl', e.target.value)} placeholder="https://www.indiacode.nic.in/..." /></Field>
              <Field label="Source Label"><TextInput value={editing.sourceLabel || ''} onChange={(e) => setField('sourceLabel', e.target.value)} placeholder="India Code" /></Field>
              <Field label="PDF URL" hint="Public link to the original PDF. Uploading above extracts content but does not host the file." className="sm:col-span-2"><TextInput value={editing.pdfUrl || ''} onChange={(e) => setField('pdfUrl', e.target.value)} placeholder="https://...bare-act.pdf" /></Field>
              <Field label="PDF Extracted Text (optional)" hint="Plain-text version of the PDF, filled automatically on import." className="sm:col-span-2"><TextArea rows={3} value={editing.pdfExtractedText || ''} onChange={(e) => setField('pdfExtractedText', e.target.value)} /></Field>
            </div>

            <div className="rounded-xl border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-slate-800">Chapters / Content</div>
                  <div className="text-xs text-slate-500">Add chapters in order. Each chapter title and content is shown on the public “Bare Act Search” view.</div>
                </div>
                <Button variant="ghost" onClick={addChapter}><Plus className="mr-1 h-4 w-4" />Add Chapter</Button>
              </div>

              {chapters.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">No chapters yet. Click “Add Chapter” to create chapter-wise content, or import a PDF above.</div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {chapters.map((ch, i) => {
                    const isOpen = expanded[i] !== false
                    return (
                      <div key={i} className="bg-white">
                        <div className="flex items-center gap-2 px-4 py-2">
                          <button type="button" className="flex flex-1 items-center gap-2 text-left" onClick={() => setExpanded((e) => ({ ...e, [i]: !isOpen }))}>
                            {isOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">Ch. {i + 1}</span>
                            <span className="truncate text-sm font-medium text-slate-800">{ch.title || 'Untitled chapter'}</span>
                          </button>
                          <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => removeChapter(i)} title="Remove chapter">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {isOpen && (
                          <div className="grid gap-3 px-4 pb-4">
                            <Field label={`Chapter ${i + 1} Title`}>
                              <TextInput value={ch.title} onChange={(e) => updateChapter(i, { title: e.target.value })} placeholder="e.g. Jurisdiction" />
                            </Field>
                            <div>
                              <div className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Content</div>
                              <RichTextEditor
                                value={ch.content || ''}
                                onChange={(html) => updateChapter(i, { content: html })}
                                placeholder="Chapter content / sections text..."
                                minHeight={260}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </PageShell>
  )
}
