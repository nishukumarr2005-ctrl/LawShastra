import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileUp,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  GripVertical,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  RotateCcw,
  FileText,
  X,
} from 'lucide-react'
import {
  adminActions,
  useAdminStore,
  type AdminLegalResource,
  type AdminLawChapter,
  type AdminPdfFile,
  type PendingPdfUpload,
} from '@/features/admin/shared/adminStore'
import { PageShell, SectionCard, Toolbar, TextInput, SelectInput, SimpleTable, Pill, ActionButton, Field, TextArea } from '@/features/admin/shared/AdminPrimitives'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { RichTextEditor } from '@/components/ui/RichTextEditor'
import { extractPdf, type PdfExtractionResult } from '@/utils/pdfExtraction'
import { convertPdfToHtmlApi } from '@/services/lawService'
import { countConvertedPdfPages, mergeConvertedPdfHtml } from '@/utils/pdfHtmlMerge'
import { cn } from '@/utils/cn'

type ChapterDraft = AdminLawChapter & {
  _uid: string
  _isNew?: boolean
  _batchId?: string
}

type ResourceDraft = Omit<Partial<AdminLegalResource>, 'chapters'> & {
  chapters?: ChapterDraft[]
  pendingPdfFiles?: PendingPdfUpload[]
}

type DropTarget = {
  uid: string
  position: 'before' | 'after'
}

type ImportBatchUndo = {
  batchId: string
  previousExtractedText: string
  previousPdfHtml: string
  addedCount: number
}

let chapterUidSeq = 0
const nextChapterUid = () => `ch-${++chapterUidSeq}-${Date.now().toString(36)}`

const toChapterDraft = (
  ch: Partial<AdminLawChapter>,
  options?: { isNew?: boolean; batchId?: string },
): ChapterDraft => ({
  ...ch,
  title: ch.title || '',
  content: ch.content || '',
  _uid: nextChapterUid(),
  ...(options?.isNew ? { _isNew: true } : {}),
  ...(options?.batchId ? { _batchId: options.batchId } : {}),
})

const emptyChapter = (): ChapterDraft => toChapterDraft({ title: '', content: '' })

const empty = (): ResourceDraft => ({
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
  pdfHtml: '',
  pdfs: [],
  pendingPdfFiles: [],
  subcategories: [],
  chapters: [],
})

const parseSubcategories = (value: string) =>
  value.split(',').map((s) => s.trim()).filter(Boolean)

