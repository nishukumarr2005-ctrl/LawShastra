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
}

export type PublicCms = {
  settings?: Partial<PublicSiteSettings>
  footer?: FooterConfig
  homepageBlocks?: unknown[]
  banners?: unknown[]
  menus?: PublicMenu[]
  pages?: unknown[]
  articles?: unknown[]
  seoEntries?: unknown[]
}
