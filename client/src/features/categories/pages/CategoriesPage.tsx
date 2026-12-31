import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Compass,
  History,
  Layers,
  Library,
  PlayCircle,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  CategoryCardsSkeleton,
  CategoryFiltersSkeleton,
  CategoriesStatsSkeleton,
  PopularActsSkeleton,
} from '@/components/ui/PageSkeletons'
import { getPublicCatalog, type PublicCatalog } from '@/services/lawService'
import { formatViewedAt, useRecentlyViewed } from '@/hooks/useRecentlyViewed'
import { startSiteTour } from '@/features/tour/tour'

type ActItem = { label: string; slug: string; kind: 'act' | 'subcategory' }

type Section = {
  id: number
  name: string
  slug: string
  icon: string
  description: string
  count: number
  subcategories: Array<{ id: number; name: string; slug: string }>
  acts: ActItem[]
  accent: string
  featured: boolean
  image?: string | null
}

const accents = [
  'bg-[#F1ECFF] text-[#5F42D9]',
  'bg-[#FFF1E8] text-[#DE7D4C]',
  'bg-[#EAF8EF] text-[#3E8E62]',
  'bg-[#F4F9FF] text-[#4867C7]',
]
const icons = ['⚖️', '🏛️', '📜', '🛡️']

const slugify = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-xl font-black tracking-[-0.04em] text-[#171936]">{value}</span>
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8296]">{label}</span>
    </div>
  )
}

