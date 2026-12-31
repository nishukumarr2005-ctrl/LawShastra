import React, { forwardRef, useEffect, useRef, useState } from 'react'
import { resolveAssetUrl } from '@/services/apiClient'
import { cn } from '@/utils/cn'

export interface LazyImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null
  /** Optional fallback when src fails to load; defaults to the LexQuora mark. */
  fallbackSrc?: string
  /** Load immediately for above-the-fold / critical images. */
  eager?: boolean
  /** Show the subtle logo-ring loader while the image decodes. */
  showLoader?: boolean
  wrapperClassName?: string
  placeholderClassName?: string
}

const DEFAULT_FALLBACK = '/lexquora-mark.svg'

/**
 * Native lazy-loaded image with a branded logo loader + shimmer placeholder
 * until the image finishes decoding. Resolves tenant asset URLs automatically.
 */
export const LazyImage = forwardRef<HTMLImageElement, LazyImageProps>(function LazyImage(
  {
    src,
    alt = '',
    eager = false,
    showLoader = true,
    fallbackSrc = DEFAULT_FALLBACK,
    wrapperClassName,
    placeholderClassName,
    className,
    onLoad,
    onError,
    ...rest
  },
  forwardedRef,
) {
  const innerRef = useRef<HTMLImageElement | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [currentSrc, setCurrentSrc] = useState(() => (src ? resolveAssetUrl(src) : ''))

  useEffect(() => {
    setFailed(false)
    setLoaded(false)
    setCurrentSrc(src ? resolveAssetUrl(src) : '')
  }, [src])

  useEffect(() => {
    // Cached images may already be complete before onLoad fires.
    if (innerRef.current?.complete && innerRef.current.naturalWidth > 0) {
      setLoaded(true)
    }
  }, [currentSrc])

  const setRef = (node: HTMLImageElement | null) => {
    innerRef.current = node
    if (typeof forwardedRef === 'function') forwardedRef(node)
    else if (forwardedRef) forwardedRef.current = node
  }

  const visible = Boolean(currentSrc) && !failed
  const showPlaceholder = showLoader && !loaded

  return (
    <span className={cn('relative block', wrapperClassName)}>
      {showPlaceholder && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden rounded-[inherit] bg-[#F5F1E9] lex-skeleton',
            placeholderClassName,
          )}
        >
          {showLoader && (
            <span className="relative grid h-7 w-7 place-items-center">
              <span className="absolute inset-0 animate-spin rounded-full border-2 border-amber-300/40 border-t-amber-500" />
              <img src={fallbackSrc} alt="" className="relative h-4 w-4 rounded object-contain" />
            </span>
          )}
        </span>
      )}
      {visible && (
        <img
          {...rest}
          ref={setRef}
          src={currentSrc}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={(event) => {
            setLoaded(true)
            onLoad?.(event)
          }}
          onError={(event) => {
            if (currentSrc !== resolveAssetUrl(fallbackSrc)) {
              setCurrentSrc(resolveAssetUrl(fallbackSrc))
            } else {
              setFailed(true)
            }
            onError?.(event)
          }}
          className={cn(className, !loaded && 'opacity-0', 'transition-opacity duration-300')}
        />
      )}
      {failed && showLoader && (
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center rounded-[inherit] bg-[#F5F1E9]"
        >
          <img src={fallbackSrc} alt="" className="h-7 w-7 rounded-lg object-contain opacity-60" />
        </span>
      )}
    </span>
  )
})
