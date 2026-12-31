import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'

describe('MediaLibraryPage image viewing', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    localStorage.setItem(
      'lawshastra_admin_store_v2',
      JSON.stringify({
        media: [
          {
            id: 7,
            name: 'logo-upload.png',
            type: 'Image',
            size: '42 KB',
            url: '/public/assets/t1:logo-123.png',
            updatedAt: new Date().toISOString(),
          },
        ],
      }),
    )
  })

  it('opens the image preview from the View button', async () => {
    const { MediaLibraryPage } = await import('../pages/MediaLibraryPage')
    render(<MediaLibraryPage />)

    expect(await screen.findByText('logo-upload.png')).toBeInTheDocument()
    const viewButtons = screen.getAllByRole('button', { name: /View/i })
    expect(viewButtons.length).toBeGreaterThan(0)

    fireEvent.click(viewButtons[viewButtons.length - 1])

    const dialog = screen.getByRole('dialog', { name: 'logo-upload.png' })
    expect(dialog).toBeInTheDocument()
    expect(within(dialog).getByAltText('logo-upload.png').getAttribute('src')).toContain('t1:logo-123.png')
  })
})
