import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  ArticleDetailSkeleton,
  ArticlesListSkeleton,
  CategoriesStatsSkeleton,
  CategoryCardsSkeleton,
  CategoryFiltersSkeleton,
  HomePageSkeleton,
  LawDetailPageSkeleton,
  PageViewSkeleton,
  PopularActsSkeleton,
} from '../PageSkeletons'

const renderSkeleton = (ui: React.ReactElement, label: string) => {
  const { container } = render(<MemoryRouter>{ui}</MemoryRouter>)
  const group = container.querySelector('[role="status"]')
  expect(group).not.toBeNull()
  expect(group?.getAttribute('aria-label')).toBe(label)
  expect(group?.getAttribute('aria-busy')).toBe('true')
  expect(container.querySelectorAll('.lex-skeleton').length).toBeGreaterThan(0)
  return container
}

describe('Public website skeleton loaders', () => {
  it('renders homepage skeleton', () => {
    renderSkeleton(<HomePageSkeleton />, 'Loading homepage')
  })

  it('renders bare acts library skeletons', () => {
    renderSkeleton(<CategoriesStatsSkeleton />, 'Loading library counts')
    renderSkeleton(<CategoryFiltersSkeleton />, 'Loading categories')
    renderSkeleton(<PopularActsSkeleton />, 'Loading popular acts')
    renderSkeleton(<CategoryCardsSkeleton />, 'Loading bare act categories')
  })

  it('renders act detail skeleton', () => {
    renderSkeleton(<LawDetailPageSkeleton />, 'Loading bare act')
  })

  it('renders articles list skeleton', () => {
    renderSkeleton(<ArticlesListSkeleton />, 'Loading articles')
  })

  it('renders article detail skeleton', () => {
    renderSkeleton(<ArticleDetailSkeleton />, 'Loading article')
  })

  it('renders CMS page skeleton', () => {
    renderSkeleton(<PageViewSkeleton />, 'Loading page')
  })
})
