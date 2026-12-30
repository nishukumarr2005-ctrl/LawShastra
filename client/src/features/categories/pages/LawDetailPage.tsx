import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  FileText,
  Landmark,
  Layers,
  Link2,
  ListTree,
  PlayCircle,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { LawDetailPageSkeleton } from '@/components/ui/PageSkeletons'
import { Skeleton } from '@/components/ui/Skeleton'
import { usePublicCms } from '@/hooks/usePublicCms'
import { recordRecentAct } from '@/hooks/useRecentlyViewed'
import { startSiteTour } from '@/features/tour/tour'
import { getPublicLawBySlug, getPublicLaws, recordLawView, type LawApiItem, type LawPdfPage } from '@/services/lawService'
import { resolveApiUrl, resolveAssetUrl } from '@/services/apiClient'

type ApiChapter = { id?: number; title: string; content: string }

const plainText = (html: string) =>
  String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()

const chapterKey = (chapter: ApiChapter, index: number) => String(chapter.id ?? index)

/**
 * Resolve a `#chapter-<key>` deep link. The value may be the chapter's API id
 * or its 1-based position, so old and manually-copied links both work.
 */
function resolveChapterKey(
  hash: string,
  entries: Array<{ key: string; index: number }>
): string | null {
  const raw = hash.replace(/^#/, '')
  if (!raw) return null
  const value = raw.replace(/^chapter[-_]?/i, '')
  if (!value) return null
  const byKey = entries.find((entry) => entry.key === value)
  if (byKey) return byKey.key
  const position = Number(value)
  if (Number.isFinite(position)) {
    const byIndex = entries.find((entry) => entry.index + 1 === position)
    if (byIndex) return byIndex.key
  }
  return null
}

function MetaChip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE7DA] bg-white/80 px-3 py-1.5 text-[11px] font-bold text-[#5D5867]">
      {icon}
      {children}
    </span>
  )
}

