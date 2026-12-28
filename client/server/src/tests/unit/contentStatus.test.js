import {
  CONTENT_STATUS,
  CATEGORY_STATUS,
  BANNER_STATUS,
  contentStatusToDb,
  contentStatusToDisplay,
  categoryStatusToDb,
  categoryStatusToDisplay,
  bannerStatusToDb,
  bannerStatusToDisplay,
  isPublishedStatus,
  isLiveCategoryStatus,
  isBannerVisible,
  isPublishedRecord,
  isVisibleOnWebsite,
} from '../../config/contentStatus.js'

describe('Canonical content status helpers', () => {
  it('normalizes display labels and casing to one database enum', () => {
    expect(contentStatusToDb('Published')).toBe(CONTENT_STATUS.PUBLISHED)
    expect(contentStatusToDb('published')).toBe(CONTENT_STATUS.PUBLISHED)
    expect(contentStatusToDb('Live')).toBe(CONTENT_STATUS.PUBLISHED)
    expect(contentStatusToDb('Review')).toBe(CONTENT_STATUS.REVIEW)
    expect(contentStatusToDb('in-review')).toBe(CONTENT_STATUS.REVIEW)
    expect(contentStatusToDb('Archived')).toBe(CONTENT_STATUS.ARCHIVED)
    expect(contentStatusToDb('nonsense')).toBe(CONTENT_STATUS.DRAFT)
  })

  it('renders the labels the admin UI expects', () => {
    expect(contentStatusToDisplay('PUBLISHED')).toBe('Published')
    expect(contentStatusToDisplay('REVIEW')).toBe('Review')
    expect(contentStatusToDisplay('ARCHIVED')).toBe('Archived')
    expect(contentStatusToDisplay(undefined)).toBe('Draft')
  })

  it('keeps category and banner statuses independent from content statuses', () => {
    expect(categoryStatusToDb('Live')).toBe(CATEGORY_STATUS.LIVE)
    expect(categoryStatusToDb('Draft')).toBe(CATEGORY_STATUS.DRAFT)
    expect(categoryStatusToDisplay('LIVE')).toBe('Live')
    expect(bannerStatusToDb('Active')).toBe(BANNER_STATUS.ACTIVE)
    expect(bannerStatusToDb('Paused')).toBe(BANNER_STATUS.INACTIVE)
    expect(bannerStatusToDisplay('ACTIVE')).toBe('Active')
  })

  it('treats only published, visible records as public', () => {
    expect(isPublishedStatus('published')).toBe(true)
    expect(isPublishedStatus('draft')).toBe(false)
    expect(isLiveCategoryStatus('LIVE')).toBe(true)
    expect(isVisibleOnWebsite(undefined)).toBe(true)
    expect(isVisibleOnWebsite('false')).toBe(false)
    expect(isPublishedRecord({ status: 'PUBLISHED' })).toBe(true)
    expect(isPublishedRecord({ status: 'PUBLISHED', showOnWebsite: false })).toBe(false)
    expect(isPublishedRecord({ status: 'DRAFT' })).toBe(false)
  })

  it('only shows banners that are active and inside their schedule', () => {
    const now = new Date('2026-06-01T12:00:00Z')
    expect(isBannerVisible({ status: 'Active' }, now)).toBe(true)
    expect(isBannerVisible({ status: 'Inactive' }, now)).toBe(false)
    expect(isBannerVisible({ status: 'Active', startAt: '2026-07-01T00:00:00Z' }, now)).toBe(false)
    expect(isBannerVisible({ status: 'Active', endAt: '2026-05-01T00:00:00Z' }, now)).toBe(false)
    expect(
      isBannerVisible({ status: 'Active', startAt: '2026-05-01T00:00:00Z', endAt: '2026-07-01T00:00:00Z' }, now),
    ).toBe(true)
  })
})
