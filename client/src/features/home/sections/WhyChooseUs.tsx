import { BookOpenCheck, Scale, ShieldCheck, Users, Gavel, Library } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { sectionArray, sectionDescription, sectionText, sectionTitle, type SectionContent } from '@/utils/homeContent'

type Props = {
  content?: SectionContent | null
}

const DEFAULT_PILLARS = [
  {
    icon: 'Scale',
    accent: 'yellow',
    title: 'Primary law, cleanly organised',
    description: 'Bare acts and rules arranged chapter by chapter so you can move from section to section without losing context.',
    highlight: 'Chapter-wise structure',
  },
  {
    icon: 'BookOpenCheck',
    accent: 'orange',
    title: 'Explanations that stay practical',
    description: 'Concise summaries and study notes turn dense statutory language into something you can revise and apply.',
    highlight: 'Plain-language notes',
  },
  {
    icon: 'Library',
    accent: 'purple',
    title: 'A library built for research',
    description: 'Cross-reference categories, subcategories and source links without leaving the reading experience.',
    highlight: 'Connected resources',
  },
  {
    icon: 'Users',
    accent: 'slate',
    title: 'Made for every legal learner',
    description: 'Useful for students, researchers and practitioners who need reliable material without the noise.',
    highlight: 'Learners and practitioners',
  },
]

const icons = { Scale, BookOpenCheck, Library, Users, ShieldCheck, Gavel }

export function WhyChooseUs({ content }: Props) {
  const eyebrow = sectionText(content, 'eyebrow', 'The LexQuora Standard')
  const title = sectionTitle(content, 'Built for deep understanding, not just surface reading')
  const highlightWord = sectionText(content, 'highlightWord', 'understanding')
  const description = sectionDescription(
    content,
    'Dense legal material becomes manageable when it is structured, cross-linked and written for the way you actually study.'
  )
  const footerLabel = sectionText(content, 'footerLabel', 'Verified standard')
  const pillars = sectionArray(content, 'pillars', sectionArray(content, 'items', DEFAULT_PILLARS))

  const accentStyles = {
    yellow: {
      card: 'hover:border-[#FFD84D]',
      iconWrap: 'bg-[#FFF9E5] text-[#9A7300] border-[#FFE885]',
      badge: 'bg-[#FFF9E5] text-[#9A7300]',
    },
    orange: {
      card: 'hover:border-[#FF8A45]',
      iconWrap: 'bg-[#FFF3EB] text-[#C25413] border-[#FFD0B3]',
      badge: 'bg-[#FFF3EB] text-[#C25413]',
    },
    purple: {
      card: 'hover:border-[#7952D9]',
      iconWrap: 'bg-[#F3EEFC] text-[#5B32BF] border-[#DDD0F7]',
      badge: 'bg-[#F3EEFC] text-[#5B32BF]',
    },
    slate: {
      card: 'hover:border-[#D5D0C5]',
      iconWrap: 'bg-[#F4F1EA] text-[#47444F] border-[#E5E0D3]',
      badge: 'bg-[#F4F1EA] text-[#47444F]',
    },
  }

  return (
    <section id="why-us" className="py-16 lg:py-24 border-b border-[#EFEBE1] bg-white">
      <Container>
        <SectionHeading
          align="center"
          eyebrow={eyebrow}
          eyebrowColor="purple"
          title={title}
          highlightWord={highlightWord}
          description={description}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {pillars.map((pillar, index) => {
            const currentAccent = accentStyles[(pillar.accent || 'yellow') as keyof typeof accentStyles] || accentStyles.yellow
            const Icon = icons[(pillar.icon || 'Scale') as keyof typeof icons] || Scale
            return (
              <div
                key={`${pillar.title}-${index}`}
                className={`bg-[#FFFDF8] border border-[#EFEBE1] rounded-3xl p-6 transition-all duration-200 hover:shadow-md flex flex-col justify-between ${currentAccent.card}`}
              >
                <div>
                  <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-5 ${currentAccent.iconWrap}`}>
                    <Icon className="w-6 h-6" />
                  </div>

                  {pillar.highlight && (
                    <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-3 ${currentAccent.badge}`}>
                      {pillar.highlight}
                    </span>
                  )}

                  <h3 className="text-lg font-bold text-[#25232B] mb-2 leading-snug">{pillar.title}</h3>
                  <p className="text-xs sm:text-sm text-[#77747F] leading-relaxed">{pillar.description}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#F5F2EA] flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>{footerLabel}</span>
                </div>
              </div>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
