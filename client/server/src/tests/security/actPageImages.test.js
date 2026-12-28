import { jest } from '@jest/globals'

const lawFindFirst = jest.fn()

const prisma = {
  law: { findFirst: lawFindFirst },
}

jest.unstable_mockModule('../../config/database.js', () => ({
  prisma,
  getPrisma: () => prisma,
  setPrisma: () => {},
}))

const { getPublicLawBySlug } = await import('../../services/law.service.js')
const { isPdfKey, isPdfPageKey } = await import('../../services/pdfStorage.service.js')

describe('Public bare-act page images never expose the PDF file', () => {
  beforeEach(() => jest.clearAllMocks())

  it('returns only rendered page images and omits PDF references', async () => {
    const pageKey = `page-${'a'.repeat(8)}-${'b'.repeat(4)}-${'c'.repeat(4)}-${'d'.repeat(4)}-${'e'.repeat(12)}.webp`
    const pdfKey = `12345678-1234-1234-1234-123456789012.pdf`
    lawFindFirst.mockResolvedValue({
      id: 1,
      title: 'Sample Act',
      slug: 'sample-act',
      status: 'PUBLISHED',
      pdfUrl: 'https://example.com/secret.pdf',
      pdfExtractedText: 'Section 1',
      pdfHtml: '',
      category: { name: 'Civil Law' },
      subcategories: [],
      chapters: [],
      pdfs: [
        {
          id: 9,
          key: pdfKey,
          fileName: 'sample.pdf',
          label: '',
          size: 123,
          pageCount: 1,
          pages: [
            {
              id: 3,
              pageNumber: 1,
              key: pageKey,
              width: 1240,
              height: 1754,
              size: 4567,
              text: 'Section 1. Short title.',
            },
          ],
        },
      ],
    })

    const law = await getPublicLawBySlug('sample-act')

    expect(law.pdfs).toBeUndefined()
    expect(law.pdfUrl).toBeUndefined()
    expect(law.pages).toEqual([
      {
        pageNumber: 1,
        key: pageKey,
        imageUrl: `/public/act-pages/${pageKey}`,
        width: 1240,
        height: 1754,
        text: 'Section 1. Short title.',
      },
    ])
    expect(JSON.stringify(law)).not.toContain('.pdf')
  })

  it('keeps private PDF keys and public page keys in separate namespaces', () => {
    expect(isPdfKey('12345678-1234-1234-1234-123456789012.pdf')).toBe(true)
    expect(isPdfPageKey('12345678-1234-1234-1234-123456789012.pdf')).toBe(false)
    expect(isPdfPageKey('page-12345678-1234-1234-1234-123456789012.webp')).toBe(true)
    expect(isPdfKey('page-12345678-1234-1234-1234-123456789012.webp')).toBe(false)
  })
})
