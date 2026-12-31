import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Sparkles, Search, Star, Users, CheckCircle2, ArrowRight, GraduationCap } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { Button } from '@/components/ui/Button'
import { LazyImage } from '@/components/common/LazyImage'
import { sectionArray, sectionText, type SectionContent } from '@/utils/homeContent'

type HeroProps = {
  content?: SectionContent | null
  featuredLaw?: { title: string; slug?: string; summary?: string } | null
}

const DEFAULT_PILLS = [
  { label: 'Fundamental Rights', query: 'Fundamental Rights' },
  { label: 'Criminal Law', query: 'Criminal Law' },
  { label: 'Banking Law', query: 'Banking Law' },
  { label: 'Civil Procedure', query: 'Civil' },
]

const DEFAULT_STATS = [
  { value: '4.9 / 5.0', label: 'from 45k+ learners' },
  { value: '120,000+', label: 'Students guided' },
  { value: '98.4%', label: 'Would recommend' },
]

const DEFAULT_POINTS = ['Plain-language explanations', 'Chapter-wise bare acts', 'Exam-ready study notes']
const DEFAULT_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&auto=format&fit=crop&q=80',
]

export function HeroSection({ content, featuredLaw }: HeroProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()
  const eyebrow = sectionText(content, 'eyebrow', 'Structured legal knowledge for India')
  const headline = sectionText(content, 'headline', sectionText(content, 'heading', 'Understand the law.'))
  const highlightWord = sectionText(content, 'highlightWord', 'law.')
  const subtitle = sectionText(
    content,
    'subtitle',
    sectionText(
      content,
      'subheading',
      'Bare acts, commentaries and study resources curated for students, researchers and practitioners — explained clearly and organised for real use.'
    )
  )
  const searchPlaceholder = sectionText(content, 'searchPlaceholder', 'Search an act, topic or section...')
  const searchButtonLabel = sectionText(content, 'searchButtonLabel', 'Search Library')
  const quickPills = sectionArray(content, 'quickPills', DEFAULT_PILLS)
  const stats = sectionArray(content, 'stats', DEFAULT_STATS)
  const avatars = sectionArray(content, 'avatars', DEFAULT_AVATARS)
  const featuredKicker = sectionText(content, 'featuredKicker', 'Featured Bare Act')
  const featuredTitle = sectionText(content, 'featuredTitle', featuredLaw?.title || 'Constitution of India')
  const featuredBadge = sectionText(content, 'featuredBadge', '4.9')
  const featuredImage = sectionText(
    content,
    'featuredImage',
    'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=900&auto=format&fit=crop&q=80'
  )
  const featuredLabel = sectionText(content, 'featuredLabel', 'Study Companion')
  const featuredCaption = sectionText(content, 'featuredCaption', 'Updated for current syllabi and practice')
  const featuredPoints = sectionArray(content, 'featuredPoints', DEFAULT_POINTS)
  const featuredCtaLabel = sectionText(content, 'featuredCtaLabel', 'Open Study Library')
  const featuredCtaPath = sectionText(content, 'featuredCtaPath', featuredLaw?.slug ? `/bare-acts/${featuredLaw.slug}` : '/bare-acts')
  const badgeOneTitle = sectionText(content, 'badgeOneTitle', 'Verified Sources')
  const badgeOneBody = sectionText(content, 'badgeOneBody', 'Curated legal material')
  const badgeTwoTitle = sectionText(content, 'badgeTwoTitle', 'Active Community')
  const badgeTwoBody = sectionText(content, 'badgeTwoBody', 'Students, researchers & practitioners')

  const firstStat = stats[0]
  const secondStat = stats[1]
  const thirdStat = stats[2]

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const query = searchQuery.trim()
    navigate(query ? `/bare-acts?query=${encodeURIComponent(query)}` : '/bare-acts')
  }

  const renderHeadline = () => {
    const parts = headline.split(highlightWord)
    if (!highlightWord || parts.length < 2) return headline
    return (
      <>
        {parts[0]}
        <span className="relative inline-block">
          <span className="relative z-10">{highlightWord}</span>
          <span className="absolute bottom-2 left-0 w-full h-3.5 bg-[#FFD84D] -rotate-1 rounded-sm -z-0" />
        </span>
        {parts.slice(1).join(highlightWord)}
      </>
    )
  }

  return (
    <section className="relative overflow-hidden pt-8 pb-16 lg:pt-16 lg:pb-24 border-b border-[#EFEBE1]">
      <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[900px] h-[450px] bg-[#FFF9E5]/60 rounded-full blur-3xl -z-10 pointer-events-none" />

      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          <div className="lg:col-span-7 flex flex-col items-start">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF9E5] border border-[#FFE885] text-[#9A7300] text-xs font-bold uppercase tracking-wider mb-6 shadow-2xs">
              <Sparkles className="w-4 h-4 text-[#FF8A45]" />
              <span>{eyebrow}</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#25232B] tracking-tight leading-[1.12] mb-6">
              {renderHeadline()}
            </h1>

            <p className="text-base sm:text-lg text-[#5C5963] leading-relaxed max-w-xl mb-8">{subtitle}</p>

            <form
              onSubmit={handleSearchSubmit}
              className="w-full max-w-xl bg-white border border-[#EFEBE1] hover:border-[#D5D0C5] p-2 rounded-2xl sm:rounded-3xl shadow-sm transition-all flex flex-col sm:flex-row items-center gap-2 mb-4"
            >
              <div className="relative flex-1 w-full flex items-center pl-3">
                <Search className="w-5 h-5 text-[#A19DA8] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full py-2.5 px-3 text-sm text-[#25232B] placeholder:text-[#A19DA8] font-medium bg-transparent focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full sm:w-auto shrink-0"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {searchButtonLabel}
              </Button>
            </form>

            <div className="flex items-center gap-2 flex-wrap mb-10 text-xs">
              <span className="text-[#77747F] font-semibold">Popular:</span>
              {quickPills.map((pill: { label: string; query?: string }) => (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() => navigate(`/bare-acts?query=${encodeURIComponent(pill.query || pill.label)}`)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#EFEBE1] text-[#25232B] hover:border-[#FF8A45] hover:text-[#FF8A45] transition-colors font-medium shadow-2xs"
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="pt-6 border-t border-[#EFEBE1] w-full flex flex-wrap items-center gap-6 sm:gap-10">
              {firstStat && (
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-2">
                    {avatars.slice(0, 3).map((src: string, index: number) => (
                      <img
                        key={`${src}-${index}`}
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="w-8 h-8 rounded-full border-2 border-white object-cover"
                      />
                    ))}
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1 text-xs font-bold text-[#25232B]">
                      <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                      <span>{firstStat.value}</span>
                    </div>
                    <span className="text-[11px] text-[#77747F]">{firstStat.label}</span>
                  </div>
                </div>
              )}

              {secondStat && (
                <>
                  <div className="h-8 w-px bg-[#EFEBE1]" />
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold text-[#25232B]">{secondStat.value}</span>
                    <span className="text-[11px] text-[#77747F]">{secondStat.label}</span>
                  </div>
                </>
              )}

              {thirdStat && (
                <>
                  <div className="hidden sm:block h-8 w-px bg-[#EFEBE1]" />
                  <div className="hidden sm:flex flex-col">
                    <span className="text-sm font-extrabold text-[#25232B]">{thirdStat.value}</span>
                    <span className="text-[11px] text-[#77747F]">{thirdStat.label}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="relative bg-white border border-[#EFEBE1] rounded-3xl p-4 sm:p-5 shadow-lg">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#F4F1EA] mb-4">
                <LazyImage src={featuredImage} alt={featuredTitle} eager wrapperClassName="h-full w-full" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 text-white">
                  <span className="px-2 py-0.5 rounded-lg bg-[#FF8A45] text-[11px] font-bold uppercase tracking-wider">
                    {featuredLabel}
                  </span>
                  <p className="text-xs font-bold mt-1">{featuredCaption}</p>
                </div>
              </div>

              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <span className="text-[11px] font-bold text-[#FF8A45] uppercase tracking-wider">{featuredKicker}</span>
                  <h4 className="text-sm sm:text-base font-extrabold text-[#25232B] line-clamp-2">{featuredTitle}</h4>
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-[#9A7300] bg-[#FFF9E5] px-2 py-1 rounded-xl border border-[#FFE885]">
                  <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                  <span>{featuredBadge}</span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-[#5C5963] mb-4 bg-[#FFFDF8] border border-[#F0ECE1] rounded-xl p-3">
                {featuredPoints.slice(0, 3).map((point: string) => (
                  <div key={point} className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>

              <Link to={featuredCtaPath}>
                <Button variant="dark" size="sm" className="w-full">
                  {featuredCtaLabel}
                </Button>
              </Link>
            </div>

            <div className="absolute -top-6 -right-4 sm:-right-6 bg-white border border-[#EFEBE1] rounded-2xl p-3 shadow-md hidden sm:flex items-center gap-3 animate-bounce-subtle">
              <div className="w-10 h-10 rounded-xl bg-[#FFF3EB] text-[#FF8A45] border border-[#FFD0B3] flex items-center justify-center">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex flex-col pr-2">
                <span className="text-xs font-extrabold text-[#25232B]">{badgeOneTitle}</span>
                <span className="text-[10px] text-[#77747F]">{badgeOneBody}</span>
              </div>
            </div>

            <div className="absolute -bottom-6 -left-4 sm:-left-6 bg-white border border-[#EFEBE1] rounded-2xl p-3 shadow-md hidden sm:flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F3EEFC] text-[#7952D9] border border-[#DDD0F7] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div className="flex flex-col pr-2">
                <span className="text-xs font-extrabold text-[#25232B]">{badgeTwoTitle}</span>
                <span className="text-[10px] text-[#77747F]">{badgeTwoBody}</span>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
