import { escapeHtml } from './pdf.utils.js'

const toCssColor = (color) => {
  if (!color) return ''
  if (Array.isArray(color)) {
    const [r, g, b] = color.map((v) => Math.round((v || 0) * 255))
    return `rgb(${r},${g},${b})`
  }
  if (typeof color === 'string') return color
  return ''
}

export const extractDigitalPage = async (page, pageNumber) => {
  const textContent = await page.getTextContent()
  const viewport = page.getViewport({ scale: 1 })
  const width = Math.round(viewport.width)
  const height = Math.round(viewport.height)

  const lines = []
  let currentLine = null
  const items = (textContent.items || []).filter((i) => 'str' in i)
  for (const item of items) {
    const str = item.str || ''
    if (!str.trim()) {
      if (currentLine) { lines.push(currentLine); currentLine = null }
      continue
    }
    const transform = item.transform || [1, 0, 0, 1, 0, 0]
    const x = transform[4]
    const y = transform[5]
    const fontSize = Math.abs(transform[0]) || item.height || 12
    const fontName = (item.fontName || '').toLowerCase()
    const bold = fontName.includes('bold') || fontName.includes('heavy') || fontName.includes('black')
    const italic = fontName.includes('italic') || fontName.includes('oblique')
    const color = toCssColor(item.color)

    if (!currentLine || Math.abs(currentLine.y - y) > 3) {
      if (currentLine) lines.push(currentLine)
      currentLine = { y, x, parts: [] }
    }
    const styles = []
    if (bold) styles.push('font-weight:bold')
    if (italic) styles.push('font-style:italic')
    if (color) styles.push(`color:${color}`)
    if (fontSize && Math.abs(fontSize - 12) > 0.5) styles.push(`font-size:${fontSize.toFixed(1)}px`)
    const styleAttr = styles.length ? ` style="${styles.join(';')}"` : ''
    currentLine.parts.push(`<span${styleAttr}>${escapeHtml(str)}</span>`)
    currentLine.x = Math.min(currentLine.x, x)
  }
  if (currentLine) lines.push(currentLine)

  const htmlLines = lines.map((l) => {
    const left = Math.round(l.x)
    return `<div style="position:absolute;left:${left}px;top:${Math.round(l.y)}px;white-space:pre">${l.parts.join('')}</div>`
  })

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
.page{position:relative;width:${width}px;height:${height}px;margin:0 auto;background:#fff;overflow:hidden;font-family:serif;font-size:12px}
</style></head><body>
<div class="page" data-page="${pageNumber}" style="width:${width}px;height:${height}px;position:relative">
${htmlLines.join('\n')}
</div>
</body></html>`

  return { pageNumber, type: 'digital', width, height, html }
}