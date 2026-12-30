import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { HeroSection } from '../sections/HeroSection'
import { CategoriesSection } from '../sections/CategoriesSection'
import { FeaturedCourses } from '../sections/FeaturedCourses'
import { WhyChooseUs } from '../sections/WhyChooseUs'
import { InstructorsSection } from '../sections/InstructorsSection'
import { TestimonialsSection } from '../sections/TestimonialsSection'
import { CTASection } from '../sections/CTASection'
import { Container } from '@/components/ui/Container'
import { HomePageSkeleton } from '@/components/ui/PageSkeletons'
import { getPublicCatalog, getPublicCms, type PublicCatalog } from '@/services/lawService'
import type { HomepageBlock, PublicBanner, PublicCms } from '@/types/site'
import { sectionText } from '@/utils/homeContent'

const FALLBACK_BLOCKS: HomepageBlock[] = [
  { id: 1, title: 'Hero', type: 'Hero', enabled: true, order: 1 },
  { id: 2, title: 'Categories', type: 'Categories', enabled: true, order: 2 },
  { id: 3, title: 'Featured Resources', type: 'Featured', enabled: true, order: 3 },
  { id: 4, title: 'Why LexQuora', type: 'Why', enabled: true, order: 4 },
  { id: 5, title: 'Editorial Desks', type: 'Instructors', enabled: true, order: 5 },
  { id: 6, title: 'Testimonials', type: 'Testimonials', enabled: true, order: 6 },
  { id: 7, title: 'Final CTA', type: 'CTA', enabled: true, order: 7 },
]

function BannerStrip({ banner }: { banner: PublicBanner }) {
  const subtitle = sectionText(banner.content, 'subtitle', '')
  const ctaLabel = sectionText(banner.content, 'ctaLabel', 'Learn more')
  const ctaPath = banner.link || sectionText(banner.content, 'ctaPath', '/bare-acts')
  const isExternal = /^(https?:)?\/\//i.test(ctaPath)
  return (
    <section className="border-b border-[#F0D98A] bg-[#FFF7D6]">
      <Container>
        <div className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#9A7300] shadow-2xs">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#25232B]">{banner.title}</p>
              {subtitle && <p className="mt-0.5 text-xs text-[#6D6876]">{subtitle}</p>}
            </div>
          </div>
          {ctaLabel && (
            isExternal ? (
              <a
                href={ctaPath}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25232B] px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                {ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link
                to={ctaPath}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25232B] px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                {ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )
          )}
        </div>
      </Container>
    </section>
  )
}

function CustomBlock({ block }: { block: HomepageBlock }) {
  const title = sectionText(block.content, 'title', block.title)
  const body = sectionText(block.content, 'body', '')
  const eyebrow = sectionText(block.content, 'eyebrow', '')
  if (!title && !body) return null
  return (
    <section className="border-b border-[#EFEBE1] bg-[#FFFDF8] py-16">
      <Container>
        <div className="mx-auto max-w-3xl rounded-3xl border border-[#EFEBE1] bg-white p-8 text-center">
          {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#C25413]">{eyebrow}</p>}
          <h2 className="text-2xl font-extrabold tracking-tight text-[#25232B]">{title}</h2>
          {body && <p className="mt-3 text-sm leading-relaxed text-[#77747F]">{body}</p>}
        </div>
      </Container>
    </section>
  )
}

export function HomePage() {
  const [cms, setCms] = useState<PublicCms | null>(null)
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    Promise.allSettled([getPublicCms(), getPublicCatalog()]).then(([cmsResult, catalogResult]) => {
      if (!alive) return
      if (cmsResult.status === 'fulfilled') setCms(cmsResult.value)
      if (catalogResult.status === 'fulfilled') setCatalog(catalogResult.value)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [])

  const blocks = useMemo(() => {
    const remote = (cms?.homepageBlocks || []).filter((block) => block.enabled !== false)
    if (remote.length === 0) return FALLBACK_BLOCKS
    return [...remote].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }, [cms])

  const topBanner = useMemo(
    () =>
      (cms?.banners || []).find((banner) => {
        const location = String(banner.location || '').toLowerCase()
        return location.includes('home') || location.includes('top')
      }) || null,
    [cms]
  )

  const laws = catalog?.laws || []
  const categories = catalog?.categories || []
  const featuredLaw = laws[0] || null

  if (loading) return <HomePageSkeleton />

  return (
    <>
      {topBanner && <BannerStrip banner={topBanner} />}
      {blocks.map((block) => {
        const type = String(block.type || '').toLowerCase()
        const content = block.content || null
        if (type.includes('hero')) {
          return <HeroSection key={block.id} content={content} featuredLaw={featuredLaw} />
        }
        if (type.includes('categor')) {
          return <CategoriesSection key={block.id} content={content} categories={categories} />
        }
        if (type.includes('featured') || type.includes('collection') || type.includes('course') || type.includes('resource')) {
          return <FeaturedCourses key={block.id} content={content} laws={laws} />
        }
        if (type.includes('why') || type.includes('benefit') || type.includes('value')) {
          return <WhyChooseUs key={block.id} content={content} />
        }
        if (type.includes('instructor') || type.includes('team') || type.includes('editor')) {
          return <InstructorsSection key={block.id} content={content} />
        }
        if (type.includes('testimonial') || type.includes('review')) {
          return <TestimonialsSection key={block.id} content={content} />
        }
        if (type.includes('cta') || type.includes('call')) {
          return <CTASection key={block.id} content={content} />
        }
        return <CustomBlock key={block.id} block={block} />
      })}
    </>
  )
}
