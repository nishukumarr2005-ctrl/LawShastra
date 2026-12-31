import { Skeleton, SkeletonGroup } from './Skeleton'
import { Container } from './Container'

const line = 'h-3 rounded-lg bg-[#EFE9DF]'
const card = 'rounded-[24px] border border-[#EFE6D8] bg-white p-6'

/** Full homepage loading state: hero, category grid and featured resources. */
export function HomePageSkeleton() {
  return (
    <SkeletonGroup label="Loading homepage" showBrandLoader className="bg-[#FFFDF8]">
      <div className="border-b border-[#EFEBE1] bg-gradient-to-b from-[#FFF9E5]/70 to-[#FFFDF8] py-12 lg:py-20">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Skeleton className="h-8 w-64 rounded-full" />
              <Skeleton className="mt-6 h-12 w-4/5 rounded-2xl" />
              <Skeleton className="mt-3 h-12 w-3/5 rounded-2xl" />
              <Skeleton className="mt-5 h-4 w-full max-w-lg" />
              <Skeleton className="mt-2.5 h-4 w-4/5 max-w-md" />
              <Skeleton className="mt-8 h-14 w-full max-w-xl rounded-2xl" />
              <div className="mt-4 flex flex-wrap gap-2">
                {[28, 32, 26, 30].map((w, i) => (
                  <Skeleton key={i} className="h-7 rounded-full" style={{ width: `${w * 4}px` }} />
                ))}
              </div>
              <div className="mt-8 flex gap-8">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-6 w-24" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5">
              <Skeleton className="h-[360px] w-full rounded-[28px]" />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Skeleton className="h-16 rounded-2xl" />
                <Skeleton className="h-16 rounded-2xl" />
              </div>
            </div>
          </div>
        </Container>
      </div>

      <div className="border-b border-[#EFEBE1] bg-[#FFFDF8] py-16 lg:py-24">
        <Container>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-3">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-9 w-80 max-w-full" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
          <div className="mt-9 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className={card}>
                <div className="mb-5 flex items-center justify-between">
                  <Skeleton className="h-12 w-12 rounded-2xl" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-4/5" />
                <Skeleton className="mt-5 h-4 w-32" />
              </div>
            ))}
          </div>
        </Container>
      </div>

      <div className="border-b border-[#EFEBE1] bg-white py-16 lg:py-24">
        <Container>
          <div className="space-y-3">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-9 w-96 max-w-full" />
            <Skeleton className="h-4 w-[440px] max-w-full" />
          </div>
          <div className="mt-7 flex gap-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-xl" />
            ))}
          </div>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className={card}>
                <div className="mb-5 flex items-center justify-between">
                  <Skeleton className="h-11 w-11 rounded-2xl" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-5/6" />
                <Skeleton className="mt-2 h-3 w-2/3" />
                <Skeleton className="mt-5 h-4 w-24" />
              </div>
            ))}
          </div>
        </Container>
      </div>
    </SkeletonGroup>
  )
}

/** Stat values in the Bare Acts hero while the catalog loads. */
export function CategoriesStatsSkeleton() {
  return (
    <SkeletonGroup label="Loading library counts" className="flex items-center gap-2.5">
      <Skeleton className="h-7 w-12 rounded-lg" />
      <Skeleton className="h-3 w-20 rounded-md" />
    </SkeletonGroup>
  )
}

/** Category filter pills while the catalog loads. */
export function CategoryFiltersSkeleton() {
  return (
    <SkeletonGroup label="Loading categories" className="flex items-center gap-2 overflow-hidden pb-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-8 w-28 shrink-0 rounded-full" />
      ))}
    </SkeletonGroup>
  )
}

/** Popular acts list in the left sidebar while the catalog loads. */
export function PopularActsSkeleton() {
  return (
    <SkeletonGroup label="Loading popular acts" className="space-y-2">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Skeleton className="h-6 w-6 shrink-0 rounded-md" />
          <Skeleton className="h-3.5 flex-1" />
          <Skeleton className="h-3.5 w-3.5 shrink-0 rounded" />
        </div>
      ))}
    </SkeletonGroup>
  )
}

/** Category cards in the Bare Acts grid with the real card anatomy. */
export function CategoryCardsSkeleton() {
  return (
    <SkeletonGroup label="Loading bare act categories" className="grid gap-5 md:grid-cols-2">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="rounded-[26px] border border-[#EEE4D9] bg-white p-6 shadow-[0_8px_24px_rgba(87,64,26,0.03)]"
        >
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-12 w-12 rounded-2xl" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="mt-5 h-5 w-2/3" />
          <Skeleton className="mt-2 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
          <div className="mt-5 flex gap-2">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <div className="mt-5 space-y-2 border-t border-[#F3EDE3] pt-4">
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
        </div>
      ))}
    </SkeletonGroup>
  )
}