export function CategoriesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState(searchParams.get('query') || '')
  const [openCard, setOpenCard] = useState<number | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const categoryParam = searchParams.get('category') || ''
  const { items: recentActs, clear: clearRecentActs } = useRecentlyViewed()

  useEffect(() => {
    setQuery(searchParams.get('query') || '')
  }, [searchParams])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable
      if (event.key === '/' && !typing) {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null
      if (!t?.closest('[data-category-card]')) setOpenCard(null)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        setLoading(true)
        const data = await getPublicCatalog()
        if (alive) {
          setCatalog(data)
          setError(null)
        }
      } catch (e: any) {
        if (alive) setError(e?.message || 'Failed to load catalog')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [reloadKey])

  const sections: Section[] = useMemo(() => {
    const cats = catalog?.categories || []
    const subs = catalog?.subcategories || []
    const laws = catalog?.laws || []
    return cats.map((c, i) => {
      const catId = Number(c.id)
      const catSubs = subs.filter((s) => Number(s.categoryId) === catId)
      const catActs = laws.filter((l) => l.category === c.name || slugify(l.category || '') === slugify(c.name || ''))
      return {
        id: catId,
        name: c.name,
        slug: c.slug || slugify(c.name),
        icon: c.icon || icons[i % icons.length],
        description: c.description || `Explore ${c.name} resources, acts, and subcategories.`,
        count: c.count ?? catActs.length,
        subcategories: catSubs.map((s) => ({ id: s.id, name: s.name, slug: s.slug || slugify(s.name) })),
        acts: catActs.map((l) => ({ label: l.title, slug: l.slug || slugify(l.title), kind: 'act' as const })),
        accent: c.accentColor || accents[i % accents.length],
        featured: Boolean(c.featured),
        image: c.image,
      }
    })
  }, [catalog])

  const filtered = useMemo(() => {
    let list = sections
    if (categoryParam) {
      const target = slugify(categoryParam)
      list = list.filter((s) => s.slug === target || slugify(s.name) === target || s.slug === categoryParam)
    }
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter((s) => {
      if (s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)) return true
      if (s.subcategories.some((x) => x.name.toLowerCase().includes(q))) return true
      if (s.acts.some((x) => x.label.toLowerCase().includes(q))) return true
      return false
    })
  }, [sections, query, categoryParam])

  const totals = useMemo(
    () => ({
      categories: sections.length,
      acts: sections.reduce((n, s) => n + s.acts.length, 0),
      subcategories: sections.reduce((n, s) => n + s.subcategories.length, 0),
    }),
    [sections]
  )

  const popularActs = useMemo(() => {
    return (catalog?.laws || []).slice(0, 6).map((l) => ({ label: l.title, slug: l.slug || slugify(l.title) }))
  }, [catalog])

  const activeSlug = categoryParam ? slugify(categoryParam) : ''
  const isFiltered = Boolean(query.trim() || categoryParam)

  const selectCategory = (slug?: string) => {
    const next = new URLSearchParams(searchParams)
    if (slug) next.set('category', slug)
    else next.delete('category')
    next.delete('query')
    setQuery('')
    setSearchParams(next, { replace: true })
  }

  const clearFilters = () => {
    setQuery('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const goLaw = (slug: string) => navigate(`/bare-acts/${slug}`)

  return (
    <div className="min-h-screen bg-[#FFFDF8] text-[#171936]">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[#EFEBE1] bg-gradient-to-br from-[#FFF8E4] via-[#FFFDF8] to-[#F3EEFC]">
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-[#FFE9A8]/50 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-64 w-64 rounded-full bg-[#DCCDFB]/40 blur-3xl" />
        <div className="relative mx-auto max-w-[1240px] px-4 pb-10 pt-8 md:px-7 lg:pb-14 lg:pt-12">
          <nav className="flex items-center gap-2 text-xs font-semibold text-[#8A8296]" aria-label="Breadcrumb">
            <button type="button" onClick={() => navigate('/')} className="transition-colors hover:text-[#171936]">Home</button>
            <span className="text-[#C4BDCC]">/</span>
            <span className="text-[#171936]">Bare Acts</span>
          </nav>

          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F1D67E] bg-[#FFFDF6] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A87800]">
                <Sparkles className="h-3.5 w-3.5" /> Bare Acts Library
              </span>
              <h1 className="mt-4 max-w-2xl text-[34px] font-black leading-[1.05] tracking-[-0.05em] text-[#171936] sm:text-5xl lg:text-[52px]">
                Find the law you need, <span className="text-[#7952D9]">faster.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-[#6E6878] md:text-base">
                Browse admin-curated practice areas, then jump straight into a bare act. Every category collects its
                published subcategories and reading resources in one place.
              </p>
            </div>

            <div className="w-full" data-tour="catalog-search">
              <label htmlFor="bare-acts-search" className="mb-2 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8A8296]">
                Search the library
              </label>
              <div className="group relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39DB2]" />
                <input
                  id="bare-acts-search"
                  ref={searchRef}
                  value={query}
                  onChange={(e) => {
                    const value = e.target.value
                    setQuery(value)
                    const next = new URLSearchParams(searchParams)
                    if (value.trim()) next.set('query', value)
                    else next.delete('query')
                    setSearchParams(next, { replace: true })
                  }}
                  placeholder="Search categories, subcategories, acts..."
                  className="w-full rounded-2xl border border-[#E6DCCB] bg-white py-3.5 pl-11 pr-20 text-sm font-medium text-[#171936] shadow-[0_10px_30px_rgba(87,64,26,0.06)] outline-none transition-all placeholder:text-[#A39DB2] focus:border-[#C9B7FA] focus:ring-4 focus:ring-[#E9DEFF]/60"
                  aria-label="Search catalog"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      const next = new URLSearchParams(searchParams)
                      next.delete('query')
                      setSearchParams(next, { replace: true })
                    }}
                    className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#F4F1EA] text-[#77747F] transition-colors hover:bg-[#EDE8DE] hover:text-[#171936]"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-[#E2DDD3] bg-[#F8F5EE] px-2 py-1 text-[10px] font-bold text-[#8A8296]">/</kbd>
                )}
              </div>
              <p className="mt-2 text-[11px] text-[#8A8296]">Tip: press <span className="font-bold text-[#6E6878]">/</span> to search from anywhere on this page.</p>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[#EFE6D8] pt-5">
            {loading ? (
              <>
                <CategoriesStatsSkeleton />
                <span className="hidden h-4 w-px bg-[#E5DCCF] sm:block" />
                <CategoriesStatsSkeleton />
                <span className="hidden h-4 w-px bg-[#E5DCCF] sm:block" />
                <CategoriesStatsSkeleton />
              </>
            ) : (
              <>
                <Stat value={totals.categories} label="Categories" />
                <span className="hidden h-4 w-px bg-[#E5DCCF] sm:block" />
                <Stat value={totals.acts} label="Bare acts" />
                <span className="hidden h-4 w-px bg-[#E5DCCF] sm:block" />
                <Stat value={totals.subcategories} label="Subcategories" />
              </>
            )}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1240px] px-4 py-8 md:px-7 lg:py-10">
        {/* Filter row */}
        <div data-tour="catalog-filters" className="flex flex-col gap-3 border-b border-[#EFEBE1] pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="mr-1 hidden items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8A8296] sm:flex">
              <Compass className="h-3.5 w-3.5" /> Browse
            </span>
            {loading ? (
              <CategoryFiltersSkeleton />
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => selectCategory()}
                  className={[
                    'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all',
                    !activeSlug ? 'border-[#171936] bg-[#171936] text-white' : 'border-[#E6DCCB] bg-white text-[#5D5867] hover:border-[#C9B7FA] hover:text-[#5F42D9]',
                  ].join(' ')}
                >
                  All categories
                </button>
                {sections.map((section) => {
                  const active = activeSlug === slugify(section.slug) || activeSlug === slugify(section.name)
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => selectCategory(section.slug)}
                      className={[
                        'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all',
                        active ? 'border-[#7952D9] bg-[#F3EEFC] text-[#5B32BF]' : 'border-[#E6DCCB] bg-white text-[#5D5867] hover:border-[#C9B7FA] hover:text-[#5F42D9]',
                      ].join(' ')}
                    >
                      {section.name}
                      <span className={active ? 'ml-1.5 text-[10px] text-[#8A72C9]' : 'ml-1.5 text-[10px] text-[#A39DB2]'}>{section.acts.length}</span>
                    </button>
                  )
                })}
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            {loading ? (
              <Skeleton className="h-3.5 w-36" />
            ) : (
              <p className="text-xs font-semibold text-[#8A8296]">
                {`${filtered.length} ${filtered.length === 1 ? 'category' : 'categories'}`}
                {query.trim() && <span> matching “<span className="text-[#171936]">{query.trim()}</span>”</span>}
              </p>
            )}
            {isFiltered && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DCCB] bg-white px-3 py-1.5 text-[11px] font-bold text-[#6E6878] transition-colors hover:border-[#F0B7A0] hover:text-[#C25413]"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between">
            <span>Unable to load the live library ({error}). Showing whatever data is available.</span>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 sm:self-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
          </div>
        )}

        <div className="mt-7 grid gap-7 xl:grid-cols-[320px_minmax(0,1fr)]">
          {/* Sidebar */}
          <aside className="order-2 space-y-5 xl:order-1 xl:sticky xl:top-[96px] xl:h-fit">
            {recentActs.length > 0 && (
              <div className="rounded-[24px] border border-[#EEE4D9] bg-white p-5 shadow-[0_12px_35px_rgba(87,64,26,0.04)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#F1ECFF] text-[#5F42D9]">
                      <History className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-[#171936]">Recently viewed</div>
                      <div className="text-[11px] font-semibold text-[#8A8296]">Pick up where you left off</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearRecentActs}
                    className="grid h-8 w-8 place-items-center rounded-full border border-[#EFEBE1] bg-white text-[#A39DB2] transition-colors hover:border-[#F0B7A0] hover:text-[#C25413]"
                    aria-label="Clear recently viewed acts"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-4 space-y-1">
                  {recentActs.map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => goLaw(item.slug)}
                      className="flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-[#F8F4FF]"
                    >
                      <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B8B1C2]" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block text-[13px] font-semibold leading-5 text-[#2C2938]">{item.title}</span>
                        <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A39DB2]">
                          {item.category ? `${item.category} · ` : ''}{formatViewedAt(item.viewedAt)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div data-tour="catalog-popular" className="rounded-[24px] border border-[#EEE4D9] bg-white p-5 shadow-[0_12px_35px_rgba(87,64,26,0.04)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF3CA] text-[#9A7300]">
                    <Library className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#171936]">Popular acts</div>
                    <div className="text-[11px] font-semibold text-[#8A8296]">Jump straight in</div>
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-1">
                {loading && popularActs.length === 0 ? (
                  <PopularActsSkeleton />
                ) : popularActs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#E8D9C7] bg-[#FFFDF9] p-3 text-xs text-[#7F7A8D]">No published acts yet.</div>
                ) : (
                  popularActs.map((item, index) => (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => goLaw(item.slug)}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-[#F8F4FF]"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#F4F1EA] text-[10px] font-black text-[#8A8296]">{index + 1}</span>
                      <span className="line-clamp-2 flex-1 text-[13px] font-semibold leading-5 text-[#2C2938]">{item.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#B8B1C2]" />
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-[24px] border border-[#E9DFF8] bg-gradient-to-br from-[#F6F1FF] via-white to-[#FFF9E5] p-5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#7952D9]">
                <Sparkles className="h-3 w-3" /> Getting started
              </div>
              <h3 className="mt-3 text-[17px] font-extrabold leading-6 tracking-[-0.03em] text-[#171936]">
                Read one chapter at a time
              </h3>
              <p className="mt-2 text-xs leading-6 text-[#6E6878]">
                Open a category, choose an act, then use the chapter list and in-page search to move through the statute.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button
                  type="button"
                  onClick={() => popularActs[0] && goLaw(popularActs[0].slug)}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#5F42D9] transition-colors hover:text-[#4325A8]"
                >
                  Start with a bare act <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => startSiteTour()}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#9A7300] transition-colors hover:text-[#7A5A00]"
                >
                  <PlayCircle className="h-3.5 w-3.5" /> Take the tour
                </button>
              </div>
            </div>

            <div className="rounded-[20px] border border-[#EEE4D9] bg-[#FFFDF9] p-4 text-[11px] leading-5 text-[#8A8296]">
              Categories, subcategories and acts are managed from the Admin Dashboard and update here automatically.
            </div>
          </aside>
          {/* Category grid */}
          <section className="order-1 xl:order-2">
            {loading ? (
              <CategoryCardsSkeleton />
            ) : filtered.length === 0 ? (
              <div className="rounded-[26px] border border-dashed border-[#E8D9C7] bg-white p-12 text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF3CA] text-[#9A7300]">
                  <Search className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold tracking-[-0.03em] text-[#171936]">
                  {sections.length === 0 ? 'The library is being prepared' : 'No categories match that search'}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6E6878]">
                  {sections.length === 0
                    ? 'Published categories and bare acts will appear here automatically once they are added from the Admin Dashboard.'
                    : 'Try a broader term, or clear the filters to see the full library again.'}
                </p>
                {sections.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setReloadKey((key) => key + 1)}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#171936] px-5 py-2.5 text-sm font-bold text-white transition-transform hover:-translate-y-0.5"
                  >
                    <RefreshCw className="h-4 w-4" /> Check again
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#171936] px-5 py-2.5 text-sm font-bold text-white transition-transform hover:-translate-y-0.5"
                  >
                    Show all categories <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {filtered.map((section, index) => {
                  const isOpen = openCard === section.id
                  const firstAct = section.acts[0]
                  return (
                    <article
                      key={section.id}
                      data-category-card
                      data-tour={index === 0 ? 'catalog-card' : undefined}
                      className={[
                        'group relative flex flex-col overflow-hidden rounded-[26px] border bg-white transition-all duration-200',
                        isOpen
                          ? 'border-[#CDB9F6] shadow-[0_24px_50px_rgba(108,74,221,0.12)]'
                          : 'border-[#EEE4D9] shadow-[0_10px_30px_rgba(87,64,26,0.035)] hover:-translate-y-0.5 hover:border-[#D8CBFF] hover:shadow-[0_18px_40px_rgba(108,74,221,0.08)]',
                      ].join(' ')}
                    >
                      <div className="flex flex-1 flex-col p-5 md:p-6">
                        <button
                          type="button"
                          onClick={() => setOpenCard(isOpen ? null : section.id)}
                          className="group/header flex w-full flex-col text-left"
                          aria-expanded={isOpen}
                        >
                          <div className="flex w-full items-start gap-4">
                            {section.image ? (
                              <img src={section.image} alt={section.name} loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-1 ring-[#EFEBE1]" />
                            ) : (
                              <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-[26px] ring-1 ring-black/5 ${section.accent}`}>
                                {section.icon}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="truncate text-[22px] font-extrabold tracking-[-0.04em] text-[#171936]">{section.name}</h2>
                                {section.featured && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3CA] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#9A7300]">
                                    <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" /> Featured
                                  </span>
                                )}
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F2FF] px-2.5 py-1 text-[#5F42D9]">
                                  <BookOpen className="h-3 w-3" /> {section.acts.length} {section.acts.length === 1 ? 'act' : 'acts'}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6E8] px-2.5 py-1 text-[#9A6A00]">
                                  <Layers className="h-3 w-3" /> {section.subcategories.length} {section.subcategories.length === 1 ? 'subcategory' : 'subcategories'}
                                </span>
                              </div>
                            </div>
                            <span className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#EFEBE1] bg-[#FBF9F5] text-[#8A8296] transition-all ${isOpen ? 'rotate-180 border-[#CDB9F6] bg-[#F3EEFC] text-[#5F42D9]' : 'group-hover:border-[#D8CBFF] group-hover:text-[#5F42D9]'}`}>
                              <ChevronDown className="h-4 w-4" />
                            </span>
                          </div>

                          <p className="mt-4 line-clamp-3 text-sm leading-7 text-[#6E6878]">{section.description}</p>
                        </button>

                        <div className="mt-auto flex w-full items-center justify-between gap-3 border-t border-[#F3EFE7] pt-4">
                          <button
                            type="button"
                            onClick={() => setOpenCard(isOpen ? null : section.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#5F42D9] transition-colors hover:text-[#4325A8]"
                          >
                            {isOpen ? 'Hide details' : 'Explore category'} <ArrowRight className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-90' : 'group-hover:translate-x-0.5'}`} />
                          </button>
                          {firstAct && (
                            <button
                              type="button"
                              onClick={() => goLaw(firstAct.slug)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF9E5] px-3 py-1.5 text-[11px] font-bold text-[#8A6200] transition-colors hover:bg-[#FFF3CA]"
                              title={`Start reading: ${firstAct.label}`}
                            >
                              Start reading <ArrowUpRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="border-t border-[#F0EAFC] bg-[#FCFBFF] p-5 md:p-6">
                          <div className="space-y-4">
                            <div>
                              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#8A7AA8]">
                                <Layers className="h-3 w-3" /> Subcategories
                              </div>
                              {section.subcategories.length === 0 ? (
                                <p className="text-xs leading-6 text-[#8A8596]">No published subcategories yet.</p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {section.subcategories.map((sub) => (
                                    <span key={sub.id} className="inline-flex items-center rounded-full border border-[#E6DCFF] bg-white px-2.5 py-1 text-xs font-semibold text-[#4B3F72]">
                                      {sub.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div>
                              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#8A7AA8]">
                                <BookOpen className="h-3 w-3" /> Acts & resources
                              </div>
                              {section.acts.length === 0 ? (
                                <p className="text-xs leading-6 text-[#8A8596]">No published acts in this category yet.</p>
                              ) : (
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {section.acts.map((act) => (
                                    <button
                                      key={act.slug}
                                      type="button"
                                      onClick={() => goLaw(act.slug)}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E9E3F8] bg-white px-3 py-2.5 text-left text-[12px] font-bold text-[#34314C] transition-all hover:border-[#C9B7FA] hover:bg-[#F6F1FF] hover:text-[#5F42D9]"
                                    >
                                      <span className="line-clamp-1">{act.label}</span>
                                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#A69ABF]" />
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
