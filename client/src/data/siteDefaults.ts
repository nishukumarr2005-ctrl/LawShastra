import type { FooterConfig } from '@/types/site'

export const DEFAULT_FOOTER_CONFIG: FooterConfig = {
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

export const DEFAULT_FOOTER_COLUMNS: Array<{
  title: string
  links: Array<{ label: string; path: string }>
}> = [
  {
    title: 'Explore Topics',
    links: [
      { label: 'Civil Law', path: '/bare-acts?category=civil-law' },
      { label: 'Criminal Law', path: '/bare-acts?category=criminal-law' },
      { label: 'Commercial Law', path: '/bare-acts?category=commercial-law' },
      { label: 'Banking Law', path: '/bare-acts?category=banking-law' },
    ],
  },
  {
    title: 'Platform',
    links: [
      { label: 'All Resources', path: '/bare-acts' },
      { label: 'Legal Insights', path: '/articles' },
      { label: 'Browse Categories', path: '/bare-acts' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'About Us', path: '/about' },
      { label: 'Contact Support', path: '/contact' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Terms of Use', path: '/terms-of-use' },
    ],
  },
]
