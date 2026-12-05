export type FooterSocialLink = {
  platform: string
  url: string
}

export type FooterConfig = {
  brandDescription: string
  newsletterEnabled: boolean
  newsletterBadge: string
  newsletterTitle: string
  newsletterSubtitle: string
  newsletterPlaceholder: string
  newsletterButtonLabel: string
  newsletterSuccessMessage: string
  copyrightText: string
  creditText: string
  socialLinks: FooterSocialLink[]
}

export type PublicMenu = {
  id: number
  label: string
  path: string
  location: string
  section?: string
  visible: boolean
  order: number
}

export type PublicSiteSettings = {
  siteName: string
  tagline: string
  supportEmail: string
  contactPhone: string
  maintenanceMode: boolean
  defaultTheme: string
  footer?: FooterConfig
  logoUrl?: string
  faviconUrl?: string
  address?: string
  analyticsId?: string
  maintenanceMessage?: string
  defaultCtaLabel?: string
  defaultCtaPath?: string
}

export type HomepageContent = Record<string, unknown>

export type HomepageBlock = {
  id: number
  title: string
  type: string
  enabled: boolean
  order: number
  content?: HomepageContent | null
  updatedAt?: string
}

export type PublicBanner = {
  id: number
  title: string
  location: string
  status: string
  link?: string | null
  image?: string | null
  content?: HomepageContent | null
  order?: number
  startAt?: string | null
  endAt?: string | null
  deviceTarget?: string | null
}

export type PublicPage = {
  id: number
  title: string
  slug: string
  status: string
  template: string
  content?: string | null
  updatedAt?: string
}

export type PublicArticle = {
  id: number
  title: string
  slug: string
  categoryId?: number | null
  excerpt?: string | null
  content?: string | null
  status: string
  author?: string | null
  tags: string[]
  views?: number
  updatedAt?: string
}

export type PublicSeoEntry = {
  id: number
  path: string
  title?: string | null
  description?: string | null
  noindex?: boolean
  image?: string | null
  canonicalUrl?: string | null
  nofollow?: boolean
}

export type PublicCms = {
  settings?: Partial<PublicSiteSettings>
  footer?: FooterConfig
  homepageBlocks?: HomepageBlock[]
  banners?: PublicBanner[]
  menus?: PublicMenu[]
  pages?: PublicPage[]
  articles?: PublicArticle[]
  seoEntries?: PublicSeoEntry[]
}
