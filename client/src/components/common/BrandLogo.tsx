import { useEffect, useState } from 'react'
import { usePublicCms } from '@/hooks/usePublicCms'
import { resolveAssetUrl } from '@/services/apiClient'
import { splitSiteName } from '@/utils/siteBrand'
import { cn } from '@/utils/cn'

/**
 * Renders the public brand identity from Website Settings.
 * When an admin uploads a logo it replaces the whole lockup everywhere;
 * otherwise the built-in LexQuora mark + site name is shown.
 */
export function BrandLogo({
  showTagline = true,
  compact = false,
  className,
}: {
  showTagline?: boolean
  compact?: boolean
  className?: string
}) {
  const { cms } = usePublicCms()
  const siteName = cms?.settings?.siteName || 'LexQuora'
  const tagline = cms?.settings?.tagline || 'Structured legal knowledge for India'
  const logoUrl = cms?.settings?.logoUrl || ''
  const [imgFailed, setImgFailed] = useState(false)
  const brand = splitSiteName(siteName)

  useEffect(() => {
    setImgFailed(false)
  }, [logoUrl])

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={resolveAssetUrl(logoUrl)}
        alt={siteName}
        loading="eager"
        decoding="async"
        className={cn('h-10 w-auto max-w-[200px] object-contain', className)}
        onError={() => setImgFailed(true)}
      />
    )
  }

  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <img
        src="/lexquora-mark.svg"
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        className="h-10 w-10 shrink-0 rounded-2xl shadow-xs transition-transform group-hover:rotate-6"
      />
      <span className="flex flex-col">
        <span className={cn('font-extrabold tracking-tight text-[#25232B]', compact ? 'text-lg' : 'text-xl')}>
          {brand.lead}
          {brand.accent && <span className="text-[#FF8A45]">{brand.accent}</span>}
        </span>
        {showTagline && (
          <span className="-mt-1 text-[10px] font-bold uppercase tracking-wider text-[#77747F]">
            {tagline}
          </span>
        )}
      </span>
    </span>
  )
}
