import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  BookOpen,
  CircleHelp,
  Compass,
  Keyboard,
  Mail,
  PlayCircle,
  Search,
  X,
} from 'lucide-react'
import { usePublicCms } from '@/hooks/usePublicCms'
import { startSiteTour } from '@/features/tour/tour'
import { cn } from '@/utils/cn'

type HelpMenuProps = {
  variant?: 'desktop' | 'mobile' | 'icon'
  onNavigate?: () => void
}

const SHORTCUTS: Array<{ keys: string; label: string }> = [
  { keys: '/', label: 'Focus the library search' },
  { keys: '?', label: 'Open this help panel' },
  { keys: 'Esc', label: 'Close menus, dialogs and the tour' },
  { keys: '← →', label: 'Move between tour steps' },
]

const SEARCH_TIPS = [
  'Type a category, subcategory, act name or section phrase.',
  'Use the category chips to narrow the shelf before you search.',
  'Press / to return to the search box from anywhere on the page.',
  'Open an act, then use chapter search to jump to a specific section.',
]

function HelpDialog({ onClose }: { onClose: () => void }) {
  const { cms } = usePublicCms()
  const supportEmail = cms?.settings?.supportEmail || 'support@lexquora.in'

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#171936]/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lexquora-help-title"
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[26px] border border-[#EEE6DC] bg-[#FFFDF8] p-6 shadow-[0_30px_80px_rgba(23,25,54,0.28)] sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3CA] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9A7300]">
              <CircleHelp className="h-3 w-3" /> Help centre
            </span>
            <h2 id="lexquora-help-title" className="mt-3 text-2xl font-black tracking-[-0.04em] text-[#171936]">
              How can we help?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full border border-[#E6DCCB] bg-white text-[#6E6878] transition-colors hover:border-[#C9B7FA] hover:text-[#5F42D9]"
            aria-label="Close help"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose()
            window.setTimeout(() => startSiteTour(), 120)
          }}
          className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-[#171936] px-4 py-3.5 text-left text-white transition-transform hover:-translate-y-0.5"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10">
            <PlayCircle className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-extrabold">Take the guided tour</span>
            <span className="block text-xs text-white/70">A 30-second walk through the library</span>
          </span>
        </button>

        <section className="mt-6">
          <h3 className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8A8296]">
            <Keyboard className="h-3.5 w-3.5" /> Keyboard shortcuts
          </h3>
          <ul className="mt-3 divide-y divide-[#F1EBE1] rounded-2xl border border-[#EEE6DC] bg-white">
            {SHORTCUTS.map((item) => (
              <li key={item.keys} className="flex items-center justify-between gap-4 px-4 py-2.5">
                <span className="text-sm text-[#5D5867]">{item.label}</span>
                <kbd className="shrink-0 rounded-md border border-[#E2DDD3] bg-[#F8F5EE] px-2 py-1 text-[11px] font-bold text-[#6E6878]">
                  {item.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <h3 className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8A8296]">
            <Search className="h-3.5 w-3.5" /> Search tips
          </h3>
          <ul className="mt-3 space-y-2">
            {SEARCH_TIPS.map((tip) => (
              <li key={tip} className="flex items-start gap-2 text-sm leading-6 text-[#5D5867]">
                <Compass className="mt-1 h-3.5 w-3.5 shrink-0 text-[#7952D9]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-6 grid gap-2 rounded-2xl border border-[#E9DFF8] bg-[#FCFBFF] p-4 sm:grid-cols-2">
          <a
            href={`mailto:${supportEmail}`}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#5F42D9] hover:text-[#4325A8]"
          >
            <Mail className="h-4 w-4" /> Contact support
          </a>
          <a
            href="/about"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#5F42D9] hover:text-[#4325A8]"
          >
            <BookOpen className="h-4 w-4" /> About LexQuora
          </a>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function HelpMenu({ variant = 'desktop', onNavigate }: HelpMenuProps) {
  const [open, setOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  // "?" opens the help panel from anywhere. Only the desktop instance listens,
  // so the always-mounted desktop and mobile triggers cannot open two dialogs.
  useEffect(() => {
    if (variant !== 'desktop') return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable)
      if (event.key === '?' && !typing && !document.querySelector('.driver-popover')) {
        event.preventDefault()
        setDialogOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [variant])

  const openTour = () => {
    setOpen(false)
    setDialogOpen(false)
    onNavigate?.()
    window.setTimeout(() => startSiteTour(), 120)
  }

  const openHelp = () => {
    setOpen(false)
    setDialogOpen(true)
    onNavigate?.()
  }

  const trigger = (
    <button
      type="button"
      data-tour={variant === 'desktop' ? 'nav-help' : variant === 'icon' ? 'nav-help-mobile' : undefined}
      onClick={() => {
        if (variant === 'desktop') setOpen((value) => !value)
        else openHelp()
      }}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl text-sm font-semibold transition-colors',
        variant === 'mobile' &&
          'w-full justify-start px-4 py-2.5 text-[#5C5963] hover:bg-[#F8F5EE] hover:text-[#25232B]',
        variant === 'desktop' &&
          'border border-[#EFEBE1] bg-white px-3 py-2 text-[#5C5963] shadow-2xs hover:border-[#D5D0C5] hover:text-[#25232B]',
        variant === 'icon' &&
          'p-2 text-[#25232B] bg-white border border-[#EFEBE1] rounded-xl hover:bg-[#F8F5EE]'
      )}
      aria-haspopup={variant === 'desktop' ? 'menu' : 'dialog'}
      aria-expanded={variant === 'desktop' ? open : undefined}
      aria-label={variant === 'icon' ? 'Help and guided tour' : undefined}
    >
      <CircleHelp className="h-4 w-4" />
      {variant !== 'icon' && 'Help'}
    </button>
  )

  return (
    <div ref={rootRef} className={cn('relative', variant === 'mobile' && 'w-full')}>
      {trigger}

      {variant === 'desktop' && open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-2xl border border-[#EFEBE1] bg-white p-1.5 shadow-[0_18px_45px_rgba(23,25,54,0.14)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={openTour}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#3A3644] transition-colors hover:bg-[#F8F4FF] hover:text-[#5F42D9]"
          >
            <PlayCircle className="h-4 w-4 text-[#7952D9]" /> Take the tour
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={openHelp}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#3A3644] transition-colors hover:bg-[#F8F4FF] hover:text-[#5F42D9]"
          >
            <Keyboard className="h-4 w-4 text-[#7952D9]" /> Shortcuts &amp; tips
          </button>
          <a
            href="mailto:support@lexquora.in"
            role="menuitem"
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#3A3644] transition-colors hover:bg-[#F8F4FF] hover:text-[#5F42D9]"
          >
            <Mail className="h-4 w-4 text-[#7952D9]" /> Contact support
          </a>
        </div>
      )}

      {dialogOpen && <HelpDialog onClose={() => setDialogOpen(false)} />}
    </div>
  )
}
