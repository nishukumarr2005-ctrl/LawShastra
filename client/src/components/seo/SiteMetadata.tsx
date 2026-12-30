import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { usePublicCms } from '@/hooks/usePublicCms'
import { resolveAssetUrl } from '@/services/apiClient'

function upsertMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function upsertLink(rel: string, href: string, type?: string) {
  let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
  if (type) element.setAttribute('type', type)
}

export function SiteMetadata() {
  const { cms } = usePublicCms()
  const location = useLocation()

  useEffect(() => {
    const settings = cms?.settings
    const entries = cms?.seoEntries || []
    const path = location.pathname === '/' ? '/' : location.pathname.replace(/\/$/, '')
    const entry = entries.find((item) => item.path === path) || entries.find((item) => item.path === location.pathname)
    const siteName = settings?.siteName || 'LexQuora'
    const fallbackDescription =
      settings?.tagline || 'Structured legal knowledge, bare acts and study resources for India.'
    const title = entry?.title || (location.pathname === '/' ? `${siteName} — Structured Legal Knowledge` : `${siteName} | ${path}`)
    const description = entry?.description || fallbackDescription
    const canonical = entry?.canonicalUrl || `${window.location.origin}${location.pathname}`

    document.title = title
    upsertMeta('name', 'description', description)
    upsertMeta('property', 'og:title', title)
    upsertMeta('property', 'og:description', description)
    upsertMeta('property', 'og:type', 'website')
    upsertMeta('property', 'og:url', canonical)
    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', title)
    upsertMeta('name', 'twitter:description', description)
    upsertLink('canonical', canonical)

    if (entry?.image) {
      upsertMeta('property', 'og:image', entry.image)
      upsertMeta('name', 'twitter:image', entry.image)
    }
    if (entry?.noindex) {
      upsertMeta('name', 'robots', entry.nofollow ? 'noindex, nofollow' : 'noindex, follow')
    } else if (entry?.nofollow) {
      upsertMeta('name', 'robots', 'index, nofollow')
    } else {
      upsertMeta('name', 'robots', 'index, follow')
    }

    const favicon = resolveAssetUrl(settings?.faviconUrl || settings?.logoUrl || '')
    upsertLink('icon', favicon || '/favicon.svg')
    if (!entry?.image && settings?.logoUrl) {
      upsertMeta('property', 'og:image', resolveAssetUrl(settings.logoUrl))
    }
  }, [cms, location.pathname])

  useEffect(() => {
    const analyticsId = cms?.settings?.analyticsId?.trim()
    if (!analyticsId) return
    const existing = document.querySelector<HTMLScriptElement>(`script[data-lexquora-analytics="${analyticsId}"]`)
    if (existing) return

    const script = document.createElement('script')
    script.async = true
    script.dataset.lexquoraAnalytics = analyticsId
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analyticsId)}`
    document.head.appendChild(script)

    const inline = document.createElement('script')
    inline.dataset.lexquoraAnalytics = `${analyticsId}-config`
    inline.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${analyticsId.replace(/'/g, '')}');`
    document.head.appendChild(inline)
  }, [cms?.settings?.analyticsId])

  return null
}
