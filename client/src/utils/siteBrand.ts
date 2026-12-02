/**
 * Split a configured site name into a neutral "lead" and an accent part so the
 * public header/footer can style the brand consistently.
 */
export function splitSiteName(name: string) {
  const trimmed = (name || 'LexQuora').trim()
  if (trimmed.toLowerCase() === 'lexquora') return { lead: 'Lex', accent: 'Quora' }
  if (trimmed.toLowerCase() === 'lawshastra') return { lead: 'Law', accent: 'Shastra' }
  const space = trimmed.indexOf(' ')
  if (space === -1) return { lead: trimmed, accent: '' }
  return { lead: trimmed.slice(0, space), accent: trimmed.slice(space) }
}
