import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Newspaper, UserRound } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { ArticlesListSkeleton } from '@/components/ui/PageSkeletons'
import { getPublicArticles, type PublicArticle } from '@/services/lawService'

const readableDate = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : ''

export function ArticlesListPage() {
  const [articles, setArticles] = useState<PublicArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tag, setTag] = useState('')

  useEffect(() => {
    let alive = true
    getPublicArticles()
      .then((data) => {
        if (alive) {
          setArticles(data)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Unable to load articles')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const tags = useMemo(() => Array.from(new Set(articles.flatMap((article) => article.tags || []))).slice(0, 12), [articles])
  const filtered = useMemo(
    () => (tag ? articles.filter((article) => (article.tags || []).includes(tag)) : articles),
    [articles, tag]
  )

  return (
    <div className="min-h-screen bg-[#FFF9F2] text-[#171936]">
      <Container>
        <div className="py-10 lg:py-14">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F5D77C] bg-[#FFFDF7] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A87800]">
              <Newspaper className="h-3.5 w-3.5" />
              Legal Insights
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-[#171936] sm:text-4xl lg:text-5xl">
              Notes, explainers and updates
            </h1>
            <p className="mt-3 text-sm leading-7 text-[#6E6A7D] sm:text-base">
              Short, practical writing on statutes, procedure and the ideas behind the cases.
            </p>
          </div>

          {tags.length > 0 && (
            <div className="mt-7 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTag('')}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${!tag ? 'border-[#171936] bg-[#171936] text-white' : 'border-[#EEDFCB] bg-white text-[#6E6A7D]'}`}
              >
                All
              </button>
              {tags.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTag(item)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${tag === item ? 'border-[#171936] bg-[#171936] text-white' : 'border-[#EEDFCB] bg-white text-[#6E6A7D]'}`}
                >
                  {item}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <ArticlesListSkeleton />
          ) : error ? (
            <div className="mt-12 rounded-2xl border border-[#EEDFCB] bg-white p-6 text-sm text-[#6E6A7D]">{error}</div>
          ) : filtered.length === 0 ? (
            <div className="mt-12 rounded-[24px] border border-dashed border-[#EEDFCB] bg-white p-10 text-center text-sm text-[#6E6A7D]">
              No published articles yet. Add an article from the Admin Dashboard.
            </div>
          ) : (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((article) => (
                <Link
                  key={article.id}
                  to={`/articles/${article.slug}`}
                  className="group flex h-full flex-col justify-between rounded-[24px] border border-[#EEDFCB] bg-white p-6 shadow-[0_8px_24px_rgba(88,62,24,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#D9C5A8] hover:shadow-[0_16px_35px_rgba(88,62,24,0.08)]"
                >
                  <div>
                    <div className="mb-4 flex flex-wrap gap-1.5">
                      {(article.tags || []).slice(0, 3).map((item) => (
                        <span key={item} className="rounded-full bg-[#FFF5D8] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#9A7300]">
                          {item}
                        </span>
                      ))}
                    </div>
                    <h2 className="text-lg font-extrabold leading-snug text-[#171936] group-hover:text-[#A87800]">{article.title}</h2>
                    {article.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#6E6A7D]">{article.excerpt}</p>}
                  </div>
                  <div className="mt-5 border-t border-[#F3EADF] pt-4">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#77758B]">
                      <span className="flex items-center gap-1">
                        <UserRound className="h-3 w-3" />
                        {article.author || 'Editorial Team'}
                      </span>
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        {readableDate(article.updatedAt)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center text-xs font-bold text-[#171936] group-hover:text-[#A87800]">
                      Read article
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </Container>
    </div>
  )
}
