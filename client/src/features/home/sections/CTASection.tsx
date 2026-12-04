import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ShieldCheck, Zap } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { Button } from '@/components/ui/Button'
import { sectionArray, sectionText, sectionTitle, type SectionContent } from '@/utils/homeContent'

type Props = {
  content?: SectionContent | null
}

const DEFAULT_GUARANTEES = [
  'Free to browse published resources',
  'No account required to read',
  'Updated as the law changes',
]

export function CTASection({ content }: Props) {
  const eyebrow = sectionText(content, 'eyebrow', 'Start with one topic')
  const title = sectionTitle(content, 'Build a legal reading habit that actually lasts')
  const subtitle = sectionText(
    content,
    'subtitle',
    sectionText(
      content,
      'subheading',
      'Pick a practice area, open a bare act and read one chapter at a time. The library is here when you are ready to go deeper.'
    )
  )
  const primaryLabel = sectionText(content, 'primaryLabel', sectionText(content, 'ctaLabel', 'Browse legal resources'))
  const primaryPath = sectionText(content, 'primaryPath', sectionText(content, 'ctaPath', '/bare-acts'))
  const secondaryLabel = sectionText(content, 'secondaryLabel', 'Read legal insights')
  const secondaryPath = sectionText(content, 'secondaryPath', '/articles')
  const guarantees = sectionArray(content, 'guarantees', DEFAULT_GUARANTEES)
  const shieldLabel = sectionText(content, 'shieldLabel', 'Curated and source-linked')

  return (
    <section className="py-16 lg:py-24 bg-[#FFFDF8]">
      <Container>
        <div className="relative overflow-hidden bg-[#FFD84D] rounded-3xl lg:rounded-[36px] p-8 sm:p-12 lg:p-16 border border-[#F5CC38] shadow-sm">
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/20 rounded-full blur-2xl pointer-events-none -mr-20 -mt-20" />

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 backdrop-blur-xs text-[#25232B] text-xs font-bold uppercase tracking-wider mb-6 shadow-2xs">
              <Zap className="w-3.5 h-3.5 fill-[#FF8A45] text-[#FF8A45]" />
              <span>{eyebrow}</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#25232B] tracking-tight leading-tight mb-6">
              {title}
            </h2>

            <p className="text-base sm:text-lg text-[#3E3A46] font-medium leading-relaxed mb-8 max-w-2xl">{subtitle}</p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 mb-10">
              <Link to={primaryPath}>
                <Button
                  variant="dark"
                  size="lg"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="w-full sm:w-auto shadow-md"
                >
                  {primaryLabel}
                </Button>
              </Link>
              <Link to={secondaryPath}>
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto bg-white/90 hover:bg-white text-[#25232B] border-transparent"
                >
                  {secondaryLabel}
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-bold text-[#25232B]">
              {guarantees.map((item: string) => (
                <div key={item} className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#25232B]" />
                  <span>{item}</span>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#25232B]" />
                <span>{shieldLabel}</span>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
