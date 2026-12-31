import React from 'react'
import { cn } from '@/utils/cn'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string
}

/** Shimmering placeholder matching the LexQuora paper palette. */
export const Skeleton: React.FC<SkeletonProps> = ({ className, ...props }) => {
  return (
    <div
      className={cn('lex-skeleton animate-pulse rounded-xl bg-[#EFE9DF]', className)}
      {...props}
    />
  )
}

/** Small logo-in-ring spinner used by skeleton surfaces while content loads. */
export function BrandMiniLoader({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative grid h-10 w-10 place-items-center', className)}
    >
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-amber-300/40 border-t-amber-500" />
      <img
        src="/lexquora-mark.svg"
        alt=""
        loading="eager"
        decoding="async"
        className="relative h-6 w-6 rounded-lg object-contain"
      />
    </span>
  )
}

/** Accessible wrapper for a group of skeletons on a loading surface. */
export function SkeletonGroup({
  label,
  className,
  showBrandLoader = false,
  children,
}: {
  label: string
  className?: string
  showBrandLoader?: boolean
  children: React.ReactNode
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={className}>
      {showBrandLoader && (
        <div className="flex items-center justify-center gap-2.5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#9A7300]">
          <BrandMiniLoader />
          <span>{label}</span>
        </div>
      )}
      {children}
    </div>
  )
}
