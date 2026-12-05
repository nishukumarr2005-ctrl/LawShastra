import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Eye, UserRound } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { getPublicArticle, recordArticleView, type PublicArticle } from '@/services/lawService'

export function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const [article, setArticle] = useState<PublicArticle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    if (!slug) {
      setError('Article not found')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    getPublicArticle(slug)
      .then((data) => {
        if (alive) setArticle(data)
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Article not found')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [slug])

  // Count the visit once per browser per day and reflect the fresh total.
  useEffect(() => {
    if (!article) return
    let alive = true
    void recordArticleView(article.slug).then((views) => {
      if (alive && typeof views === 'number') {
        setArticle((prev) => (prev ? { ...prev, views } : prev))
      }
    })
    return () => {
      alive = false
    }
  }, [article?.id, article?.slug])

  if (loading) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center bg-[#FFF9F2]">
        <div className="text-sm font-semibold text-[#6E6A7D]">Loading article...</div>
      </div>
    )
  }

  if (error || !article) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center bg-[#FFF9F2] px-4 text-center">
        <div className="mb-4 text-4xl">📰</div>
        <h1 className="text-2xl font-black tracking-tight text-[#171936]">Article not found</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-[#6E6A7D]">{error || 'This article may have been unpublished.'}</p>
        <Link to="/articles" className="mt-6 inline-flex rounded-full bg-[#171936] px-5 py-2.5 text-sm font-bold text-white hover:opacity-90">
          Back to articles
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FFF9F2] text-[#171936]">
      <Container>
        <div className="py-8 lg:py-12">
          <Link to="/articles" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6E6A7D] hover:text-[#171936]">
            <ArrowLeft className="h-3.5 w-3.5" />
            All articles
          </Link>

          <article className="mx-auto mt-6 max-w-3xl">
            <div className="flex flex-wrap gap-1.5">
              {(article.tags || []).map((tag) => (
                <span key={tag} className="rounded-full bg-[#FFF5D8] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#9A7300]">
                  {tag}
                </span>
              ))}
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-[#171936] sm:text-4xl lg:text-5xl">{article.title}</h1>
            {article.excerpt && <p className="mt-4 text-base leading-7 text-[#6E6A7D]">{article.excerpt}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-5 border-y border-[#EEDFCB] py-4 text-xs text-[#77758B]">
              <span className="flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5" />
                {article.author || 'Editorial Team'}
              </span>
              {article.updatedAt && (
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {new Date(article.updatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" />
                {Number(article.views || 0).toLocaleString()} views
              </span>
            </div>

            <div className="mt-8 rounded-[28px] border border-[#EEDFCB] bg-white p-6 shadow-[0_16px_35px_rgba(88,62,24,0.06)] sm:p-10 lg:p-12">
              {article.content ? (
                <div className="cms-prose" dangerouslySetInnerHTML={{ __html: article.content }} />
              ) : (
                <p className="text-sm leading-7 text-[#6E6A7D]">This article has no content yet.</p>
              )}
            </div>
          </article>
        </div>
      </Container>
    </div>
  )
}
