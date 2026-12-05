import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { LegalResourcesPage } from '../pages/LegalResourcesPage'
import type { AdminLegalResource } from '@/features/admin/shared/adminStore'

const mockSaveLegalResource = vi.fn().mockResolvedValue(undefined)
const mockRemoveLegalResource = vi.fn().mockResolvedValue(undefined)
const mockExtractPdf = vi.fn()

const existingResource: AdminLegalResource = {
  id: 42,
  title: 'Indian Contract Act, 1872',
  shortTitle: 'ICA',
  slug: 'indian-contract-act-1872',
  category: 'Civil Law',
  jurisdiction: 'India',
  status: 'Published',
  summary: 'Existing summary',
  pdfExtractedText: 'Existing extracted text.',
  subcategories: ['Contract Law'],
  chapters: [
    { id: 101, title: 'Chapter I Preliminary', content: '<p>Existing chapter 1 content</p>' },
    { id: 102, title: 'Chapter II Communication', content: '<p>Existing chapter 2 content</p>' },
  ],
  views: 120,
}

vi.mock('@/features/admin/shared/adminStore', () => ({
  useAdminStore: (selector: (s: { legalResources: AdminLegalResource[] }) => unknown) =>
    selector({ legalResources: [existingResource] }),
  adminActions: {
    saveLegalResource: (...args: unknown[]) => mockSaveLegalResource(...args),
    removeLegalResource: (...args: unknown[]) => mockRemoveLegalResource(...args),
  },
}))

vi.mock('@/utils/pdfExtraction', () => ({
  extractPdf: (...args: unknown[]) => mockExtractPdf(...args),
}))

vi.mock('@/components/ui/RichTextEditor', () => ({
  RichTextEditor: ({
    value,
    onChange,
    placeholder,
  }: {
    value: string
    onChange: (html: string) => void
    placeholder?: string
  }) => (
    <textarea
      aria-label="Chapter content editor"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

describe('LegalResourcesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockExtractPdf.mockResolvedValue({
      title: 'Amendment Supplement',
      pageCount: 4,
      text: 'New PDF text content.',
      chapters: [
        { title: 'Chapter III Void Agreements', content: '<p>New chapter 3 content</p>' },
        { title: 'Chapter IV Contingent Contracts', content: '<p>New chapter 4 content</p>' },
      ],
      stats: { characters: 120, headings: 2, paragraphs: 2, lists: 0 },
    })
  })

  function openExistingResourceDialog() {
    render(
      <MemoryRouter>
        <LegalResourcesPage />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /^edit$/i }))
    expect(screen.getByText('Edit Legal Resource')).toBeInTheDocument()
  }

  it('appends chapters from a newly uploaded PDF without removing existing chapters', async () => {
    openExistingResourceDialog()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    expect(fileInput).toBeTruthy()

    const pdfFile = new File(['%PDF-1.4 sample'], 'supplement.pdf', { type: 'application/pdf' })
    fireEvent.change(fileInput, { target: { files: [pdfFile] } })

    await waitFor(() => {
      expect(screen.getByText(/2 chapters added after 2 existing chapters/i)).toBeInTheDocument()
    })

    // Existing and newly appended chapters are all present in order
    expect(screen.getByTestId('chapter-item-0')).toHaveTextContent('Chapter I Preliminary')
    expect(screen.getByTestId('chapter-item-1')).toHaveTextContent('Chapter II Communication')
    expect(screen.getByTestId('chapter-item-2')).toHaveTextContent('Chapter III Void Agreements')
    expect(screen.getByTestId('chapter-item-3')).toHaveTextContent('Chapter IV Contingent Contracts')

    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

    await waitFor(() => {
      expect(mockSaveLegalResource).toHaveBeenCalledTimes(1)
    })

    const savedArg = mockSaveLegalResource.mock.calls[0][0]
    expect(savedArg.id).toBe(42)
    expect(savedArg.pdfExtractedText).toBe('Existing extracted text.\n\nNew PDF text content.')
    expect(savedArg.chapters).toEqual([
      { id: 101, title: 'Chapter I Preliminary', content: '<p>Existing chapter 1 content</p>' },
      { id: 102, title: 'Chapter II Communication', content: '<p>Existing chapter 2 content</p>' },
      { title: 'Chapter III Void Agreements', content: '<p>New chapter 3 content</p>' },
      { title: 'Chapter IV Contingent Contracts', content: '<p>New chapter 4 content</p>' },
    ])
  })

  it('can undo the last PDF import without touching pre-existing chapters', async () => {
    openExistingResourceDialog()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const pdfFile = new File(['%PDF-1.4 sample'], 'supplement.pdf', { type: 'application/pdf' })
    fireEvent.change(fileInput, { target: { files: [pdfFile] } })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /undo last import \(2 added\)/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /undo last import \(2 added\)/i }))

    expect(screen.getByTestId('chapter-item-0')).toHaveTextContent('Chapter I Preliminary')
    expect(screen.getByTestId('chapter-item-1')).toHaveTextContent('Chapter II Communication')
    expect(screen.queryByTestId('chapter-item-2')).not.toBeInTheDocument()
  })

  it('reorders chapters via drag and drop and saves the updated chapter positions', async () => {
    openExistingResourceDialog()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const pdfFile = new File(['%PDF-1.4 sample'], 'supplement.pdf', { type: 'application/pdf' })
    fireEvent.change(fileInput, { target: { files: [pdfFile] } })

    await waitFor(() => {
      expect(screen.getByTestId('chapter-item-3')).toBeInTheDocument()
    })

    // Drag Chapter 4 (index 3: "Chapter IV Contingent Contracts") before Chapter 1 (index 0)
    const handle3 = screen.getByTestId('chapter-drag-handle-3')
    const item0 = screen.getByTestId('chapter-item-0')

    fireEvent.dragStart(handle3)
    fireEvent.dragOver(item0)
    fireEvent.drop(item0)
    fireEvent.dragEnd(handle3)

    expect(screen.getByTestId('chapter-item-0')).toHaveTextContent('Chapter IV Contingent Contracts')
    expect(screen.getByTestId('chapter-item-1')).toHaveTextContent('Chapter I Preliminary')
    expect(screen.getByTestId('chapter-item-2')).toHaveTextContent('Chapter II Communication')
    expect(screen.getByTestId('chapter-item-3')).toHaveTextContent('Chapter III Void Agreements')

    // Also verify quick move down on index 0 swaps it to index 1
    fireEvent.click(screen.getByRole('button', { name: /move chapter 1 down/i }))
    expect(screen.getByTestId('chapter-item-0')).toHaveTextContent('Chapter I Preliminary')
    expect(screen.getByTestId('chapter-item-1')).toHaveTextContent('Chapter IV Contingent Contracts')

    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

    await waitFor(() => {
      expect(mockSaveLegalResource).toHaveBeenCalledTimes(1)
    })

    const savedChapters = mockSaveLegalResource.mock.calls[0][0].chapters
    expect(savedChapters.map((c: { title: string }) => c.title)).toEqual([
      'Chapter I Preliminary',
      'Chapter IV Contingent Contracts',
      'Chapter II Communication',
      'Chapter III Void Agreements',
    ])
  })
})
