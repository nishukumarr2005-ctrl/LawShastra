export function sanitizeRichHtml(input = '') {
  let html = String(input ?? '')
  if (!html) return ''
  html = html.replace(/<\s*(script|style|iframe|object|embed|link|meta|base|form|textarea|button|input|select|option)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
  html = html.replace(/<\s*(script|style|iframe|object|embed|link|meta|base|form|textarea|button|input|select|option)\b[^>]*\/?>/gi, '')
  html = html.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  html = html.replace(/\s(srcdoc)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  html = html.replace(/\s(href|src|xlink:href|action)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (m, attr, _q, d1, d2, bare) => {
    const raw = String(d1 ?? d2 ?? bare ?? '').trim()
    const decoded = raw
      .replace(/&#(\d+);?/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/&#x([0-9a-f]+);?/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    const lower = decoded.toLowerCase().replace(/[\u0000-\u001f\u007f\s]+/g, '')
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:text/html')) {
      return ` ${attr}="#"`
    }
    return m
  })
  html = html.replace(/<img\b([^>]*)>/gi, (m, attrs) => {
    const srcMatch = attrs.match(/\ssrc\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i)
    if (!srcMatch) return ''
    const src = String(srcMatch[2] ?? srcMatch[3] ?? srcMatch[4] ?? '').trim()
    const ok = /^(https:\/\/|\/(?!\/)|data:image\/(png|jpeg|jpg|gif|webp);)/i.test(src)
    return ok ? m : ''
  })
  return html.trim()
}

export const sanitizeOptionalRichHtml = (value) => (value === undefined ? undefined : sanitizeRichHtml(value))
