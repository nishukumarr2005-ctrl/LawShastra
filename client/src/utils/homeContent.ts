export type SectionContent = Record<string, any>

export function sectionValue<T>(content: SectionContent | null | undefined, key: string, fallback: T): T {
  const value = content?.[key]
  return value === undefined || value === null || value === '' ? fallback : (value as T)
}

export function sectionText(content: SectionContent | null | undefined, key: string, fallback = '') {
  return sectionValue(content, key, fallback)
}

/** Accept both the builder's canonical keys and the simplified heading/subheading keys. */
export function sectionTitle(content: SectionContent | null | undefined, fallback = '') {
  return sectionText(content, 'title', sectionText(content, 'heading', fallback))
}

export function sectionDescription(content: SectionContent | null | undefined, fallback = '') {
  return sectionText(content, 'description', sectionText(content, 'subheading', fallback))
}

export function sectionArray<T>(content: SectionContent | null | undefined, key: string, fallback: T[]): T[] {
  const value = content?.[key]
  return Array.isArray(value) && value.length > 0 ? (value as T[]) : fallback
}

export function sectionBoolean(content: SectionContent | null | undefined, key: string, fallback: boolean) {
  return sectionValue(content, key, fallback)
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
