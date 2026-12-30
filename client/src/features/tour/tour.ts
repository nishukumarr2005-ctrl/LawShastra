import type { DriveStep } from 'driver.js'

export const TOUR_EVENT = 'lexquora:tour:start'
export const TOUR_STORAGE_KEY = 'lexquora_tour_v1'
export const ADMIN_TOUR_STORAGE_KEY = 'lexquora_admin_tour_v1'

export type TourScope = 'public' | 'admin'
export type TourPage = 'catalog' | 'act' | 'general' | 'admin-dashboard' | 'admin-other'

const STORAGE_KEY_BY_SCOPE: Record<TourScope, string> = {
  public: TOUR_STORAGE_KEY,
  admin: ADMIN_TOUR_STORAGE_KEY,
}

export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

export function tourScopeFor(pathname: string): TourScope {
  return isAdminPath(pathname) ? 'admin' : 'public'
}

/** Has the visitor already completed or dismissed the tour for this scope? */
export function hasSeenTour(scope: TourScope = 'public'): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY_BY_SCOPE[scope]) === 'done'
  } catch {
    return false
  }
}

export function markTourSeen(scope: TourScope = 'public') {
  try {
    window.localStorage.setItem(STORAGE_KEY_BY_SCOPE[scope], 'done')
  } catch {
    // localStorage can be unavailable in private mode — the tour still works.
  }
}

export function resetTour(scope: TourScope = 'public') {
  try {
    window.localStorage.removeItem(STORAGE_KEY_BY_SCOPE[scope])
  } catch {
    // ignore
  }
}

/** Ask the mounted <SiteTour /> to start the tour for the current page. */
export function startSiteTour() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(TOUR_EVENT))
}

export function tourPageFor(pathname: string): TourPage {
  if (isAdminPath(pathname)) {
    return /^\/admin\/?$/.test(pathname) ? 'admin-dashboard' : 'admin-other'
  }
  if (/^\/bare-acts\/[^/]+/.test(pathname)) return 'act'
  if (/^\/bare-acts\/?$/.test(pathname)) return 'catalog'
  return 'general'
}

const catalogSteps: DriveStep[] = [
  {
    element: '[data-tour="catalog-search"]',
    popover: {
      title: 'Search the whole library',
      description:
        'Search categories, subcategories and bare acts at once. Press / anywhere on this page to jump back here.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="catalog-filters"]',
    popover: {
      title: 'Filter by practice area',
      description:
        'Choose a category to narrow the shelf. The result count updates as you filter or type.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="catalog-card"]',
    popover: {
      title: 'Open a category',
      description:
        'Expand a card to see its published subcategories and acts, or start reading the first act straight away.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '[data-tour="catalog-popular"]',
    popover: {
      title: 'Popular acts',
      description:
        'Short on time? Jump straight into a popular act. Recently viewed acts appear here too.',
      side: 'right',
      align: 'start',
    },
  },
]

const actSteps: DriveStep[] = [
  {
    element: '[data-tour="act-actions"]',
    popover: {
      title: 'Reading tools',
      description:
        'Open the official PDF or source, copy a shareable link, or print the act with a LexQuora watermark.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="act-toolbar"]',
    popover: {
      title: 'Find a section fast',
      description:
        'Search chapter titles and section text, then expand or collapse every chapter in one click.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="act-chapters"]',
    popover: {
      title: 'Read section by section',
      description:
        'Each chapter opens in place. Use the copy icon on a chapter to share a deep link straight to it.',
      side: 'top',
      align: 'start',
    },
  },
  {
    element: '[data-tour="act-sidebar"]',
    popover: {
      title: 'Stay oriented',
      description:
        'Follow your progress, jump between chapters, and move to the previous or next act without going back.',
      side: 'left',
      align: 'start',
    },
  },
]

const generalSteps: DriveStep[] = [
  {
    element: '[data-tour="nav-search"]',
    popover: {
      title: 'Start with a search',
      description: 'Search the bare acts library from anywhere in the site.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="nav-help"]',
    popover: {
      title: 'Help is always here',
      description:
        'Replay this tour, check keyboard shortcuts, or find support from the Help menu.',
      side: 'bottom',
      align: 'end',
    },
  },
]

const generalMobileSteps: DriveStep[] = [
  {
    element: '[data-tour="nav-help-mobile"]',
    popover: {
      title: 'Help is always here',
      description:
        'Tap Help to replay this tour, check keyboard shortcuts, or find support.',
      side: 'bottom',
      align: 'end',
    },
  },
]

const adminDashboardSteps: DriveStep[] = [
  {
    element: '[data-tour="admin-sidebar"]',
    popover: {
      title: 'Your control centre',
      description:
        'Everything lives in the sidebar: content, the public website, users and system tools. Groups stay one click away.',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-nav-content"]',
    popover: {
      title: 'Manage content',
      description:
        'Organise categories, write articles, and edit bare acts from the Content Management group.',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-search"]',
    popover: {
      title: 'Find anything fast',
      description:
        'Search across legal content, settings and statutes. Each module also has its own search box.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-actions"]',
    popover: {
      title: 'Sync and check the live site',
      description:
        'Refresh data from the backend, open the public website, or check notifications without leaving the dashboard.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="admin-metrics"]',
    popover: {
      title: 'Live totals and views',
      description:
        'Track categories, bare acts, published statutes and all-time reads for acts and articles in one glance.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '[data-tour="admin-quick-actions"]',
    popover: {
      title: 'Start a task',
      description:
        'Jump straight into the most common jobs, from adding an article to publishing a bare act.',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-snapshot"]',
    popover: {
      title: 'Know what is live',
      description:
        'The publishing snapshot and Most Viewed list show what is live and what readers are opening most.',
      side: 'left',
      align: 'start',
    },
  },
]

const adminMobileSteps: DriveStep[] = [
  {
    element: '[data-tour="admin-menu"]',
    popover: {
      title: 'Your control centre',
      description:
        'Open the menu to reach content, website, user and system tools from any screen.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-search"]',
    popover: {
      title: 'Find anything fast',
      description: 'Search legal content, settings and statutes from the header.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-actions"]',
    popover: {
      title: 'Sync and check the live site',
      description:
        'Refresh backend data, open the public website, or review notifications.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="admin-metrics"]',
    popover: {
      title: 'Live totals and views',
      description:
        'See categories, bare acts, published statutes and all-time reads at a glance.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '[data-tour="admin-quick-actions"]',
    popover: {
      title: 'Start a task',
      description: 'Jump into the most common management jobs.',
      side: 'top',
      align: 'start',
    },
  },
]

const adminOtherSteps: DriveStep[] = [
  {
    element: '[data-tour="admin-sidebar"]',
    popover: {
      title: 'Move between modules',
      description:
        'Use the sidebar to switch between content, website, users and system settings at any time.',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-search"]',
    popover: {
      title: 'Find anything fast',
      description: 'Search legal content, settings and statutes from the header.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="admin-actions"]',
    popover: {
      title: 'Sync and check the live site',
      description:
        'Refresh backend data, open the public website, or replay this tour from the header.',
      side: 'bottom',
      align: 'end',
    },
  },
]

export function buildTourSteps(page: TourPage, narrow = false): DriveStep[] {
  if (page === 'catalog') return catalogSteps
  if (page === 'act') return actSteps
  if (page === 'admin-dashboard') return narrow ? adminMobileSteps : adminDashboardSteps
  if (page === 'admin-other') return narrow ? adminOtherSteps.slice(1) : adminOtherSteps
  return narrow ? generalMobileSteps : generalSteps
}
