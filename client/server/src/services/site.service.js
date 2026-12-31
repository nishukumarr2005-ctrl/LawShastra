import { prisma } from '../config/database.js'
import { getTenantId } from '../config/tenantContext.js'

/**
 * Public website settings + footer content.
 *
 * Persisted as one SiteSetting row per tenant so changes made from the Admin
 * Dashboard survive requests and are the single source of truth for that
 * tenant's public website.
 */

export const DEFAULT_FOOTER_CONFIG = {
  brandDescription:
    'Structured legal knowledge for India — bare acts, commentaries and study resources curated for students, researchers and practitioners.',
  newsletterEnabled: true,
  newsletterBadge: 'Stay ahead in law',
  newsletterTitle: 'Get weekly legal updates and study notes.',
  newsletterSubtitle:
    'Join thousands of learners and legal professionals. No spam, unsubscribe anytime.',
  newsletterPlaceholder: 'Enter your email address...',
  newsletterButtonLabel: 'Subscribe',
  newsletterSuccessMessage:
    'You are subscribed! Watch your inbox for the next legal briefing.',
  copyrightText: '© {year} LexQuora. All rights reserved.',
  creditText: 'Built for learners, researchers and practitioners.',
  socialLinks: [
    { platform: 'x', url: 'https://twitter.com' },
    { platform: 'linkedin', url: 'https://linkedin.com' },
    { platform: 'youtube', url: 'https://youtube.com' },
  ],
}

export const DEFAULT_SITE_SETTINGS = {
  siteName: 'LexQuora',
  tagline: 'Structured legal knowledge for India',
  supportEmail: 'support@lexquora.in',
  contactPhone: '+91-00000-00000',
  maintenanceMode: false,
  defaultTheme: 'Light',
  logoUrl: '',
  faviconUrl: '',
  address: '',
  analyticsId: '',
  maintenanceMessage: '',
  defaultCtaLabel: 'Explore Categories',
  defaultCtaPath: '/bare-acts',
}

const SITE_FIELDS = [
  'siteName',
  'tagline',
  'supportEmail',
  'contactPhone',
  'maintenanceMode',
  'defaultTheme',
  'logoUrl',
  'faviconUrl',
  'address',
  'analyticsId',
  'maintenanceMessage',
  'defaultCtaLabel',
  'defaultCtaPath',
]

const cleanText = (value, fallback = '') =>
  typeof value === 'string' ? value : value === undefined || value === null ? fallback : String(value)

export function normalizeFooterConfig(raw) {
  let parsed = raw
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = null
    }
  }

  const source = parsed && typeof parsed === 'object' ? parsed : {}
  const merged = { ...DEFAULT_FOOTER_CONFIG, ...source }

  merged.socialLinks = Array.isArray(merged.socialLinks)
    ? merged.socialLinks
        .filter((link) => link && link.url)
        .map((link) => ({
          platform: String(link.platform || 'website').trim() || 'website',
          url: String(link.url).trim(),
        }))
    : []

  merged.newsletterEnabled = merged.newsletterEnabled !== false
  return merged
}

const serializeFooterConfig = (footer) => JSON.stringify(normalizeFooterConfig(footer))

function toPublicSettings(row) {
  return {
    siteName: row.siteName || DEFAULT_SITE_SETTINGS.siteName,
    tagline: cleanText(row.tagline, DEFAULT_SITE_SETTINGS.tagline),
    supportEmail: cleanText(row.supportEmail, DEFAULT_SITE_SETTINGS.supportEmail),
    contactPhone: cleanText(row.contactPhone, DEFAULT_SITE_SETTINGS.contactPhone),
    maintenanceMode: !!row.maintenanceMode,
    defaultTheme: row.defaultTheme || DEFAULT_SITE_SETTINGS.defaultTheme,
    logoUrl: cleanText(row.logoUrl, DEFAULT_SITE_SETTINGS.logoUrl),
    faviconUrl: cleanText(row.faviconUrl, DEFAULT_SITE_SETTINGS.faviconUrl),
    address: cleanText(row.address, DEFAULT_SITE_SETTINGS.address),
    analyticsId: cleanText(row.analyticsId, DEFAULT_SITE_SETTINGS.analyticsId),
    maintenanceMessage: cleanText(row.maintenanceMessage, DEFAULT_SITE_SETTINGS.maintenanceMessage),
    defaultCtaLabel: cleanText(row.defaultCtaLabel, DEFAULT_SITE_SETTINGS.defaultCtaLabel),
    defaultCtaPath: cleanText(row.defaultCtaPath, DEFAULT_SITE_SETTINGS.defaultCtaPath),
    footer: normalizeFooterConfig(row.footerConfig),
  }
}

async function ensureSettingsRow() {
  const tenantId = getTenantId()
  const existing = await prisma.siteSetting.findFirst({ where: { tenantId } })
  if (existing) return existing

  return prisma.siteSetting.create({
    data: {
      tenantId,
      ...DEFAULT_SITE_SETTINGS,
      footerConfig: serializeFooterConfig(DEFAULT_FOOTER_CONFIG),
    },
  })
}

export const getSiteSettings = async () => {
  const row = await ensureSettingsRow()
  return toPublicSettings(row)
}

export const updateSiteSettings = async (patch = {}) => {
  const current = await ensureSettingsRow()
  const data = {}

  for (const field of SITE_FIELDS) {
    if (patch[field] !== undefined) data[field] = patch[field]
  }

  if (patch.footer !== undefined) {
    const incoming = patch.footer && typeof patch.footer === 'object' ? patch.footer : {}
    const merged = {
      ...normalizeFooterConfig(current.footerConfig),
      ...incoming,
    }
    // An explicit social list always replaces the stored one (including []).
    if (Array.isArray(incoming.socialLinks)) {
      merged.socialLinks = incoming.socialLinks
    }
    data.footerConfig = serializeFooterConfig(merged)
  }

  if (Object.keys(data).length === 0) {
    return toPublicSettings(current)
  }

  const updated = await prisma.siteSetting.update({ where: { id: current.id }, data })
  return toPublicSettings(updated)
}
