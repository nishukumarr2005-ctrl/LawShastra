import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ImagePreviewModal } from '../ImagePreviewModal'

describe('ImagePreviewModal', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders nothing when closed', () => {
    const { container } = render(<ImagePreviewModal open={false} onClose={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the image with its open link and closes on Escape', () => {
    const onClose = vi.fn()
    render(
      <ImagePreviewModal
        open
        src="/public/assets/t1:logo-123.png"
        title="banner.png"
        caption="Image · 24 KB"
        onClose={onClose}
      />,
    )

    expect(screen.getByRole('dialog', { name: 'banner.png' })).toBeInTheDocument()
    const img = screen.getByAltText('banner.png')
    expect(img.getAttribute('src')).toContain('t1:logo-123.png')
    expect(screen.getByRole('link', { name: /Open/i }).getAttribute('href')).toContain('t1:logo-123.png')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shows an explanatory state when no URL is stored', () => {
    render(<ImagePreviewModal open title="note.pdf" onClose={vi.fn()} />)
    expect(screen.getByText('No viewable file URL')).toBeInTheDocument()
  })
})
