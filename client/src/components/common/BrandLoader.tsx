import { useEffect, useState } from 'react'
import { usePublicCms } from '@/hooks/usePublicCms'
import { useAdminStore } from '@/features/admin/shared/adminStore'
import { resolveAssetUrl } from '@/services/apiClient'
import { cn } from '@/utils/cn'

export interface BrandLoaderProps {
  /** Optional explicit logo URL; otherwise uses the admin-uploaded brand logo. */
  logoUrl?: string
  label?: string
  size?: 'sm' | 'md' | 'lg'
  fullScreen?: boolean
  className?: string
}

const SIZES = {
  sm: { box: 'h-10 w-10', logo: 'h-6 w-6', label: 'text-[10px]' },
  md: { box: 'h-14 w-14', logo: 'h-8 w-8', label: 'text-xs' },
  lg: { box: 'h-20 w-20', logo: 'h-12 w-12', label: 'text-sm' },
}

/**
 * Branded loading indicator: the current admin-managed website logo encircled
 * by an amber progress ring. Falls back to the built-in LexQuora mark.
 */
export function BrandLoader({
  logoUrl: explicitLogo,
  label,
  size = 'md',
  fullScreen = false,
  className,
}: BrandLoaderProps) {
  const { cms } = usePublicCms()
  const adminLogo = useAdminStore((s) => s.settings.logoUrl)
  const configured = explicitLogo || cms?.settings?.logoUrl || adminLogo || ''
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [configured])

  const src = configured && !failed ? resolveAssetUrl(configured) : '/lexquora-mark.svg'
  const dims = SIZES[size]

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
      className={cn('flex flex-col items-center justify-center gap-3 text-center', className)}
    >
      <div className={cn('relative grid place-items-center', dims.box)}>
        <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/20" aria-hidden="true" />
        <span
          className="absolute inset-0 animate-spin rounded-full border-[2.5px] border-amber-400/25 border-t-amber-500 border-r-amber-400"
          aria-hidden="true"
        />
        <img
          src={src}
          alt=""
          aria-hidden="true"
          onError={() => setFailed(true)}
          className={cn(
            'relative rounded-xl object-contain drop-shadow-sm animate-pulse',
            dims.logo,
            configured && !failed ? 'bg-white/90 p-1' : '',
          )}
        />
      </div>
      {label && (
        <span className={cn('font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400', dims.label)}>
          {label}
        </span>
      )}
      <span className="sr-only">Loading...</span>
    </div>
  )

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-[#FFFDF8]/95 backdrop-blur-sm dark:bg-slate-950/95">
        {content}
      </div>
    )
  }

  return content
}
