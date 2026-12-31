import { useEffect, useState } from 'react'
import { ExternalLink, Eye, EyeOff, X } from 'lucide-react'
import { resolveAssetUrl } from '@/services/apiClient'
import { BrandLoader } from '@/components/common/BrandLoader'
import { cn } from '@/utils/cn'

export interface ImagePreviewModalProps {
  open: boolean
  src?: string | null
  title?: string
  caption?: string
  onClose: () => void
}

/** Admin lightbox for viewing uploaded images at full resolution. */
export function ImagePreviewModal({
  open,
  src,
  title = 'Image preview',
  caption,
  onClose,
}: ImagePreviewModalProps) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const resolved = src ? resolveAssetUrl(src) : ''
  const safeExternal = /^https?:\/\//i.test(resolved)

  useEffect(() => {
    setLoaded(false)
    setFailed(false)
  }, [resolved, open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] flex flex-col bg-slate-950/85 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10">
            <Eye className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold">{title}</h2>
            {caption && <p className="truncate text-[11px] text-slate-300">{caption}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {safeExternal && !failed && (
            <a
              href={resolved}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
        {!resolved ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-8 py-10 text-center text-slate-200">
            <EyeOff className="h-8 w-8 text-amber-300" />
            <p className="text-sm font-semibold">No viewable file URL</p>
            <p className="max-w-sm text-xs text-slate-400">
              This record has no stored image. Upload an image file to preview it here.
            </p>
          </div>
        ) : failed ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-8 py-10 text-center text-rose-100">
            <EyeOff className="h-8 w-8" />
            <p className="text-sm font-semibold">Could not load image</p>
            <p className="max-w-sm break-all text-xs text-rose-200/80">{resolved}</p>
          </div>
        ) : (
          <div className={cn('relative grid max-h-full max-w-full place-items-center', !loaded && 'min-h-[220px] min-w-[220px]')}>
            {!loaded && (
              <div className="absolute inset-0 grid place-items-center rounded-2xl bg-white/5">
                <BrandLoader size="md" />
              </div>
            )}
            <img
              src={resolved}
              alt={title}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={cn(
                'max-h-[78vh] max-w-[92vw] rounded-xl object-contain shadow-2xl transition-opacity duration-200',
                loaded ? 'opacity-100' : 'opacity-0',
              )}
            />
          </div>
        )}
      </div>
      {safeExternal && resolved && (
        <p className="shrink-0 truncate border-t border-white/10 px-4 py-2 text-center text-[11px] text-slate-400 sm:px-6">
          {resolved}
        </p>
      )}
    </div>
  )
}
