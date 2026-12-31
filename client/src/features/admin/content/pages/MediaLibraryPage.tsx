import React, { useRef, useState } from 'react'
import {
  AlertCircle,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { adminActions, useAdminStore, type AdminMedia } from '@/features/admin/shared/adminStore'
import { PageShell } from '@/features/admin/shared/AdminPrimitives'
import { Button } from '@/components/ui/Button'
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal'
import { BrandLoader } from '@/components/common/BrandLoader'
import { resolveAssetUrl } from '@/services/apiClient'
import { uploadBrandAsset } from '@/services/lawService'
import { cn } from '@/utils/cn'

const formatBytes = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : `${Math.max(1, Math.round(bytes / 1024))} KB`

const typeIcon = (type: AdminMedia['type']) =>
  type === 'Document' ? FileText : type === 'Video' ? Film : ImageIcon

export const MediaLibraryPage: React.FC = () => {
  const media = useAdminStore((s) => s.media)
  const inputRef = useRef<HTMLInputElement>(null)
  const [type, setType] = useState<AdminMedia['type']>('Image')
  const [query, setQuery] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<AdminMedia | null>(null)

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setUploading(true)
    setError('')
    const failures: string[] = []
    for (const file of Array.from(files)) {
      const size = formatBytes(file.size)
      if (type === 'Image') {
        try {
          const stored = await uploadBrandAsset(file)
          await adminActions.addMedia({
            name: file.name,
            type: 'Image',
            size: formatBytes(stored.size || file.size),
            url: stored.url,
          })
        } catch (err) {
          failures.push(`${file.name}: ${err instanceof Error ? err.message : 'Upload failed'}`)
        }
      } else {
        await adminActions.addMedia({ name: file.name, type, size })
      }
    }
    setUploading(false)
    if (inputRef.current) inputRef.current.value = ''
    if (failures.length) setError(failures.join(' • '))
  }

  const visible = media.filter((m) => m.name.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <PageShell
      title="Media Library"
      subtitle="Upload, view and manage images used across your workspace."
      icon={<ImageIcon className="h-5 w-5 text-amber-500" />}
      actions={
        <>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as AdminMedia['type'])}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="Image">Image</option>
            <option value="Document">Document</option>
            <option value="Video">Video</option>
          </select>
          <Button isLoading={uploading} onClick={() => inputRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" />
            {uploading ? 'Uploading...' : 'Upload'}
          </Button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={type === 'Image' ? 'image/png,image/jpeg,image/webp,image/svg+xml' : undefined}
            className="hidden"
            onChange={(e) => { void onFiles(e.target.files) }}
          />
        </>
      }
    >
      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="break-words">{error}</span>
        </div>
      )}

      {type !== 'Image' && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          Only image files are stored with a live preview URL. {type} entries are catalogued as metadata only.
        </p>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assets by name..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-3 focus:ring-amber-500/15"
          />
        </div>
        <span className="text-xs font-bold text-slate-500">
          {visible.length} of {media.length} assets
        </span>
      </div>

      {uploading && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
          <BrandLoader size="sm" label="Uploading images" />
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-700">
            <ImageIcon className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-800">No assets found</p>
          <p className="mt-1 text-xs text-slate-500">
            {query ? 'Try a different search term.' : 'Upload an image to see it here and view it anytime.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((item) => {
            const Icon = typeIcon(item.type)
            const url = item.url ? resolveAssetUrl(item.url) : ''
            const isImage = item.type === 'Image' && Boolean(url)
            return (
              <article
                key={item.id}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-amber-300 hover:shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setPreview(item)}
                  aria-label={`View ${item.name}`}
                  className="relative block h-40 w-full overflow-hidden bg-[#F8F5EE]"
                >
                  {isImage ? (
                    <img
                      src={url}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-slate-400">
                      <Icon className="h-10 w-10" />
                    </span>
                  )}
                  <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2 py-1 text-[10px] font-bold text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100">
                    <Eye className="h-3 w-3" /> View
                  </span>
                </button>
                <div className="space-y-2 border-t border-slate-100 p-3.5">
                  <p className="truncate text-sm font-bold text-slate-900" title={item.name}>
                    {item.name}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                    <span className={cn(
                      'rounded-full px-2 py-0.5',
                      item.type === 'Image' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700',
                    )}>
                      {item.type}
                    </span>
                    <span>{item.size || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => setPreview(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => { void adminActions.removeMedia(item.id) }}
                      aria-label={`Delete ${item.name}`}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <ImagePreviewModal
        open={Boolean(preview)}
        src={preview?.url}
        title={preview?.name || 'Image preview'}
        caption={preview ? `${preview.type} · ${preview.size || '—'}` : undefined}
        onClose={() => setPreview(null)}
      />
    </PageShell>
  )
}