const formatBytes = (bytes?: number) => {
  const value = Number(bytes) || 0
  if (!value) return ''
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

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
  const [editing, setEditing] = useState<ResourceDraft | null>(null)
  const editingRef = useRef<ResourceDraft | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  useEffect(() => {
    editingRef.current = editing
  }, [editing])

  const [pdfBusy, setPdfBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pdfDragOver, setPdfDragOver] = useState(false)
  const [pdfProgress, setPdfProgress] = useState<{ file: number; files: number; page: number; total: number } | null>(null)
  const [pdfNotice, setPdfNotice] = useState<PdfNotice | null>(null)
  const [pdfResult, setPdfResult] = useState<PdfExtractionResult | null>(null)
  const [pdfFileNames, setPdfFileNames] = useState<string[]>([])
  const [lastImport, setLastImport] = useState<ImportBatchUndo | null>(null)
  const [showHtmlPreview, setShowHtmlPreview] = useState(false)
  const pdfInputRef = useRef<HTMLInputElement>(null)

  const [draggedUid, setDraggedUid] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)
  const [recentlyMovedUid, setRecentlyMovedUid] = useState<string | null>(null)
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const moveHighlightTimerRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (moveHighlightTimerRef.current) window.clearTimeout(moveHighlightTimerRef.current)
    },
    [],
  )

  const filtered = useMemo(
    () => resources.filter((r) => `${r.title} ${r.category} ${r.jurisdiction} ${r.slug || ''}`.toLowerCase().includes(q.toLowerCase())),
    [resources, q],
  )

  const resetPdfState = () => {
    setPdfBusy(false)
    setSaving(false)
    setPdfDragOver(false)
    setPdfProgress(null)
    setPdfNotice(null)
    setPdfResult(null)
    setPdfFileNames([])
    setLastImport(null)
    setShowHtmlPreview(false)
    setDraggedUid(null)
    setDropTarget(null)
    setRecentlyMovedUid(null)
  }

  const openCreate = () => {
    resetPdfState()
    setEditing(empty())
    setExpanded({})
    setOpen(true)
  }

  const openEdit = (r: AdminLegalResource) => {
    resetPdfState()
    const draftChapters = Array.isArray(r.chapters) ? r.chapters.map((c) => toChapterDraft(c)) : []
    setEditing({
      ...r,
      subcategories: Array.isArray(r.subcategories) ? [...r.subcategories] : [],
      pdfs: Array.isArray(r.pdfs) ? [...r.pdfs] : [],
      pendingPdfFiles: [],
      chapters: draftChapters,
    })
    setExpanded({})
    setOpen(true)
  }

  const closeDialog = () => {
    setOpen(false)
    setEditing(null)
    resetPdfState()
  }

  const setField = <K extends keyof ResourceDraft>(key: K, value: ResourceDraft[K]) => {
    setEditing((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  const chapters = editing?.chapters || []
  const storedPdfs = editing?.pdfs || []
  const pendingPdfs = editing?.pendingPdfFiles || []
  const setChapters = (next: ChapterDraft[]) => setField('chapters', next)

  const removeStoredPdf = (target: AdminPdfFile) => {
    setField('pdfs', storedPdfs.filter((pdf) => (pdf.key || pdf.id) !== (target.key || target.id)))
  }
  const removePendingPdf = (index: number) => {
    setField('pendingPdfFiles', pendingPdfs.filter((_, i) => i !== index))
  }

  const addChapter = () => {
    const newCh = emptyChapter()
    setChapters([...chapters, newCh])
    setExpanded((e) => ({ ...e, [newCh._uid]: true }))
  }
  const removeChapter = (i: number) => setChapters(chapters.filter((_, idx) => idx !== i))
  const updateChapter = (i: number, patch: Partial<AdminLawChapter>) =>
    setChapters(chapters.map((c, idx) => (idx === i ? { ...c, ...patch } : c)))

  const markRecentlyMoved = (uid: string) => {
    setRecentlyMovedUid(uid)
    if (moveHighlightTimerRef.current) window.clearTimeout(moveHighlightTimerRef.current)
    moveHighlightTimerRef.current = window.setTimeout(() => {
      setRecentlyMovedUid((curr) => (curr === uid ? null : curr))
    }, 1200)
  }

  const reorderChapters = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return
    const current = editingRef.current?.chapters || []
    if (fromIndex >= current.length || toIndex >= current.length) return
    const movedUid = current[fromIndex]?._uid
    setEditing((prev) => {
      if (!prev?.chapters) return prev
      if (fromIndex >= prev.chapters.length || toIndex >= prev.chapters.length) return prev
      const next = [...prev.chapters]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return { ...prev, chapters: next }
    })
    if (movedUid) markRecentlyMoved(movedUid)
  }

  const handleDragStart = (e: React.DragEvent, uid: string) => {
    setDraggedUid(uid)
    setDropTarget(null)
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', uid)
      const rowEl = rowRefs.current[uid]
      if (rowEl && typeof e.dataTransfer.setDragImage === 'function') {
        e.dataTransfer.setDragImage(rowEl, 24, 20)
      }
    }
  }

  const handleDragEnd = () => {
    setDraggedUid(null)
    setDropTarget(null)
  }

  const handleChapterDragOver = (e: React.DragEvent<HTMLDivElement>, targetUid: string, targetIndex: number) => {
    if (!draggedUid) return
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
    if (draggedUid === targetUid) {
      if (dropTarget !== null) setDropTarget(null)
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    const fromIndex = chapters.findIndex((c) => c._uid === draggedUid)
    const position: 'before' | 'after' =
      rect.height > 0
        ? e.clientY < rect.top + rect.height / 2
          ? 'before'
          : 'after'
        : fromIndex > targetIndex
          ? 'before'
          : 'after'
    setDropTarget((prev) =>
      prev && prev.uid === targetUid && prev.position === position ? prev : { uid: targetUid, position },
    )
  }

  const handleChapterDragLeave = (e: React.DragEvent<HTMLDivElement>, targetUid: string) => {
    if (!draggedUid) return
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDropTarget((prev) => (prev?.uid === targetUid ? null : prev))
    }
  }

  const handleChapterDrop = (e: React.DragEvent<HTMLDivElement>, targetUid: string, targetIndex: number) => {
    if (!draggedUid) return
    e.preventDefault()
    e.stopPropagation()
    const fromIndex = chapters.findIndex((c) => c._uid === draggedUid)
    const rect = e.currentTarget.getBoundingClientRect()
    const fallbackPosition: 'before' | 'after' =
      rect.height > 0
        ? e.clientY < rect.top + rect.height / 2
          ? 'before'
          : 'after'
        : fromIndex > targetIndex
          ? 'before'
          : 'after'
    const position = dropTarget && dropTarget.uid === targetUid ? dropTarget.position : fallbackPosition

    setDraggedUid(null)
    setDropTarget(null)

    if (fromIndex < 0 || fromIndex === targetIndex) return
    let insertIndex = position === 'before' ? targetIndex : targetIndex + 1
    if (fromIndex < insertIndex) insertIndex -= 1
    reorderChapters(fromIndex, insertIndex)
  }

  const handleHandleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'ArrowUp' && index > 0) {
      e.preventDefault()
      reorderChapters(index, index - 1)
    } else if (e.key === 'ArrowDown' && index < chapters.length - 1) {
      e.preventDefault()
      reorderChapters(index, index + 1)
    }
  }

  const allCollapsed = chapters.length > 0 && chapters.every((ch) => expanded[ch._uid] === false)
  const toggleCollapseAll = () => {
    if (allCollapsed) {
      setExpanded({})
    } else {
      const next: Record<string, boolean> = {}
      chapters.forEach((ch) => {
        next[ch._uid] = false
      })
      setExpanded(next)
    }
  }

  const undoLastImport = () => {
    if (!lastImport) return
    const { batchId, previousExtractedText, previousPdfHtml } = lastImport
    setEditing((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        pdfExtractedText: previousExtractedText,
        pdfHtml: previousPdfHtml,
        chapters: (prev.chapters || []).filter((ch) => ch._batchId !== batchId),
        pendingPdfFiles: (prev.pendingPdfFiles || []).filter((pdf) => pdf.batchId !== batchId),
      }
    })
    setLastImport(null)
    setPdfResult(null)
    setPdfFileNames([])
    setPdfNotice({
      tone: 'warning',
      text: 'Last PDF import was undone. Existing chapters and layout were kept untouched.',
    })
  }

  const handlePdfFiles = async (selected: File[]) => {
    if (!selected.length) return

    const rejected: string[] = []
    const accepted: File[] = []
    for (const file of selected) {
      if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
        rejected.push(`${file.name}: not a PDF`)
      } else if (file.size > 25 * 1024 * 1024) {
        rejected.push(`${file.name}: larger than 25 MB`)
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
    const pendingUploads: PendingPdfUpload[] = []
    const convertedHtmlParts: string[] = []
    const htmlConversionWarnings: string[] = []
    const batchId = `batch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    let emptyTextCount = 0
    let openedPages = 0

    for (let index = 0; index < accepted.length; index += 1) {
      const file = accepted[index]
      setPdfProgress({ file: index + 1, files: accepted.length, page: 0, total: 0 })

      try {
        const result = await extractPdf(file, (progress) =>
          setPdfProgress({ file: index + 1, files: accepted.length, page: progress.page, total: progress.total }),
        )
        openedPages += result.pageCount
        // Every PDF that opens is stored and shown exactly as printed, even
        // when it has no selectable text (scanned documents).
        pendingUploads.push({
          file,
          label: file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim(),
          pageCount: result.pageCount,
          batchId,
          pages: result.pages,
        })
        try {
          const htmlRes = await convertPdfToHtmlApi(file)
          if (htmlRes?.html) convertedHtmlParts.push(htmlRes.html)
        } catch (convErr) {
          htmlConversionWarnings.push(
            convErr instanceof Error ? convErr.message : 'Server HTML converter unavailable',
          )
        }
        if (!result.text.trim()) {
          emptyTextCount += 1
          continue
        }
        succeeded.push(result)
      } catch (error) {
        failures.push(`${file.name}: ${error instanceof Error ? error.message : 'could not be read'}`)
      }
    }

    if (!succeeded.length && !pendingUploads.length) {
      setPdfBusy(false)
      setPdfProgress(null)
      setPdfNotice({
        tone: 'error',
        text: `PDF import failed. ${failures.join('; ')}`,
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
      pageCount: openedPages,
      text: combinedText,
      chapters: combinedChapters,
      pages: succeeded.flatMap((result) => result.pages),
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
    const existingCount = (editingRef.current?.chapters || []).length
    const previousExtractedText = editingRef.current?.pdfExtractedText || ''
    const previousPdfHtml = editingRef.current?.pdfHtml || ''
    const batchConvertedHtml = convertedHtmlParts.reduce(
      (acc, nextHtml) => mergeConvertedPdfHtml(acc, nextHtml),
      '',
    )
    const incomingDrafts = combinedChapters.map((chapter) =>
      toChapterDraft({ title: chapter.title, content: chapter.content }, { isNew: true, batchId }),
    )

    setEditing((prev) => {
      if (!prev) return prev
      const existingChapters = prev.chapters || []
      const existingText = (prev.pdfExtractedText || '').trim()
      const nextExtractedText = combinedText
        ? existingText
          ? `${existingText}\n\n${combinedText}`
          : combinedText
        : prev.pdfExtractedText
      const nextPdfHtml = batchConvertedHtml
        ? mergeConvertedPdfHtml(prev.pdfHtml || '', batchConvertedHtml)
        : prev.pdfHtml
      return {
        ...prev,
        title: (prev.title || '').trim() ? prev.title : detectedTitle || firstFileTitle,
        pdfExtractedText: nextExtractedText,
        pdfHtml: nextPdfHtml,
        chapters: incomingDrafts.length ? [...existingChapters, ...incomingDrafts] : existingChapters,
        pendingPdfFiles: pendingUploads.length
          ? [...(prev.pendingPdfFiles || []), ...pendingUploads]
          : prev.pendingPdfFiles,
      }
    })
    if (incomingDrafts.length || batchConvertedHtml) {
      setLastImport({
        batchId,
        previousExtractedText,
        previousPdfHtml,
        addedCount: incomingDrafts.length,
      })
    }
    setPdfBusy(false)
    setPdfProgress(null)

    const pdfCount = pendingUploads.length
    const chapterCount = combinedChapters.length
    const parts = [
      existingCount > 0
        ? `${pdfCount} PDF${pdfCount === 1 ? '' : 's'} imported (${openedPages} page${openedPages === 1 ? '' : 's'}): ${chapterCount} chapter${chapterCount === 1 ? '' : 's'} added after ${existingCount} existing chapter${existingCount === 1 ? '' : 's'}.`
        : `${pdfCount} PDF${pdfCount === 1 ? '' : 's'} imported (${openedPages} page${openedPages === 1 ? '' : 's'}) into ${chapterCount} chapter${chapterCount === 1 ? '' : 's'}.`,
    ]
    if (pendingUploads.some((item) => (item.pages || []).length > 0)) {
      parts.push('Exact page images are ready for the public Bare Acts view — no PDF viewer or download.')
    }
    if (batchConvertedHtml) {
      parts.push('Pixel-accurate HTML layout generated as an additional fallback.')
    } else if (htmlConversionWarnings.length) {
      parts.push(`Layout HTML note: ${htmlConversionWarnings[0]}.`)
    }
    if (emptyTextCount) parts.push(`${emptyTextCount} had no selectable text, so only the page images are shown.`)
    if (failures.length) parts.push(`Skipped: ${failures.join('; ')}.`)
    parts.push('Files and layout are saved when you press Save.')

    setPdfNotice({
      tone: failures.length || emptyTextCount ? 'warning' : 'success',
      text: parts.join(' '),
    })
  }

  const save = async () => {
    if (!editing || saving) return
    const cleanedChapters: AdminLawChapter[] = (editing.chapters || []).map(
      ({ _uid, _isNew, _batchId, ...rest }) => rest,
    )
    setSaving(true)
    setPdfNotice(null)
    try {
      await adminActions.saveLegalResource({
        ...editing,
        chapters: cleanedChapters,
      })
      closeDialog()
    } catch (error) {
      setPdfNotice({
        tone: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'The PDFs could not be uploaded. Please check your connection and try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const rows = filtered.map((r) => [
    <div key="t">
      <div className="font-semibold">{r.title}</div>
      <div className="text-xs text-slate-400">{r.slug || 'no-slug'} · {r.jurisdiction} · {Array.isArray(r.chapters) ? r.chapters.length : 0} chapters</div>
    </div>,
    r.category,
    r.status === 'Published' ? <Pill key="s" tone="green">Published</Pill> : r.status === 'Review' ? <Pill key="s" tone="amber">Review</Pill> : <Pill key="s">Draft</Pill>,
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
        footer={
          <>
            <Button variant="ghost" onClick={closeDialog} disabled={saving}>Cancel</Button>
            <Button onClick={() => { void save() }} disabled={saving || pdfBusy}>
              {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : 'Save'}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-6">
            <div
              onDragOver={(e) => {
                if (!draggedUid && e.dataTransfer?.types?.includes('Files')) {
                  e.preventDefault()
                  setPdfDragOver(true)
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setPdfDragOver(false)
                }
              }}
              onDrop={(e) => {
                setPdfDragOver(false)
                if (draggedUid) return
                const files = Array.from(e.dataTransfer?.files || [])
                if (files.length) {
                  e.preventDefault()
                  void handlePdfFiles(files)
                }
              }}
              className={cn(
                'rounded-xl border p-4 transition-colors',
                pdfDragOver
                  ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-200'
                  : 'border-slate-200 bg-slate-50',
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <FileUp className="h-4 w-4 text-amber-500" />
                    Import from PDF
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {chapters.length > 0 || editing.id
                      ? 'Upload or drop bare act PDFs to show every printed page exactly as uploaded on the public page (no PDF viewer or download), plus searchable chapters and text. Nothing is saved until you press Save.'
                      : 'Upload or drop one or more bare act PDFs. LexQuora renders each page as an exact page image and also builds searchable chapters in selection order below. Nothing is saved until you press Save.'}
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
                    {pdfBusy ? 'Reading PDFs…' : chapters.length > 0 ? 'Add Chapters from PDF' : 'Upload PDFs'}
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
                  {lastImport && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                      onClick={undoLastImport}
                    >
                      <RotateCcw className="h-3 w-3" />
                      Undo last import ({lastImport.addedCount} added)
                    </button>
                  )}
                </div>
              )}
            </div>

            {(editing.pdfHtml || '').trim().length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Pixel-Accurate Layout HTML Ready
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800">
                      {countConvertedPdfPages(editing.pdfHtml)} {countConvertedPdfPages(editing.pdfHtml) === 1 ? 'page' : 'pages'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={() => setShowHtmlPreview((v) => !v)}>
                      {showHtmlPreview ? 'Hide Preview' : 'Preview Layout'}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setField('pdfHtml', '')}
                    >
                      Clear HTML
                    </Button>
                  </div>
                </div>
                <p className="mt-1 text-xs text-emerald-800/80">
                  Optional extra layout copy. The public Bare Acts page shows the exact rendered page images by default, along with searchable chapters and text.
                </p>
                {showHtmlPreview && (
                  <div className="mt-3 overflow-hidden rounded-lg border border-emerald-200 bg-white">
                    <iframe
                      title="Converted PDF HTML preview"
                      srcDoc={editing.pdfHtml}
                      sandbox="allow-same-origin"
                      className="h-[460px] w-full border-0"
                    />
                  </div>
                )}
              </div>
            )}

            {(storedPdfs.length > 0 || pendingPdfs.length > 0) && (
              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <FileText className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-semibold text-slate-800">Original PDFs</span>
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">
                    {storedPdfs.length + pendingPdfs.length}
                  </span>
                  <span className="w-full text-xs text-slate-500 sm:ml-auto sm:w-auto">
                    Exact page images and readable text are shown on the public page — never the PDF file.
                  </span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {storedPdfs.map((pdf, index) => (
                    <li key={pdf.key || pdf.id || index} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-rose-500" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-800">
                          {pdf.label || pdf.fileName}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {pdf.fileName}
                          {pdf.pageCount ? ` · ${pdf.pageCount} pages` : ''}
                          {pdf.size ? ` · ${formatBytes(pdf.size)}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeStoredPdf(pdf)}
                        title="Remove this PDF when the resource is saved"
                        aria-label={`Remove ${pdf.fileName}`}
                        className="rounded p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                  {pendingPdfs.map((pdf, index) => (
                    <li key={`${pdf.file.name}-${index}`} className="flex flex-wrap items-center gap-3 bg-amber-50/40 px-4 py-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-amber-500" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-800">
                          {pdf.label || pdf.file.name}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {pdf.file.name}
                          {pdf.pageCount ? ` · ${pdf.pageCount} pages` : ''}
                          {pdf.file.size ? ` · ${formatBytes(pdf.file.size)}` : ''}
                        </div>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                        Uploads on save
                      </span>
                      <button
                        type="button"
                        onClick={() => removePendingPdf(index)}
                        title="Do not upload this PDF"
                        aria-label={`Remove ${pdf.file.name}`}
                        className="rounded p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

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
              <Field label="Publisher PDF link (internal reference)" hint="Kept for your records only. It is never shown or offered for download on the public page." className="sm:col-span-2"><TextInput value={editing.pdfUrl || ''} onChange={(e) => setField('pdfUrl', e.target.value)} placeholder="https://...bare-act.pdf" /></Field>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-800">Chapters / Content</span>
                    <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">
                      {chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Drag chapters by the grip handle (or use the up/down arrows) to set their exact display order on the public “Bare Act Search” view.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {chapters.length > 1 && (
                    <Button variant="ghost" onClick={toggleCollapseAll}>
                      <ChevronsUpDown className="mr-1.5 h-4 w-4" />
                      {allCollapsed ? 'Expand All' : 'Collapse All'}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={addChapter}><Plus className="mr-1 h-4 w-4" />Add Chapter</Button>
                </div>
              </div>

              {chapters.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">No chapters yet. Click “Add Chapter” to create chapter-wise content, or import a PDF above.</div>
              ) : (
                <div className="divide-y divide-slate-200" data-testid="chapters-list">
                  {chapters.map((ch, i) => {
                    const isOpen = expanded[ch._uid] !== false
                    const isDragging = draggedUid === ch._uid
                    const isDropBefore = dropTarget?.uid === ch._uid && dropTarget.position === 'before'
                    const isDropAfter = dropTarget?.uid === ch._uid && dropTarget.position === 'after'
                    const isRecentlyMoved = recentlyMovedUid === ch._uid

                    return (
                      <div
                        key={ch._uid}
                        ref={(el) => {
                          rowRefs.current[ch._uid] = el
                        }}
                        data-testid={`chapter-item-${i}`}
                        onDragOver={(e) => handleChapterDragOver(e, ch._uid, i)}
                        onDragLeave={(e) => handleChapterDragLeave(e, ch._uid)}
                        onDrop={(e) => handleChapterDrop(e, ch._uid, i)}
                        className={cn(
                          'relative bg-white transition-colors duration-300',
                          isDragging && 'opacity-45 bg-amber-50/40 ring-1 ring-inset ring-amber-300',
                          !isDragging && isRecentlyMoved && 'bg-amber-50/60 ring-1 ring-inset ring-amber-400/70',
                        )}
                      >
                        {isDropBefore && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-[1px] left-0 right-0 z-20 flex items-center"
                          >
                            <span className="ml-2 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
                            <div className="h-0.5 flex-1 bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.55)]" />
                          </div>
                        )}
                        {isDropAfter && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -bottom-[1px] left-0 right-0 z-20 flex items-center"
                          >
                            <span className="ml-2 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
                            <div className="h-0.5 flex-1 bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.55)]" />
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 px-3 py-2.5 sm:px-4">
                          <div
                            draggable
                            onDragStart={(e) => handleDragStart(e, ch._uid)}
                            onDragEnd={handleDragEnd}
                            onKeyDown={(e) => handleHandleKeyDown(e, i)}
                            tabIndex={0}
                            role="button"
                            data-testid={`chapter-drag-handle-${i}`}
                            aria-label={`Reorder Chapter ${i + 1}: ${ch.title || 'Untitled chapter'}`}
                            title="Drag to reorder chapter (or focus and use Up/Down arrow keys)"
                            className="flex h-8 w-7 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400 active:cursor-grabbing"
                          >
                            <GripVertical className="h-4 w-4" />
                          </div>

                          <button
                            type="button"
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            onClick={() => setExpanded((e) => ({ ...e, [ch._uid]: !isOpen }))}
                          >
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                            )}
                            <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-bold tabular-nums text-slate-600">
                              Ch. {i + 1}
                            </span>
                            <span className="truncate text-sm font-medium text-slate-800">
                              {ch.title || 'Untitled chapter'}
                            </span>
                            {ch._isNew && (
                              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                                New
                              </span>
                            )}
                          </button>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              disabled={i === 0}
                              onClick={() => reorderChapters(i, i - 1)}
                              title="Move chapter up"
                              aria-label={`Move Chapter ${i + 1} up`}
                              className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={i === chapters.length - 1}
                              onClick={() => reorderChapters(i, i + 1)}
                              title="Move chapter down"
                              aria-label={`Move Chapter ${i + 1} down`}
                              className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="rounded p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              onClick={() => removeChapter(i)}
                              title="Remove chapter"
                              aria-label={`Remove Chapter ${i + 1}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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
