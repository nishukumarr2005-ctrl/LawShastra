import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Globe, Mail, Phone, Scale, Sparkles } from 'lucide-react'
import { Container } from '@/components/ui/Container'
import { Button } from '@/components/ui/Button'
import { getPublicCms, type PublicCms } from '@/services/lawService'
import { DEFAULT_FOOTER_COLUMNS, DEFAULT_FOOTER_CONFIG } from '@/data/siteDefaults'
import { splitSiteName } from '@/utils/siteBrand'
import type { FooterConfig, FooterSocialLink, PublicMenu } from '@/types/site'

const CURRENT_YEAR = new Date().getFullYear()

type FooterLinkGroup = {
  title: string
  links: Array<{ label: string; path: string }>
}

const isExternal = (path: string) => /^(https?:)?\/\//i.test(path) || /^(mailto|tel):/i.test(path)

function FooterLink({ href, label }: { href: string; label: string }) {
  if (isExternal(href)) {
    const opensNewTab = /^https?:/i.test(href)
    return (
      <a
        href={href}
        target={opensNewTab ? '_blank' : undefined}
        rel={opensNewTab ? 'noreferrer' : undefined}
        className="hover:text-[#25232B] transition-colors"
      >
        {label}
      </a>
    )
  }
  return (
    <Link to={href || '/'} className="hover:text-[#25232B] transition-colors">
      {label}
    </Link>
  )
}

function SocialIcon({ platform }: { platform: string }) {
  const key = platform.toLowerCase()
  if (key === 'x' || key === 'twitter') {
    return (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    )
  }
  if (key === 'github') {
    return (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
    )
  }
  if (key === 'linkedin') {
    return (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 8.76a1.69 1.69 0 0 0 1.7-1.69c0-.93-.76-1.69-1.7-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.69 1.69 1.69m1.39 9.74v-8.37H5.07v8.37h2.78z" />
      </svg>
    )
  }
  if (key === 'youtube') {
    return (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    )
  }
  if (key === 'instagram') {
    return (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.3 1 .4 2.2.1 1.3.1 1.7.1 4.9s0 3.6-.1 4.9c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .3-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.3-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.3 2.2-.4C8.4 2.2 8.8 2.2 12 2.2m0 1.8c-3.1 0-3.5 0-4.7.1-1.1.1-1.4.2-1.7.3-.4.2-.7.4-1 .7-.3.3-.5.6-.7 1-.1.3-.2.6-.3 1.7-.1 1.2-.1 1.6-.1 4.7s0 3.5.1 4.7c.1 1.1.2 1.4.3 1.7.2.4.4.7.7 1 .3.3.6.5 1 .7.3.1.6.2 1.7.3 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1.1-.1 1.4-.2 1.7-.3.4-.2.7-.4 1-.7.3-.3.5-.6.7-1 .1-.3.2-.6.3-1.7.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.1-1.1-.2-1.4-.3-1.7-.2-.4-.4-.7-.7-1-.3-.3-.6-.5-1-.7-.3-.1-.6-.2-1.7-.3-1.2-.1-1.6-.1-4.7-.1m0 3.1a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4m5.2-3a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4" />
      </svg>
    )
  }
  return <Globe className="w-4 h-4" aria-hidden="true" />
}

function buildFooterGroups(menus: PublicMenu[], useFallback: boolean): FooterLinkGroup[] {
  const footerMenus = menus
    .filter((m) => m && m.visible !== false && String(m.location || '').toLowerCase() === 'footer')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  if (footerMenus.length === 0) return useFallback ? DEFAULT_FOOTER_COLUMNS : []

  const groups: FooterLinkGroup[] = []
  const index = new Map<string, FooterLinkGroup>()

  for (const menu of footerMenus) {
    const title = (menu.section || 'General').trim() || 'General'
    let group = index.get(title)
    if (!group) {
      group = { title, links: [] }
      index.set(title, group)
      groups.push(group)
    }
    group.links.push({ label: menu.label, path: menu.path || '/' })
  }

  return groups
}

function splitBrandName(name: string) {
  return splitSiteName(name)
}

