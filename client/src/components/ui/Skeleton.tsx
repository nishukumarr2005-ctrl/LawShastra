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

/** Accessible wrapper for a group of skeletons on a loading surface. */
export function SkeletonGroup({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={className}>
      {children}
    </div>
  )
}