/** One faithful PDF page with a shimmer placeholder until its image decodes. */
function LawPageImage({
  page,
  title,
  index,
  total,
  zoom,
  brandName,
  logoUrl,
}: {
  page: LawPdfPage
  title: string
  index: number
  total: number
  zoom: number
  brandName: string
  logoUrl: string
}) {
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) setLoaded(true)
  }, [])

  return (
    <figure className="law-page-sheet mx-auto mb-5 last:mb-0" style={{ width: `${Math.round(zoom * 100)}%` }}>
      <div className="no-print mb-1.5 flex items-center justify-between px-1 text-[10px] font-bold text-[#7E7786]">
        <span>Page {index + 1} of {total}</span>
        {logoUrl ? (
          <img src={logoUrl} alt={brandName} className="h-4 w-auto max-w-[100px] object-contain" />
        ) : (
          <span>{brandName}</span>
        )}
      </div>
      <div className="relative overflow-hidden rounded-[4px] bg-white">
        {!loaded && <Skeleton className="no-print absolute inset-0 z-10 rounded-[4px]" aria-hidden="true" />}
        <img
          ref={imgRef}
          src={resolveApiUrl(page.imageUrl || page.url || '')}
          alt={`${title} — printed page ${index + 1}`}
          width={page.width || undefined}
          height={page.height || undefined}
          loading={index < 2 ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`block h-auto w-full rounded-[4px] bg-white shadow-[0_6px_22px_rgba(23,25,54,0.12)] transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
    </figure>
  )
}

export function LawDetailPage() {
  const { lawSlug } = useParams<{ lawSlug: string }>()
  const location = useLocation()
  const { cms } = usePublicCms()
  const brandName = cms?.settings?.siteName || 'LexQuora'
  const brandLogoUrl = resolveAssetUrl(cms?.settings?.logoUrl || '')
  const brandHost = typeof window !== 'undefined' ? window.location.host.replace(/^www\./i, '') : 'lexquora.in'
  const [law, setLaw] = useState<LawApiItem | null>(null)
  const [sidebarLaws, setSidebarLaws] = useState<LawApiItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [openChapters, setOpenChapters] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [sidebarQuery, setSidebarQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const [copiedChapter, setCopiedChapter] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [viewMode, setViewMode] = useState<'pages' | 'text' | 'chapters'>('chapters')
  const [pageZoom, setPageZoom] = useState(1)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const all = await getPublicLaws()
        if (alive) setSidebarLaws(all.filter((l) => (l.status || '').toLowerCase() === 'published'))
      } catch {
        // ignore sidebar errors
      }
    })()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    if (!lawSlug) {
      setError('Missing law')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    setLaw(null)
    setOpenChapters(new Set())
    setSearch('')
    ;(async () => {
      try {
        const data = await getPublicLawBySlug(lawSlug)
        if (!alive) return
        setLaw(data)
        const hasPages = Array.isArray(data.pages) && data.pages.length > 0
        setViewMode(hasPages && !location.hash ? 'pages' : 'chapters')
        const list = Array.isArray(data.chapters) ? data.chapters : []
        if (list.length) setOpenChapters(new Set([chapterKey(list[0], 0)]))
      } catch (e: any) {
        if (alive) setError(e?.message || 'Failed to load law')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [lawSlug, reloadKey])

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - doc.clientHeight
      setProgress(max > 0 ? Math.min(100, Math.max(0, (doc.scrollTop / max) * 100)) : 0)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [law])

  const chapters: ApiChapter[] = useMemo(() => (Array.isArray(law?.chapters) ? law!.chapters : []), [law])

  // Exact page images rendered from the uploaded PDF; no viewer or PDF file is exposed.
  const pages = useMemo(
    () => (Array.isArray(law?.pages) ? law!.pages : []).filter((page) => Boolean(page?.imageUrl || page?.url)),
    [law]
  )

  // Acts imported from a PDF keep the extracted document text for search,
  // accessibility and the "Read as text" view.
  const fullText = useMemo(() => {
    const pageText = pages.map((page) => String(page.text || '').trim()).filter(Boolean).join('\n\n')
    return pageText || String(law?.pdfExtractedText || '').trim()
  }, [law, pages])

  const chapterEntries = useMemo(
    () =>
      chapters.map((chapter, index) => {
        const text = plainText(chapter.content || '')
        return {
          chapter,
          index,
          key: chapterKey(chapter, index),
          text,
          words: text ? text.split(' ').length : 0,
        }
      }),
    [chapters]
  )

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return chapterEntries
    return chapterEntries.filter((entry) =>
      `${entry.index + 1} ${entry.chapter.title} ${entry.text}`.toLowerCase().includes(q)
    )
  }, [chapterEntries, search])

  // Remember this act for the "Recently viewed" shelf on the library page.
  useEffect(() => {
    if (!law) return
    recordRecentAct({
      slug: law.slug || String(law.id),
      title: law.title,
      category: law.category,
    })
  }, [law])

  // Count the visit once per browser per day and reflect the fresh total.
  useEffect(() => {
    if (!law) return
    let alive = true
    void recordLawView(law.slug || String(law.id)).then((views) => {
      if (alive && typeof views === 'number') {
        setLaw((prev) => (prev ? { ...prev, views } : prev))
      }
    })
    return () => {
      alive = false
    }
  }, [law?.id, law?.slug])

  // Open and reveal the chapter referenced by a deep link such as #chapter-2.
  useEffect(() => {
    if (!law) return
    const target = resolveChapterKey(location.hash, chapterEntries)
    if (!target) return
    setViewMode('chapters')
    setOpenChapters((prev) => new Set(prev).add(target))
    const timer = window.setTimeout(() => {
      document.getElementById(`chapter-${target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 220)
    return () => window.clearTimeout(timer)
  }, [law, chapterEntries, location.hash])

  const totalWords = useMemo(() => chapterEntries.reduce((n, entry) => n + entry.words, 0), [chapterEntries])
  const readMinutes = Math.max(1, Math.round(totalWords / 200))

  const filteredSidebarLaws = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase()
    if (!q) return sidebarLaws
    return sidebarLaws.filter((item) => `${item.title} ${item.category}`.toLowerCase().includes(q))
  }, [sidebarLaws, sidebarQuery])

  const allOpen = chapterEntries.length > 0 && chapterEntries.every((entry) => openChapters.has(entry.key))

  const setChapterHash = (key: string) => {
    try {
      window.history.replaceState(null, '', `#chapter-${key}`)
    } catch {
      // ignore history failures
    }
  }

  const toggleChapter = (key: string) => {
    const willOpen = !openChapters.has(key)
    setOpenChapters((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
    if (willOpen) setChapterHash(key)
  }

  const openAndScroll = (key: string) => {
    setViewMode('chapters')
    setOpenChapters((prev) => new Set(prev).add(key))
    setChapterHash(key)
    requestAnimationFrame(() => {
      document.getElementById(`chapter-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const expandAll = () => setOpenChapters(new Set(chapterEntries.map((entry) => entry.key)))
  const collapseAll = () => setOpenChapters(new Set())

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const copyChapterLink = async (key: string) => {
    const url = `${window.location.origin}${window.location.pathname}#chapter-${key}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedChapter(key)
      setChapterHash(key)
      window.setTimeout(() => setCopiedChapter(null), 1800)
    } catch {
      setCopiedChapter(null)
    }
  }

  const printAct = () => {
    if (pages.length) {
      setViewMode('pages')
    } else {
      setOpenChapters(new Set(chapterEntries.map((entry) => entry.key)))
      setViewMode('chapters')
    }
    window.setTimeout(() => window.print(), 200)
  }

  const currentSlug = law?.slug || (law ? String(law.id) : '')
  const currentIndex = sidebarLaws.findIndex((item) => (item.slug || String(item.id)) === currentSlug)
  const previousLaw = currentIndex > 0 ? sidebarLaws[currentIndex - 1] : null
  const nextLaw = currentIndex >= 0 && currentIndex < sidebarLaws.length - 1 ? sidebarLaws[currentIndex + 1] : null
  const isPublished = (law?.status || '').toLowerCase() === 'published'

  if (loading) return <LawDetailPageSkeleton />

  if (error || !law) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#FFFDF8] px-4">
        <div className="max-w-md rounded-[28px] border border-[#EEE4D9] bg-white p-9 text-center shadow-[0_20px_50px_rgba(88,62,24,0.08)]">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF3CA] text-[#9A7300]">
            <Scale className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-2xl font-black tracking-[-0.04em] text-[#171936]">Act not found</h2>
          <p className="mt-2 text-sm leading-6 text-[#6E6878]">{error || 'The legal topic you requested is not available in the current library.'}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Link to="/bare-acts" className="inline-flex items-center gap-2 rounded-full bg-[#171936] px-5 py-2.5 text-sm font-bold text-white transition-transform hover:-translate-y-0.5">
              <ArrowLeft className="h-4 w-4" /> Back to Bare Acts
            </Link>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="inline-flex items-center gap-2 rounded-full border border-[#E6DCCB] bg-white px-5 py-2.5 text-sm font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
            >
              <RefreshCw className="h-4 w-4" /> Try again
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FFFDF8] text-[#171936]">
      <div className="law-print-watermark" aria-hidden="true">
        <div className="law-print-watermark-inner">
          <img
            src={brandLogoUrl || '/lexquora-mark.svg'}
            alt=""
            className="h-6 w-auto object-contain"
          />
          <span className="law-print-watermark-brand">{brandName}</span>
          <span className="law-print-watermark-host">{brandHost}</span>
        </div>
      </div>

      <div className="no-print pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] bg-transparent">
        <div
          className="h-full bg-gradient-to-r from-[#FFD84D] via-[#FF8A45] to-[#7952D9] transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Hero */}
      <header className="relative overflow-hidden border-b border-[#EFEBE1] bg-gradient-to-br from-[#FFF8E4] via-[#FFFDF8] to-[#F3EEFC]">
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-[#FFE9A8]/50 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-[#DCCDFB]/40 blur-3xl" />
        <div className="relative mx-auto max-w-[1240px] px-4 pb-9 pt-8 md:px-7 lg:pb-12">
          <nav className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#8A8296]" aria-label="Breadcrumb">
            <Link to="/" className="transition-colors hover:text-[#171936]">Home</Link>
            <span className="text-[#C4BDCC]">/</span>
            <Link to="/bare-acts" className="transition-colors hover:text-[#171936]">Bare Acts</Link>
            <span className="text-[#C4BDCC]">/</span>
            <span className="text-[#171936]">{law.category || 'Library'}</span>
            <span className="text-[#C4BDCC]">/</span>
            <strong className="line-clamp-1 font-bold text-[#171936]">{law.title}</strong>
          </nav>

          <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F1D67E] bg-[#FFFDF6] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#A87800]">
                <Scale className="h-3.5 w-3.5" /> {law.category || 'Bare Act'}
              </span>
              <h1 className="mt-4 max-w-3xl text-[clamp(28px,4vw,44px)] font-black leading-[1.08] tracking-[-0.045em] text-[#171936]">
                {law.title}
              </h1>
              {law.summary ? (
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#6E6878] md:text-[15px]">{law.summary}</p>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-2">
                <MetaChip icon={<Landmark className="h-3.5 w-3.5 text-[#7952D9]" />}>{law.jurisdiction || 'India'}</MetaChip>
                <MetaChip icon={<BookOpen className="h-3.5 w-3.5 text-[#C25413]" />}>{chapters.length} chapters</MetaChip>
                <MetaChip icon={<Clock className="h-3.5 w-3.5 text-[#3E8E62]" />}>~{readMinutes} min read</MetaChip>
                <MetaChip icon={<Eye className="h-3.5 w-3.5 text-[#7952D9]" />}>
                  {Number(law.views || 0).toLocaleString()} views
                </MetaChip>
                <MetaChip icon={<ShieldCheck className={`h-3.5 w-3.5 ${isPublished ? 'text-[#3E8E62]' : 'text-[#9A7300]'}`} />}>
                  {law.status || 'Draft'}
                </MetaChip>
              </div>

              {(law.subcategories || []).length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#8A8296]">
                    <Layers className="h-3 w-3" /> Topics
                  </span>
                  {law.subcategories.map((sub) => (
                    <span key={sub} className="rounded-full border border-[#E6DCFF] bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-[#4B3F72]">
                      {sub}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div data-tour="act-actions" className="no-print flex flex-wrap gap-2 lg:max-w-[240px] lg:justify-end">
              {law.sourceUrl && (
                <a
                  href={law.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E6DCCB] bg-white px-4 py-2.5 text-xs font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                >
                  {law.sourceLabel || 'Source'} <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E6DCCB] bg-white px-4 py-2.5 text-xs font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#3E8E62]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
              <button
                type="button"
                onClick={printAct}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E6DCCB] bg-white px-4 py-2.5 text-xs font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 md:px-7">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            {pages.length > 0 && (
              <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#EEE6DC] bg-white px-4 py-3 shadow-[0_10px_28px_rgba(48,35,18,0.04)]">
                <div className="inline-flex flex-wrap rounded-full bg-[#F6F2EA] p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('pages')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                      viewMode === 'pages'
                        ? 'bg-[#171936] text-white shadow-sm'
                        : 'text-[#6E6878] hover:text-[#171936]'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" /> Original Pages
                    <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] tabular-nums">{pages.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('text')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                      viewMode === 'text'
                        ? 'bg-[#171936] text-white shadow-sm'
                        : 'text-[#6E6878] hover:text-[#171936]'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Read as text
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('chapters')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                      viewMode === 'chapters'
                        ? 'bg-[#171936] text-white shadow-sm'
                        : 'text-[#6E6878] hover:text-[#171936]'
                    }`}
                  >
                    <ListTree className="h-3.5 w-3.5" /> Chapters &amp; Search
                  </button>
                </div>

                {viewMode === 'pages' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPageZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                      className="rounded-lg border border-[#E6DCCB] bg-white p-1.5 text-[#5D5867] hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                      title="Zoom out"
                      aria-label="Zoom out pages"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[44px] text-center text-[11px] font-bold tabular-nums text-[#5D5867]">
                      {Math.round(pageZoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setPageZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                      className="rounded-lg border border-[#E6DCCB] bg-white p-1.5 text-[#5D5867] hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                      title="Zoom in"
                      aria-label="Zoom in pages"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPageZoom(1)}
                      className="rounded-full border border-[#E6DCCB] bg-white px-2.5 py-1 text-[10px] font-bold text-[#5D5867] hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                    >
                      Reset
                    </button>
                  </div>
                )}
              </div>
            )}

            {pages.length > 0 && viewMode === 'pages' ? (
              <div className="law-pages rounded-[24px] border border-[#EEE6DC] bg-[#EEF0F4] p-3 shadow-[0_12px_34px_rgba(48,35,18,0.045)] md:p-6">
                <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E5EC] bg-white/80 px-3 py-2 text-[11px] font-semibold text-[#6E6878]">
                  <span className="inline-flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-[#7952D9]" />
                    Exact uploaded PDF layout — {pages.length} {pages.length === 1 ? 'page' : 'pages'}, with a page break after each page
                  </span>
                  <span className="tabular-nums text-[#8A8296]">1 – {pages.length}</span>
                </div>
                {pages.map((page, index) => (
                  <Fragment key={page.key || `${page.pageNumber}-${index}`}>
                    <LawPageImage
                      page={page}
                      title={law.title}
                      index={index}
                      total={pages.length}
                      zoom={pageZoom}
                      brandName={brandName}
                      logoUrl={brandLogoUrl}
                    />
                    {index < pages.length - 1 && (
                      <div className="no-print law-page-break my-4 flex items-center gap-3 px-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9A93A3]" aria-hidden="true">
                        <span className="h-px flex-1 bg-[#D3D6DE]" />
                        <span>Page break</span>
                        <span className="h-px flex-1 bg-[#D3D6DE]" />
                      </div>
                    )}
                  </Fragment>
                ))}
              </div>
            ) : pages.length > 0 && viewMode === 'text' ? (
              <div data-tour="act-chapters" className="overflow-hidden rounded-[24px] border border-[#EEE6DC] bg-white shadow-[0_12px_34px_rgba(48,35,18,0.045)]">
                <div className="flex flex-wrap items-center gap-2 border-b border-[#EEE6DC] bg-[#FFFDF8] px-4 py-3 md:px-6">
                  <BookOpen className="h-4 w-4 shrink-0 text-[#7952D9]" />
                  <h3 className="text-sm font-black tracking-[-0.02em] text-[#171936]">Readable text</h3>
                  <span className="rounded-full bg-[#FFF3CA] px-2 py-0.5 text-[10px] font-bold text-[#9A7300]">
                    Searchable copy
                  </span>
                </div>
                <div className="max-w-[76ch] whitespace-pre-wrap px-4 py-6 text-[14px] leading-[1.85] text-[#3F3B48] md:px-7 md:py-8">
                  {fullText}
                </div>
              </div>
            ) : (
            <>
            {/* Chapter toolbar */}
            <div data-tour="act-toolbar" className="no-print mb-4 rounded-[22px] border border-[#EEE6DC] bg-white p-4 shadow-[0_12px_34px_rgba(48,35,18,0.045)] md:p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-black tracking-[-0.03em] text-[#171936]">Chapters</h2>
                  <p className="mt-0.5 text-xs font-semibold text-[#8A8296]">
                    {search.trim() ? `${filteredEntries.length} of ${chapterEntries.length} match your search` : `${chapterEntries.length} chapters in this act`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={expandAll}
                    disabled={allOpen || chapterEntries.length === 0}
                    className="rounded-full border border-[#E6DCCB] bg-white px-3 py-1.5 text-[11px] font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Expand all
                  </button>
                  <button
                    type="button"
                    onClick={collapseAll}
                    disabled={openChapters.size === 0}
                    className="rounded-full border border-[#E6DCCB] bg-white px-3 py-1.5 text-[11px] font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Collapse all
                  </button>
                </div>
              </div>
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39DB2]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search chapter titles or section text..."
                  className="w-full rounded-xl border border-[#E6DCCB] bg-white py-3 pl-11 pr-10 text-sm text-[#171936] outline-none transition-all placeholder:text-[#A39DB2] focus:border-[#C9B7FA] focus:ring-4 focus:ring-[#E9DEFF]/60"
                  aria-label="Search chapters"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#F4F1EA] text-[#77747F] transition-colors hover:bg-[#EDE8DE] hover:text-[#171936]"
                    aria-label="Clear chapter search"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Chapters */}
            {filteredEntries.length === 0 ? (
              chapterEntries.length === 0 && fullText ? (
                <div
                  data-tour="act-chapters"
                  className="overflow-hidden rounded-[24px] border border-[#EEE6DC] bg-white shadow-[0_12px_34px_rgba(48,35,18,0.045)]"
                >
                  <div className="flex flex-wrap items-center gap-2 border-b border-[#EEE6DC] bg-[#FFFDF8] px-4 py-3 md:px-6">
                    <BookOpen className="h-4 w-4 shrink-0 text-[#7952D9]" />
                    <h3 className="text-sm font-black tracking-[-0.02em] text-[#171936]">Full text</h3>
                    <span className="rounded-full bg-[#FFF3CA] px-2 py-0.5 text-[10px] font-bold text-[#9A7300]">
                      Readable text
                    </span>
                  </div>
                  {/<[a-z][\s\S]*>/i.test(fullText) ? (
                    <div
                      className="law-rich max-w-[76ch] px-4 py-6 text-[14px] leading-[1.85] text-[#3F3B48] md:px-7 md:py-8"
                      dangerouslySetInnerHTML={{ __html: fullText }}
                    />
                  ) : (
                    <div className="max-w-[76ch] whitespace-pre-wrap px-4 py-6 text-[14px] leading-[1.85] text-[#3F3B48] md:px-7 md:py-8">
                      {fullText}
                    </div>
                  )}
                </div>
              ) : (
              <div className="rounded-[24px] border border-dashed border-[#E8D9C7] bg-white p-12 text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF3CA] text-[#9A7300]">
                  <BookOpen className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold tracking-[-0.03em] text-[#171936]">
                  {chapterEntries.length === 0 ? 'No chapters yet' : 'No chapters match your search'}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6E6878]">
                  {chapterEntries.length === 0
                    ? 'Chapters for this act will appear here once they are added and published from the Admin Dashboard.'
                    : 'Try a shorter phrase, or clear the search to see every chapter again.'}
                </p>
                {chapterEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#171936] px-5 py-2.5 text-sm font-bold text-white transition-transform hover:-translate-y-0.5"
                  >
                    Show all chapters <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
              )
            ) : (
              <div data-tour="act-chapters" className="overflow-hidden rounded-[24px] border border-[#EEE6DC] bg-white shadow-[0_12px_34px_rgba(48,35,18,0.045)]">
                {filteredEntries.map(({ chapter, index, key, text }) => {
                  const isOpen = openChapters.has(key)
                  const words = text ? text.split(' ').length : 0
                  const minutes = Math.max(1, Math.round(words / 200))
                  const prevChapter = index > 0 ? chapterEntries[index - 1] : null
                  const nextChapter = index < chapterEntries.length - 1 ? chapterEntries[index + 1] : null
                  return (
                    <div id={`chapter-${key}`} key={key} className="scroll-mt-24 border-b border-[#EFE9E0] last:border-b-0">
                      <div className={`flex w-full items-start gap-1.5 p-4 transition-colors md:gap-2 md:p-5 ${isOpen ? 'bg-[#FBF8FF]' : 'hover:bg-[#FBF8F2]'}`}>
                        <button
                          type="button"
                          onClick={() => toggleChapter(key)}
                          aria-expanded={isOpen}
                          className="flex min-w-0 flex-1 items-start gap-3 text-left md:gap-4"
                        >
                          <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[12px] font-black ${isOpen ? 'bg-[#7952D9] text-white' : 'bg-[#FFF3CA] text-[#9A7300]'}`}>
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9A8FA8]">Chapter {index + 1}</span>
                            <span className={`mt-0.5 block text-[16px] font-black leading-[1.35] tracking-[-0.03em] text-[#171936] md:text-[18px] ${isOpen ? '' : 'line-clamp-1'}`}>
                              {chapter.title || 'Untitled chapter'}
                            </span>
                            {!isOpen && (
                              <span className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-[#9A8FA8]">
                                <Clock className="h-3 w-3" /> ~{minutes} min read
                                {text && <span className="line-clamp-1 hidden text-[#B3AABB] sm:inline">· {text.slice(0, 90)}</span>}
                              </span>
                            )}
                          </span>
                          <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border transition-all ${isOpen ? 'rotate-180 border-[#CDB9F6] bg-[#F3EEFC] text-[#5F42D9]' : 'border-[#E2D9CF] bg-white text-[#5D5867]'}`}>
                            <ChevronDown className="h-4 w-4" />
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyChapterLink(key)}
                          className="no-print mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#E2D9CF] bg-white text-[#8A8296] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                          title="Copy link to this chapter"
                          aria-label={`Copy link to chapter ${index + 1}`}
                        >
                          {copiedChapter === key ? <Check className="h-3.5 w-3.5 text-[#3E8E62]" /> : <Link2 className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="border-t border-[#EFE9E0] bg-[#FFFCF8] px-4 py-5 md:px-7 md:py-7">
                          {chapter.content ? (
                            /<\/?[a-z][\s\S]*>/i.test(chapter.content) ? (
                              <div className="law-rich max-w-[76ch] text-[14px] leading-[1.85] text-[#3F3B48]" dangerouslySetInnerHTML={{ __html: chapter.content }} />
                            ) : (
                              <div className="max-w-[76ch] whitespace-pre-wrap text-[14px] leading-[1.85] text-[#3F3B48]">{chapter.content}</div>
                            )
                          ) : (
                            <div className="rounded-xl border border-dashed border-[#E8D9C7] bg-white p-5 text-[13px] text-[#77758B]">
                              No content has been added for this chapter yet.
                            </div>
                          )}

                          <div className="no-print mt-6 flex flex-col gap-2 border-t border-[#EFE9E0] pt-4 sm:flex-row sm:items-center sm:justify-between">
                            {prevChapter ? (
                              <button
                                type="button"
                                onClick={() => openAndScroll(prevChapter.key)}
                                className="inline-flex min-w-0 items-center gap-2 rounded-xl border border-[#E6DCCB] bg-white px-3 py-2 text-left text-[11px] font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                              >
                                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                                <span className="min-w-0">
                                  <span className="block text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#A39DB2]">Previous chapter</span>
                                  <span className="line-clamp-1">{prevChapter.chapter.title || 'Untitled chapter'}</span>
                                </span>
                              </button>
                            ) : (
                              <span className="hidden sm:block" />
                            )}
                            <button
                              type="button"
                              onClick={() => copyChapterLink(key)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E6DCCB] bg-white px-3 py-2 text-[11px] font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                            >
                              {copiedChapter === key ? <Check className="h-3.5 w-3.5 text-[#3E8E62]" /> : <Link2 className="h-3.5 w-3.5" />}
                              {copiedChapter === key ? 'Link copied' : 'Copy chapter link'}
                            </button>
                            {nextChapter ? (
                              <button
                                type="button"
                                onClick={() => openAndScroll(nextChapter.key)}
                                className="inline-flex min-w-0 items-center justify-end gap-2 rounded-xl border border-[#E6DCCB] bg-white px-3 py-2 text-right text-[11px] font-bold text-[#5D5867] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
                              >
                                <span className="min-w-0">
                                  <span className="block text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#A39DB2]">Next chapter</span>
                                  <span className="line-clamp-1">{nextChapter.chapter.title || 'Untitled chapter'}</span>
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                              </button>
                            ) : (
                              <span className="hidden sm:block" />
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
            </>
            )}

            {/* Prev / next */}
            {(previousLaw || nextLaw) && (
              <div className="no-print mt-5 grid gap-3 sm:grid-cols-2">
                {previousLaw ? (
                  <Link
                    to={`/bare-acts/${previousLaw.slug || previousLaw.id}`}
                    className="group rounded-[20px] border border-[#EEE6DC] bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-[#D8CBFF] hover:shadow-[0_14px_30px_rgba(108,74,221,0.07)]"
                  >
                    <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9A8FA8]">
                      <ArrowLeft className="h-3 w-3" /> Previous act
                    </span>
                    <span className="mt-1.5 line-clamp-2 block text-sm font-bold text-[#25233D] group-hover:text-[#5F42D9]">{previousLaw.title}</span>
                  </Link>
                ) : (
                  <span />
                )}
                {nextLaw && (
                  <Link
                    to={`/bare-acts/${nextLaw.slug || nextLaw.id}`}
                    className="group rounded-[20px] border border-[#EEE6DC] bg-white p-4 text-right transition-all hover:-translate-y-0.5 hover:border-[#D8CBFF] hover:shadow-[0_14px_30px_rgba(108,74,221,0.07)] sm:text-right"
                  >
                    <span className="flex items-center justify-end gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9A8FA8]">
                      Next act <ArrowRight className="h-3 w-3" />
                    </span>
                    <span className="mt-1.5 line-clamp-2 block text-sm font-bold text-[#25233D] group-hover:text-[#5F42D9]">{nextLaw.title}</span>
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <aside data-tour="act-sidebar" className="space-y-4 xl:sticky xl:top-[96px] xl:h-fit">
            <div className="rounded-[22px] border border-[#EEE6DC] bg-white p-4 shadow-[0_12px_34px_rgba(48,35,18,0.045)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#F6D98E] text-[#5C4500]">
                    <Scale className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#171936]">Bare acts</div>
                    <div className="text-[10px] font-semibold text-[#8A8296]">{sidebarLaws.length} published</div>
                  </div>
                </div>
                <Link to="/bare-acts" className="rounded-full border border-[#E6DCCB] bg-white px-2.5 py-1 text-[10px] font-bold text-[#6E6878] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]">
                  All
                </Link>
              </div>

              {sidebarLaws.length > 5 && (
                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A39DB2]" />
                  <input
                    value={sidebarQuery}
                    onChange={(e) => setSidebarQuery(e.target.value)}
                    placeholder="Find an act..."
                    className="w-full rounded-xl border border-[#E6DCCB] bg-white py-2 pl-9 pr-3 text-xs text-[#171936] outline-none placeholder:text-[#A39DB2] focus:border-[#C9B7FA] focus:ring-2 focus:ring-[#E9DEFF]"
                    aria-label="Find an act"
                  />
                </div>
              )}

              <div className="mt-2 max-h-[340px] space-y-1 overflow-y-auto pr-1">
                {filteredSidebarLaws.map((item) => {
                  const active = (item.slug || String(item.id)) === currentSlug
                  return (
                    <Link
                      key={item.id}
                      to={`/bare-acts/${item.slug || item.id}`}
                      className={[
                        'flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors',
                        active ? 'bg-[#F3EEFC] text-[#4B2FA0]' : 'text-[#3A3644] hover:bg-[#F8F4EA]',
                      ].join(' ')}
                    >
                      <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-[#7952D9]' : 'bg-[#D6CDBF]'}`} />
                      <span className={`line-clamp-2 text-[12px] font-bold leading-5 ${active ? 'text-[#4B2FA0]' : ''}`}>{item.title}</span>
                    </Link>
                  )
                })}
                {filteredSidebarLaws.length === 0 && (
                  <div className="rounded-xl border border-dashed border-[#E8D9C7] bg-[#FFFDF9] p-3 text-xs text-[#7F7A8D]">No acts match that search.</div>
                )}
              </div>
            </div>

            <div className="rounded-[22px] border border-[#E9DFF8] bg-[#FCFBFF] p-4">
              <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#7A5FC4]">
                <ListTree className="h-3.5 w-3.5" /> On this page
              </div>
              <div className="mt-2 max-h-[280px] space-y-0.5 overflow-y-auto pr-1">
                {chapterEntries.map((entry) => {
                  const isOpen = openChapters.has(entry.key)
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() => openAndScroll(entry.key)}
                      className={[
                        'flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold leading-4 transition-colors',
                        isOpen ? 'bg-white text-[#5F42D9] shadow-sm' : 'text-[#6E6878] hover:bg-white hover:text-[#171936]',
                      ].join(' ')}
                    >
                      <span className={`mt-px w-4 shrink-0 text-right text-[10px] font-black ${isOpen ? 'text-[#7952D9]' : 'text-[#B3AABB]'}`}>{entry.index + 1}</span>
                      <span className="line-clamp-2">{entry.chapter.title || 'Untitled chapter'}</span>
                    </button>
                  )
                })}
                {chapterEntries.length === 0 && <div className="px-2 py-2 text-[11px] text-[#8A8296]">No chapters listed.</div>}
              </div>
            </div>

            <div className="overflow-hidden rounded-[22px] border border-[#E9DFF8] bg-gradient-to-br from-[#F6F1FF] via-white to-[#FFF9E5] p-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#7952D9]">
                <Sparkles className="h-3 w-3" /> Reading tip
              </div>
              <p className="mt-2 text-[11px] leading-5 text-[#6E6878]">
                Use the search above to jump to a section, then expand a chapter to read the full text. Citations and
                source links are listed with the act when available.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <button
                  type="button"
                  onClick={() => startSiteTour()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#5F42D9] transition-colors hover:text-[#4325A8]"
                >
                  <PlayCircle className="h-3.5 w-3.5" /> Take the tour
                </button>
                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#9A7300] transition-colors hover:text-[#7A5A00]"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Link copied' : 'Copy act link'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <style>{`
        .law-rich { color: #3F3B48; overflow-wrap: anywhere; }
        .law-rich > * + * { margin-top: 0.9em; }
        .law-rich p { margin: 0.65em 0; }
        .law-rich h1 { font-size: 1.55em; font-weight: 800; letter-spacing: -0.02em; margin: 1.2em 0 0.45em; color: #171936; }
        .law-rich h2 { font-size: 1.32em; font-weight: 800; letter-spacing: -0.015em; margin: 1.1em 0 0.4em; color: #171936; }
        .law-rich h3 { font-size: 1.16em; font-weight: 700; margin: 1em 0 0.35em; color: #25233D; }
        .law-rich h4, .law-rich h5, .law-rich h6 { font-weight: 700; margin: 0.8em 0 0.3em; color: #25233D; }
        .law-rich ul { list-style: disc; padding-left: 1.45em; margin: 0.6em 0; }
        .law-rich ol { list-style: decimal; padding-left: 1.45em; margin: 0.6em 0; }
        .law-rich li + li { margin-top: 0.3em; }
        .law-rich blockquote { border-left: 3px solid #FFD84D; background: #FFFDF7; padding: 0.7em 1em; color: #5B586A; margin: 0.8em 0; border-radius: 0 0.5rem 0.5rem 0; }
        .law-rich pre { background: #171936; color: #F8F5EE; border-radius: 0.6rem; padding: 0.8em 1em; overflow-x: auto; margin: 0.7em 0; }
        .law-rich code { background: #F1ECE2; border-radius: 0.3rem; padding: 0.1em 0.35em; font-size: 0.9em; }
        .law-rich pre code { background: transparent; padding: 0; }
        .law-rich hr { border: 0; border-top: 1px solid #E7E2DB; margin: 1.2em 0; }
        .law-rich .pdf-footnote-rule { border-top-color: #CFC7BA; }
        .law-rich .pdf-footnote { color: #5F5A66; }
        .law-rich sup, .law-rich sub { font-size: 0.7em; line-height: 0; }
        .law-rich sup { vertical-align: super; }
        .law-rich sub { vertical-align: sub; }
        .law-rich a { color: #5F42D9; text-decoration: underline; text-underline-offset: 2px; font-weight: 600; }
        .law-rich img { max-width: 100%; height: auto; border-radius: 0.6rem; margin: 0.6em 0; }
        .law-page-sheet { max-width: 100%; }
        .law-page-sheet img { background: #fff; }
        .law-rich mark { background: #FDE68A; padding: 0.05em 0.15em; border-radius: 0.15rem; }
        .law-rich table { border-collapse: collapse; width: 100%; margin: 0.8em 0; font-size: 0.92em; display: block; overflow-x: auto; }
        .law-rich th, .law-rich td { border: 1px solid #E7E2DB; padding: 0.45em 0.65em; vertical-align: top; }
        .law-rich th { background: #F8F3E9; font-weight: 700; text-align: left; }
        .law-print-watermark { display: none; }
        @media print {
          .xl\\:sticky { position: static !important; }
          aside, nav, footer, .no-print, .law-page-break { display: none !important; }
          header { border: 0 !important; background: #fff !important; }
          .law-pages { border: 0 !important; background: #fff !important; box-shadow: none !important; padding: 0 !important; }
          .law-page-sheet {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            break-after: page;
            page-break-after: always;
          }
          .law-page-sheet:last-child { break-after: auto; page-break-after: auto; }
          .law-page-sheet img { box-shadow: none !important; border-radius: 0 !important; }
          .law-print-watermark {
            display: flex !important;
            position: fixed;
            inset: 0;
            z-index: 9999;
            align-items: center;
            justify-content: center;
            pointer-events: none;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .law-print-watermark-inner {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 10px;
            padding: 26px 48px;
            border: 3px solid rgba(121, 82, 217, 0.08);
            border-radius: 28px;
            color: rgba(121, 82, 217, 0.09);
            font-weight: 900;
            line-height: 1;
            white-space: nowrap;
            transform: rotate(-32deg);
          }
          .law-print-watermark-brand { font-size: 76pt; letter-spacing: -0.045em; }
          .law-print-watermark-host { font-size: 14pt; letter-spacing: 0.1em; text-transform: uppercase; }
        }
      `}</style>
    </div>
  )
}
