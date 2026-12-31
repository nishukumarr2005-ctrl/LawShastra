import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { Star, Quote } from 'lucide-react'
import { sectionArray, sectionDescription, sectionText, sectionTitle, type SectionContent } from '@/utils/homeContent'

type Props = {
  content?: SectionContent | null
}

const DEFAULT_TESTIMONIALS = [
  {
    name: 'Aarav Mehta',
    role: 'Law Student',
    company: 'NLU',
    content: 'The chapter-wise structure makes revision far less overwhelming. I can move between the bare act and the summary without losing my place.',
    avatar: '',
    rating: 5,
    courseTaken: 'Constitutional Law',
  },
  {
    name: 'Priya Nair',
    role: 'Advocate',
    company: 'High Court',
    content: 'A reliable first stop when I need to check a provision or refresh the surrounding context before drafting.',
    avatar: '',
    rating: 5,
    courseTaken: 'Civil Procedure',
  },
  {
    name: 'Rohan Iyer',
    role: 'Researcher',
    company: 'Policy Centre',
    content: 'The source links and clean reading view save a lot of time. It feels like a library rather than a content dump.',
    avatar: '',
    rating: 5,
    courseTaken: 'Criminal Law',
  },
]

export function TestimonialsSection({ content }: Props) {
  const eyebrow = sectionText(content, 'eyebrow', 'Learner stories')
  const title = sectionTitle(content, 'Used by students, researchers and practitioners')
  const highlightWord = sectionText(content, 'highlightWord', 'practitioners')
  const description = sectionDescription(
    content,
    'A few notes from people using LexQuora to study, research and keep up with legal developments.'
  )
  const testimonials = sectionArray(content, 'items', DEFAULT_TESTIMONIALS)

  return (
    <section className="py-16 lg:py-24 border-b border-[#EFEBE1] bg-white">
      <Container>
        <SectionHeading
          align="center"
          eyebrow={eyebrow}
          eyebrowColor="orange"
          title={title}
          highlightWord={highlightWord}
          description={description}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {testimonials.map((test: any, index: number) => {
            const quote = test.content ?? test.quote ?? ''
            const name = test.name ?? test.author ?? 'Learner'
            const rating = Number(test.rating || 5)
            return (
            <div
              key={`${name}-${index}`}
              className="bg-[#FFFDF8] border border-[#EFEBE1] rounded-3xl p-6 sm:p-8 flex flex-col justify-between hover:border-[#D5D0C5] transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.max(1, rating) }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                    ))}
                  </div>
                  <Quote className="w-6 h-6 text-[#E5E0D3]" />
                </div>

                <p className="text-sm sm:text-base text-[#25232B] font-medium leading-relaxed mb-6 italic">
                  &ldquo;{quote}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-[#F5F2EA]">
                <div className="flex items-center gap-3 mb-3">
                  {test.avatar ? (
                    <img src={test.avatar} alt={name} loading="lazy" decoding="async" className="w-10 h-10 rounded-full object-cover border border-[#EFEBE1]" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFEBE1] bg-[#FFF9E5] text-sm font-bold text-[#9A7300]">
                      {String(name).charAt(0)}
                    </div>
                  )}
                  <div>
                    <h4 className="text-sm font-bold text-[#25232B]">{name}</h4>
                    {(test.role || test.company) && (
                      <p className="text-xs text-[#77747F]">
                        {test.role || 'Reader'}
                        {test.company && <> at <span className="font-semibold text-[#25232B]">{test.company}</span></>}
                      </p>
                    )}
                  </div>
                </div>

                {test.courseTaken && (
                  <div className="text-[11px] font-semibold text-[#FF8A45] bg-[#FFF3EB] px-2.5 py-1 rounded-lg border border-[#FFD0B3] line-clamp-1 inline-block">
                    Studying: {test.courseTaken}
                  </div>
                )}
              </div>
            </div>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
