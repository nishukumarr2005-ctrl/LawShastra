const extractFontFaces = (html: string): string[] => {
  const rules: string[] = []
  const styleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || []
  for (const styleBlock of styleMatches) {
    const faceMatches = styleBlock.match(/@font-face\s*\{[^}]*\}/gi) || []
    rules.push(...faceMatches)
  }
  return rules
}

const extractPageSections = (html: string): string[] => {
  const sections = html.match(/<section\b[^>]*class=["'][^"']*pdf-page[^"']*["'][\s\S]*?<\/section>/gi)
  if (sections && sections.length) return sections
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
  const inner = (bodyMatch ? bodyMatch[1] : html).trim()
  return inner ? [inner] : []
}

export function countConvertedPdfPages(html?: string | null): number {
  if (!html) return 0
  const sections = html.match(/<section\b[^>]*class=["'][^"']*pdf-page[^"']*["']/gi)
  if (sections && sections.length) return sections.length
  const pf = html.match(/class=["'][^"']*\bpf\b[^"']*["']/gi)
  if (pf && pf.length) return pf.length
  return html.trim() ? 1 : 0
}

/**
 * Combine an existing converted PDF HTML document with newly converted PDF HTML
 * so uploading a new PDF into an existing Legal Resource appends pages cleanly
 * without removing existing layout pages.
 */
export function mergeConvertedPdfHtml(existingHtml: string, incomingHtml: string): string {
  const cleanIncoming = String(incomingHtml || '').trim()
  if (!cleanIncoming) return String(existingHtml || '')

  const cleanExisting = String(existingHtml || '').trim()
  if (!cleanExisting) return cleanIncoming

  // If either document uses pdf2htmlEX's non-section markup, wrap both cleanly
  const existingSections = extractPageSections(cleanExisting)
  const incomingSections = extractPageSections(cleanIncoming)
  const combinedSections = [...existingSections, ...incomingSections]

  if (!combinedSections.length) return cleanIncoming

  const fontFaces = Array.from(
    new Set([...extractFontFaces(cleanExisting), ...extractFontFaces(cleanIncoming)]),
  )

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Legal Resource Document</title>
<style>
${fontFaces.join('\n')}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#eef0f4;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.pdf-document{display:flex;flex-direction:column;align-items:center;gap:20px;padding:20px 12px}
.pdf-page{position:relative;background:#ffffff;overflow:hidden;box-shadow:0 6px 24px rgba(15,23,42,0.12);flex:none}
.pdf-gfx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pdf-img{position:absolute;pointer-events:none;image-rendering:auto}
.pdf-text-layer{position:absolute;inset:0}
.pdf-t{position:absolute;white-space:pre;line-height:1;transform-origin:0 0;user-select:text}
@media print{
  html,body{background:#fff}
  .pdf-document{display:block;padding:0;gap:0}
  .pdf-page{margin:0 auto;box-shadow:none;page-break-after:always;break-after:page}
  .pdf-page:last-child{page-break-after:auto;break-after:auto}
}
</style>
</head>
<body>
<main class="pdf-document" data-page-count="${combinedSections.length}">
${combinedSections.join('\n')}
</main>
</body>
</html>`
}
