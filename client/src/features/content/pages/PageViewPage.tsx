import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { getPublicPage, type PublicPage } from '@/services/lawService'

type Props = {
  slug?: string
}

export function PageViewPage({ slug: fixedSlug }: Props) {
  const params = useParams<{ slug: string }>()
  const slug = fixedSlug || params.slug || ''
  const [page, setPage] = useState<PublicPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    getPublicPage(slug)
      .then((data) => {
        if (alive) setPage(data)
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Page not found')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [slug])

  if (loading) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center bg-[#FFF9F2]">
        <div className="text-sm font-semibold text-[#6E6A7D]">Loading page...</div>
      </div>
    )
  }

  if (error || !page) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center bg-[#FFF9F2] px-4 text-center">
        <div className="mb-4 text-4xl">📄</div>
        <h1 className="text-2xl font-black tracking-tight text-[#171936]">Page not found</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-[#6E6A7D]">
          This page may have been unpublished or moved. Try the main library instead.
        </p>
        <Link to="/bare-acts" className="mt-6 inline-flex rounded-full bg-[#171936] px-5 py-2.5 text-sm font-bold text-white hover:opacity-90">
          Browse legal resources
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FFF9F2] text-[#171936]">
      <Container>
        <div className="py-8 lg:py-12">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6E6A7D] hover:text-[#171936]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back home
          </Link>
          <div className="mt-6 max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#F5D77C] bg-[#FFFDF7] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#A87800]">
              {page.template || 'Information'}
            </div>
            <h1 className="text-3xl font-black tracking-tight text-[#171936] sm:text-4xl lg:text-5xl">{page.title}</h1>
            {page.updatedAt && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#77758B]">
                <CalendarDays className="h-3.5 w-3.5" />
                Updated {new Date(page.updatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            )}
          </div>
          <div className="mt-8 rounded-[28px] border border-[#EEDFCB] bg-white p-6 shadow-[0_16px_35px_rgba(88,62,24,0.06)] sm:p-10 lg:p-12">
            {page.content ? (
              <div className="cms-prose" dangerouslySetInnerHTML={{ __html: page.content }} />
            ) : (
              <p className="text-sm leading-7 text-[#6E6A7D]">This page has no content yet.</p>
            )}
          </div>
        </div>
      </Container>
    </div>
  )
}