export function Footer() {
  const [cms, setCms] = useState<PublicCms | null>(null)
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)

  useEffect(() => {
    let alive = true
    getPublicCms()
      .then((data) => {
        if (alive) setCms(data)
      })
      .catch(() => {
        // Keep sensible defaults when the CMS is unreachable.
      })
    return () => {
      alive = false
    }
  }, [])

  const footer: FooterConfig = cms?.footer ?? cms?.settings?.footer ?? DEFAULT_FOOTER_CONFIG
  const siteName = cms?.settings?.siteName || 'LexQuora'
  const tagline = cms?.settings?.tagline || 'Structured legal knowledge for India'
  const supportEmail = cms?.settings?.supportEmail || 'support@lexquora.in'
  const contactPhone = cms?.settings?.contactPhone || ''
  const brand = splitBrandName(siteName)
  // Use starter columns only until the CMS responds. Once it has, the admin
  // dashboard is the single source of truth (an empty list clears the columns).
  const groups = useMemo(() => buildFooterGroups(cms?.menus || [], cms === null), [cms])
  const socialLinks: FooterSocialLink[] = Array.isArray(footer.socialLinks) ? footer.socialLinks : []
  const copyright = (footer.copyrightText || DEFAULT_FOOTER_CONFIG.copyrightText).replace('{year}', String(CURRENT_YEAR))

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault()
    if (email.trim()) {
      setSubscribed(true)
      setEmail('')
    }
  }

  return (
    <footer className="no-print bg-white border-t border-[#EFEBE1] pt-16 pb-12 text-[#25232B]">
      <Container>
        {footer.newsletterEnabled && (
          <div className="bg-[#FFF9E5] border border-[#FFE885] rounded-3xl p-8 lg:p-10 mb-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#9A7300] text-xs font-bold uppercase tracking-wider mb-3 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-[#FF8A45]" />
                {footer.newsletterBadge}
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#25232B] tracking-tight">
                {footer.newsletterTitle}
              </h3>
              <p className="mt-2 text-sm text-[#77747F]">{footer.newsletterSubtitle}</p>
            </div>

            <div className="w-full lg:max-w-md">
              {subscribed ? (
                <div className="flex items-center gap-2.5 p-4 bg-white rounded-2xl border border-emerald-200 text-emerald-800 text-sm font-semibold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{footer.newsletterSuccessMessage}</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Mail className="w-4 h-4 text-[#A19DA8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={footer.newsletterPlaceholder}
                      aria-label="Email address"
                      className="w-full bg-white border border-[#EFEBE1] rounded-2xl pl-11 pr-4 py-3 text-sm text-[#25232B] placeholder:text-[#A19DA8] focus:outline-none focus:border-[#FF8A45] focus:ring-2 focus:ring-[#FF8A45]/20 font-medium"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="dark"
                    size="md"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    className="shrink-0"
                  >
                    {footer.newsletterButtonLabel}
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-10 mb-16">
          <div className="col-span-2">
            <Link to="/" className="flex items-center gap-2.5 mb-4 group">
              <div className="w-10 h-10 rounded-2xl bg-[#FFD84D] flex items-center justify-center text-[#25232B] shadow-xs">
                <Scale className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-extrabold tracking-tight text-[#25232B]">
                  {brand.lead}
                  {brand.accent && <span className="text-[#FF8A45]">{brand.accent}</span>}
                </span>
                <span className="text-[10px] font-bold text-[#77747F] uppercase tracking-wider -mt-1">
                  {tagline}
                </span>
              </div>
            </Link>
            <p className="text-sm text-[#77747F] leading-relaxed max-w-sm mb-4">
              {footer.brandDescription}
            </p>
            <div className="flex flex-col gap-2 mb-6 text-sm text-[#77747F]">
              {supportEmail && (
                <a
                  href={`mailto:${supportEmail}`}
                  className="inline-flex items-center gap-2 hover:text-[#25232B] transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#A19DA8]" />
                  {supportEmail}
                </a>
              )}
              {contactPhone && (
                <a
                  href={`tel:${contactPhone.replace(/[^+\d]/g, '')}`}
                  className="inline-flex items-center gap-2 hover:text-[#25232B] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#A19DA8]" />
                  {contactPhone}
                </a>
              )}
            </div>
            {socialLinks.length > 0 && (
              <div className="flex items-center gap-2 text-[#77747F]">
                {socialLinks.map((link) => (
                  <a
                    key={`${link.platform}-${link.url}`}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-9 h-9 rounded-xl border border-[#EFEBE1] bg-[#FFFDF8] hover:bg-[#F8F5EE] hover:text-[#25232B] flex items-center justify-center transition-colors"
                    aria-label={link.platform}
                  >
                    <SocialIcon platform={link.platform} />
                  </a>
                ))}
              </div>
            )}
          </div>

          {groups.map((group) => (
            <div key={group.title}>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#25232B] mb-4">
                {group.title}
              </h4>
              <ul className="space-y-2.5 text-sm text-[#77747F]">
                {group.links.map((link) => (
                  <li key={`${group.title}-${link.label}-${link.path}`}>
                    <FooterLink href={link.path} label={link.label} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-8 border-t border-[#EFEBE1] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#77747F]">
          <p>{copyright}</p>
          <p>{footer.creditText}</p>
        </div>
      </Container>
    </footer>
  )
}