/** Full act detail page loading state: header, tabs, reading pane and sidebar. */
export function LawDetailPageSkeleton() {
  return (
    <SkeletonGroup label="Loading bare act" showBrandLoader className="min-h-screen bg-[#FFFDF8] py-10">
      <div className="mx-auto max-w-[1240px] px-4 md:px-7">
        <Skeleton className="h-4 w-56" />
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
        <Skeleton className="mt-5 h-10 w-3/4 rounded-xl" />
        <Skeleton className="mt-3 h-4 w-2/3" />
        <div className="mt-6 flex flex-wrap gap-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>

        <div className="mt-8 grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="rounded-[24px] border border-[#EEE6DC] bg-[#EEF0F4] p-4 md:p-6">
            <Skeleton className="mx-auto mb-5 h-5 w-72 rounded-full" />
            {[1, 2].map((i) => (
              <div key={i} className="mx-auto mb-5 max-w-[720px] rounded-[6px] bg-white p-8 shadow-[0_6px_22px_rgba(23,25,54,0.06)]">
                <Skeleton className="mx-auto h-5 w-1/2" />
                <Skeleton className="mt-6 h-3 w-full" />
                <Skeleton className="mt-3 h-3 w-11/12" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-3 h-3 w-4/5" />
                <Skeleton className="mt-8 h-3 w-full" />
                <Skeleton className="mt-3 h-3 w-10/12" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-3 h-3 w-3/4" />
              </div>
            ))}
          </div>
          <div className="h-fit rounded-[24px] border border-[#EEE6DC] bg-white p-5">
            <Skeleton className="h-5 w-32" />
            <div className="mt-5 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-9 w-full rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </SkeletonGroup>
  )
}

/** Articles listing cards. */
export function ArticlesListSkeleton() {
  return (
    <SkeletonGroup label="Loading articles" className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="flex h-full flex-col justify-between rounded-[24px] border border-[#EEDFCB] bg-white p-6">
          <div>
            <div className="mb-4 flex gap-1.5">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="h-5 w-5/6" />
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-11/12" />
            <Skeleton className="mt-2 h-3 w-3/4" />
          </div>
          <div className="mt-5 border-t border-[#F3EADF] pt-4">
            <div className="flex justify-between gap-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="mt-3 h-3.5 w-24" />
          </div>
        </div>
      ))}
    </SkeletonGroup>
  )
}

/** Article detail page. */
export function ArticleDetailSkeleton() {
  return (
    <SkeletonGroup label="Loading article" showBrandLoader className="min-h-screen bg-[#FFF9F2] py-8 lg:py-12">
      <Container>
        <div className="mx-auto mt-6 max-w-3xl">
          <Skeleton className="h-4 w-28" />
          <div className="mt-5 flex gap-1.5">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <Skeleton className="mt-5 h-10 w-5/6 rounded-xl" />
          <Skeleton className="mt-3 h-4 w-4/5" />
          <Skeleton className="mt-2 h-4 w-3/5" />
          <div className="mt-6 flex gap-5 border-y border-[#EEDFCB] py-4">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <div className="mt-8 rounded-[28px] border border-[#EEDFCB] bg-white p-6 sm:p-10 lg:p-12">
            {[100, 96, 92, 100, 88, 95, 70].map((w, i) => (
              <Skeleton key={i} className={`${line} mt-4 first:mt-0`} style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </Container>
    </SkeletonGroup>
  )
}

/** CMS static page (About, Contact, FAQ, legal pages). */
export function PageViewSkeleton() {
  return (
    <SkeletonGroup label="Loading page" showBrandLoader className="min-h-screen bg-[#FFF9F2] py-8 lg:py-12">
      <Container>
        <div className="max-w-3xl">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-7 h-6 w-32 rounded-full" />
          <Skeleton className="mt-4 h-10 w-4/5 rounded-xl" />
          <Skeleton className="mt-3 h-3.5 w-44" />
          <div className="mt-8 rounded-[28px] border border-[#EEDFCB] bg-white p-6 sm:p-10 lg:p-12">
            {[96, 100, 88, 94, 100, 76].map((w, i) => (
              <Skeleton key={i} className={`${line} mt-4 first:mt-0`} style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </Container>
    </SkeletonGroup>
  )
}
