import { useEffect, useState } from 'react'

export type RecentAct = {
  slug: string
  title: string
  category?: string
  viewedAt: number
}

const STORAGE_KEY = 'lexquora_recent_acts_v1'
const SYNC_EVENT = 'lexquora:recent-acts'
const MAX_ITEMS = 6

function readRecentActs(): RecentAct[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is RecentAct => Boolean(item && item.slug && item.title))
      .slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

function writeRecentActs(items: RecentAct[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Storage may be unavailable (private mode / quota); the in-memory list still updates.
  }
  window.dispatchEvent(new CustomEvent(SYNC_EVENT))
}

export function recordRecentAct(act: { slug?: string; title?: string; category?: string }) {
  if (!act.slug || !act.title) return
  const entry: RecentAct = {
    slug: act.slug,
    title: act.title,
    category: act.category,
    viewedAt: Date.now(),
  }
  const next = [entry, ...readRecentActs().filter((item) => item.slug !== entry.slug)].slice(0, MAX_ITEMS)
  writeRecentActs(next)
}

export function clearRecentActs() {
  writeRecentActs([])
}

export function useRecentlyViewed() {
  const [items, setItems] = useState<RecentAct[]>([])

  useEffect(() => {
    const sync = () => setItems(readRecentActs())
    sync()
    window.addEventListener(SYNC_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(SYNC_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  return { items, clear: clearRecentActs }
}

export function formatViewedAt(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
