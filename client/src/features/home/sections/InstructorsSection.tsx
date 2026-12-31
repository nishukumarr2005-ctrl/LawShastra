import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { Star, BookOpen, Users } from 'lucide-react'
import { sectionArray, sectionDescription, sectionText, sectionTitle, type SectionContent } from '@/utils/homeContent'

type Props = {
  content?: SectionContent | null
}

const DEFAULT_PEOPLE = [
  {
    name: 'Editorial Team',
    role: 'Legal Research',
    company: 'LexQuora',
    bio: 'Practising lawyers and researchers who review every chapter, summary and source link before it is published.',
    avatar: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=240&auto=format&fit=crop&q=80',
    rating: 4.9,
    studentsCount: 45000,
    coursesCount: 120,
    badge: 'Verified',
  },
  {
    name: 'Constitutional Law Desk',
    role: 'Constitutional & Public Law',
    company: 'LexQuora',
    bio: 'Focused on fundamental rights, constitutional remedies and the structure of Indian public law.',
    avatar: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=240&auto=format&fit=crop&q=80',
    rating: 4.8,
    studentsCount: 32000,
    coursesCount: 84,
    badge: 'Desk',
  },
  {
    name: 'Criminal Law Desk',
    role: 'Criminal & Procedural Law',
    company: 'LexQuora',
    bio: 'Tracks the transition from IPC/CrPC to BNS/BNSS and keeps practical summaries current.',
    avatar: 'https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=240&auto=format&fit=crop&q=80',
    rating: 4.9,
    studentsCount: 27000,
    coursesCount: 66,
    badge: 'Desk',
  },
  {
    name: 'Commercial Law Desk',
    role: 'Corporate & Banking Law',
    company: 'LexQuora',
    bio: 'Covers contracts, banking regulation, insolvency and commercial litigation essentials.',
    avatar: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=240&auto=format&fit=crop&q=80',
    rating: 4.7,
    studentsCount: 21000,
    coursesCount: 58,
    badge: 'Desk',
  },
]

export function InstructorsSection({ content }: Props) {
  const eyebrow = sectionText(content, 'eyebrow', 'Curated by legal editors')
  const title = sectionTitle(content, 'Learn from material reviewed by people who practise law')
  const highlightWord = sectionText(content, 'highlightWord', 'practise')
  const description = sectionDescription(
    content,
    'Each desk focuses on a practice area, reviews updates and keeps the reading experience consistent.'
  )
  const people = sectionArray(content, 'items', DEFAULT_PEOPLE)

  return (
    <section id="instructors" className="py-16 lg:py-24 border-b border-[#EFEBE1] bg-[#FFFDF8]">
      <Container>
        <SectionHeading
          eyebrow={eyebrow}
          eyebrowColor="yellow"
          title={title}
          highlightWord={highlightWord}
          description={description}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {people.map((person: any) => (
            <div
              key={person.name}
              className="bg-white border border-[#EFEBE1] hover:border-[#D5D0C5] rounded-3xl p-6 transition-all duration-200 hover:shadow-md flex flex-col justify-between"
            >
              <div>
                <div className="relative mb-5 inline-block">
                  {person.avatar ? (
                    <img
                      src={person.avatar}
                      alt={person.name}
                      loading="lazy"
                      decoding="async"
                      className="w-20 h-20 rounded-2xl object-cover border-2 border-[#EFEBE1]"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#EFEBE1] bg-[#FFF9E5] text-2xl">
                      ⚖️
                    </div>
                  )}
                  {person.badge && (
                    <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-lg bg-[#FFD84D] text-[#25232B] text-[10px] font-extrabold uppercase tracking-wider border border-[#F5CC38] shadow-2xs">
                      {person.badge}
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-[#25232B] mb-0.5">{person.name}</h3>
                <p className="text-xs font-bold text-[#FF8A45] mb-1">{person.role}</p>
                <p className="text-xs font-medium text-[#77747F] mb-4">{person.company}</p>
                <p className="text-xs text-[#5C5963] leading-relaxed line-clamp-3 mb-6">{person.bio}</p>
              </div>

              <div className="pt-4 border-t border-[#F5F2EA] flex items-center justify-between text-xs text-[#77747F]">
                <div className="flex items-center gap-1 font-bold text-[#25232B]">
                  <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                  <span>{Number(person.rating || 0).toFixed(1)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#A19DA8]" />
                  <span>{Number(person.studentsCount || 0).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-[#A19DA8]" />
                  <span>{person.coursesCount || 0} resources</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
