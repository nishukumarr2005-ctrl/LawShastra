import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { Button } from '@/components/ui/Button'
import type { LawApiItem } from '@/services/lawService'
import { sectionArray, sectionDescription, sectionText, sectionTitle, sectionValue, type SectionContent } from '@/utils/homeContent'
import { cn } from '@/utils/cn'

type Props = {
  content?: SectionContent | null
  laws?: Array<LawApiItem & { slug?: string }>
}

const DEFAULT_TABS = [
  { id: 'all', label: 'All Resources' },
  { id: 'featured', label: 'Featured' },
  { id: 'Civil', label: 'Civil Law' },
  { id: 'Criminal', label: 'Criminal Law' },
  { id: 'Banking', label: 'Banking Law' },
]

const fallbackSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export function FeaturedCourses({ content, laws = [] }: Props) {
  const [activeTab, setActiveTab] = useState('all')
  const eyebrow = sectionText(content, 'eyebrow', 'Legal Library')
  const title = sectionTitle(content, 'Read the acts, understand the context')
  const highlightWord = sectionText(content, 'highlightWord', 'context')
  const description = sectionDescription(
    content,
    'Every resource is organised chapter by chapter, with clean typography and a searchable reading view.'
  )
  const tabs = sectionArray(content, 'tabs', DEFAULT_TABS)
  const buttonLabel = sectionText(content, 'buttonLabel', 'Open full library')
  const limit = Number(sectionValue(content, 'limit', 6))

  const filtered = useMemo(() => {
    const selected = String(activeTab)
    const list = laws.filter((law) => {
      if (selected === 'all') return true
      if (selected === 'featured') return Boolean(law.shortTitle) || law.status === 'Published'
      return String(law.category || '').toLowerCase().includes(selected.toLowerCase())
    })
    return list.slice(0, limit)
  }, [activeTab, laws, limit])

  return (
    <section className="py-16 lg:py-24 border-b border-[#EFEBE1] bg-white">
      <Container>
        <SectionHeading
          eyebrow={eyebrow}
          eyebrowColor="orange"
          title={title}
          highlightWord={highlightWord}
          description={description}
          action={
            <Link to="/bare-acts">
              <Button variant="secondary" rightIcon={<ArrowRight className="w-4 h-4" />}>
                {buttonLabel}
              </Button>
            </Link>
          }
        />

        <div className="mb-8 flex flex-wrap gap-2">
          {tabs.map((tab: { id: string; label: string }) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'rounded-xl border px-4 py-2 text-xs font-bold transition-colors',
                activeTab === tab.id
                  ? 'border-[#25232B] bg-[#25232B] text-white'
                  : 'border-[#EFEBE1] bg-[#FFFDF8] text-[#5C5963] hover:border-[#D5D0C5]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#E5E0D3] bg-[#FFFDF8] p-10 text-center text-sm text-[#77747F]">
            No published legal resources match this filter yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((law) => (
              <Link
                key={law.id}
                to={`/bare-acts/${law.slug || fallbackSlug(law.title)}`}
                className="group flex h-full flex-col justify-between rounded-3xl border border-[#EFEBE1] bg-[#FFFDF8] p-6 transition-all hover:-translate-y-0.5 hover:border-[#FF8A45] hover:shadow-md"
              >
                <div>
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#FFE885] bg-[#FFF9E5] text-[#9A7300]">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-[#F7F3EA] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#77747F]">
                      {law.category || 'Legal resource'}
                    </span>
                  </div>
                  <h3 className="mb-2 line-clamp-2 text-lg font-bold leading-snug text-[#25232B]">{law.title}</h3>
                  <p className="line-clamp-3 text-sm leading-relaxed text-[#77747F]">
                    {law.summary || 'Chapter-wise bare act with a clean reading view.'}
                  </p>
                </div>
                <div className="mt-5 flex items-center border-t border-[#F5F2EA] pt-4 text-xs font-bold text-[#25232B] transition-colors group-hover:text-[#FF8A45]">
                  Read now
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}
