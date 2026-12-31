import { describe, expect, it } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { BrandLoader } from '../BrandLoader'
import { LazyImage } from '../LazyImage'

describe('Branded loaders and lazy images', () => {
  it('renders the configured logo inside the loader', () => {
    const { container } = render(<BrandLoader logoUrl="/public/assets/t1:logo.png" label="Loading workspace" />)
    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toContain('logo.png')
    expect(container.querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('Loading workspace')
    expect(container.querySelector('.animate-spin')).not.toBeNull()
  })

  it('falls back to the built-in mark when the logo fails', () => {
    const { container } = render(<BrandLoader logoUrl="/public/assets/missing.png" />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/lexquora-mark.svg')
  })

  it('lazy-loads content images with async decoding and a logo placeholder', () => {
    const { container } = render(<LazyImage src="/public/assets/page-1.webp" alt="Page 1" />)
    const img = container.querySelector('img[alt="Page 1"]')
    expect(img?.getAttribute('loading')).toBe('lazy')
    expect(img?.getAttribute('decoding')).toBe('async')
    expect(container.querySelector('.lex-skeleton')).not.toBeNull()
    expect(container.querySelector('img[src="/lexquora-mark.svg"]')).not.toBeNull()
  })

  it('loads eager images immediately and resolves tenant asset URLs', () => {
    const { container } = render(<LazyImage src="t1:logo-123.png" alt="Logo" eager />)
    const img = container.querySelector('img[alt="Logo"]')
    expect(img?.getAttribute('loading')).toBe('eager')
    expect(img?.getAttribute('src')).toContain('t1:logo-123.png')
  })
})
