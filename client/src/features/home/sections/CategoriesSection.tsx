import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { Button } from '@/components/ui/Button'
import type { CategoryApiItem } from '@/services/lawService'
import { sectionDescription, sectionText, sectionTitle, sectionValue, type SectionContent } from '@/utils/homeContent'

type Props = {
  content?: SectionContent | null
  categories?: CategoryApiItem[]
}

const fallbackAccents = [
  'bg-[#F1ECFF] text-[#5F42D9]',
  'bg-[#FFF1E8] text-[#DE7D4C]',
  'bg-[#EAF8EF] text-[#3E8E62]',
  'bg-[#F4F9FF] text-[#4867C7]',
]
const fallbackIcons = ['⚖️', '🏛️', '📜', '🛡️']

export function CategoriesSection({ content, categories = [] }: Props) {
  const eyebrow = sectionText(content, 'eyebrow', 'Explore Legal Domains')
  const title = sectionTitle(content, 'Browse the areas of law that matter most')
  const highlightWord = sectionText(content, 'highlightWord', 'law')
  const description = sectionDescription(
    content,
    'Start with a practice area, then move through the acts, rules and study notes curated for it.'
  )
  const buttonLabel = sectionText(content, 'buttonLabel', 'All categories')
  const items = categories.slice(0, Number(sectionValue(content, 'limit', 8)))

  return (
    <section className="py-16 lg:py-24 border-b border-[#EFEBE1] bg-[#FFFDF8]">
      <Container>
        <SectionHeading
          eyebrow={eyebrow}
          eyebrowColor="yellow"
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

        {items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#E5E0D3] bg-white p-10 text-center text-sm text-[#77747F]">
            No published categories yet. Add and publish categories from the Admin Dashboard.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {items.map((category, index) => {
              const accent = category.accentColor || ''
              return (
                <Link
                  key={category.id}
                  to={`/bare-acts?query=${encodeURIComponent(category.name)}`}
                  className="group rounded-3xl border border-[#EFEBE1] bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-[#D5D0C5] hover:shadow-md"
                >
                  <div className="mb-5 flex items-center justify-between">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-bold ${accent || fallbackAccents[index % fallbackAccents.length]}`}>
                      {category.icon || fallbackIcons[index % fallbackIcons.length]}
                    </div>
                    <span className="rounded-full bg-[#F7F3EA] px-2.5 py-1 text-[11px] font-bold text-[#6D6876]">
                      {category.count || 0} resources
                    </span>
                  </div>
                  <h3 className="mb-2 text-lg font-bold leading-snug text-[#25232B]">{category.name}</h3>
                  <p className="line-clamp-2 text-sm leading-relaxed text-[#77747F]">{category.description}</p>
                  <div className="mt-5 flex items-center border-t border-[#F5F2EA] pt-4 text-xs font-bold text-[#25232B] transition-colors group-hover:text-[#FF8A45]">
                    Explore collection
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </Container>
    </section>
  )
}
