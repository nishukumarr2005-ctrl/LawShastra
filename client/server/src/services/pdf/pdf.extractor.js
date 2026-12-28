import { OPS, Util } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { applyMatrix, cmykToCss, escapeHtml, normalizeCssColor } from './pdf.utils.js'

const CSS_SCALE = 96 / 72 // 96 DPI CSS pixel grid (1pt = 1.3333px)

let canvasFactory = null
let measureCtx = null

const getCanvasFactory = async () => {
  if (canvasFactory !== null) return canvasFactory
  try {
    // Computed specifier: native canvas is optional and must not be bundled
    // into the Cloudflare Worker build.
    const canvasModule = ['@napi-rs', 'canvas'].join('/')
    const mod = await import(canvasModule)
    canvasFactory = mod.createCanvas || null
  } catch {
    canvasFactory = false
  }
  return canvasFactory
}

const getMeasureCtx = (createCanvasFn) => {
  if (!createCanvasFn) return null
  if (!measureCtx) {
    const c = createCanvasFn(16, 16)
    measureCtx = c.getContext('2d')
  }
  return measureCtx
}

const DRAW_OPS = {
  moveTo: 0,
  lineTo: 1,
  curveTo: 2,
  quadraticCurveTo: 3,
  closePath: 4,
}

const cloneState = (s) => ({
  ctm: [...s.ctm],
  fillColor: s.fillColor,
  strokeColor: s.strokeColor,
  fillAlpha: s.fillAlpha,
  strokeAlpha: s.strokeAlpha,
  lineWidth: s.lineWidth,
  lineCap: s.lineCap,
  lineJoin: s.lineJoin,
  dashArray: [...s.dashArray],
  dashOffset: s.dashOffset,
  fontId: s.fontId,
  fontSize: s.fontSize,
  textMatrix: [...s.textMatrix],
  textLineMatrix: [...s.textLineMatrix],
  textLeading: s.textLeading,
  charSpacing: s.charSpacing,
  wordSpacing: s.wordSpacing,
  textRise: s.textRise,
})

const mapLineCap = (v) => (v === 1 ? 'round' : v === 2 ? 'square' : 'butt')
const mapLineJoin = (v) => (v === 1 ? 'round' : v === 2 ? 'bevel' : 'miter')

const resolveFontStack = (fontObj, style) => {
  const loaded = String(fontObj?.loadedName || '').toLowerCase()
  const fallback = String(fontObj?.fallbackName || style?.fontFamily || 'serif').toLowerCase()
  if (loaded.includes('courier') || loaded.includes('mono') || loaded.includes('consola') || fallback === 'monospace') {
    return "'Courier New', 'Liberation Mono', Courier, monospace"
  }
  if (
    loaded.includes('helvetica') ||
    loaded.includes('arial') ||
    loaded.includes('sans') ||
    loaded.includes('calibri') ||
    loaded.includes('inter') ||
    loaded.includes('roboto') ||
    fallback === 'sans-serif'
  ) {
    return "Arial, 'Helvetica Neue', 'Liberation Sans', Helvetica, sans-serif"
  }
  return "'Times New Roman', Times, 'Liberation Serif', Georgia, serif"
}

const imageObjectToDataUri = (img, createCanvasFn) => {
  if (!img || !img.width || !img.height || !img.data || !createCanvasFn) return null
  try {
    const canvas = createCanvasFn(img.width, img.height)
    const ctx = canvas.getContext('2d')
    const imageData = ctx.createImageData(img.width, img.height)
    const dst = imageData.data
    const src = img.data
    const pixels = img.width * img.height

    if (img.kind === 3 || src.length === pixels * 4) {
      dst.set(src.subarray(0, pixels * 4))
    } else if (img.kind === 2 || src.length === pixels * 3) {
      for (let i = 0, j = 0; i < pixels; i++, j += 3) {
        const k = i * 4
        dst[k] = src[j]
        dst[k + 1] = src[j + 1]
        dst[k + 2] = src[j + 2]
        dst[k + 3] = 255
      }
    } else if (src.length === pixels) {
      for (let i = 0; i < pixels; i++) {
        const k = i * 4
        const v = src[i]
        dst[k] = v
        dst[k + 1] = v
        dst[k + 2] = v
        dst[k + 3] = 255
      }
    } else {
      return null
    }

    ctx.putImageData(imageData, 0, 0)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

const buildSvgPathD = (subData, combinedMatrix) => {
  const parts = []
  let i = 0
  const len = subData.length
  while (i < len) {
    const op = subData[i++]
    if (op === DRAW_OPS.moveTo && i + 1 < len) {
      const [x, y] = applyMatrix(combinedMatrix, subData[i++], subData[i++])
      parts.push(`M${x.toFixed(2)} ${y.toFixed(2)}`)
    } else if (op === DRAW_OPS.lineTo && i + 1 < len) {
      const [x, y] = applyMatrix(combinedMatrix, subData[i++], subData[i++])
      parts.push(`L${x.toFixed(2)} ${y.toFixed(2)}`)
    } else if (op === DRAW_OPS.curveTo && i + 5 < len) {
      const [x1, y1] = applyMatrix(combinedMatrix, subData[i++], subData[i++])
      const [x2, y2] = applyMatrix(combinedMatrix, subData[i++], subData[i++])
      const [x3, y3] = applyMatrix(combinedMatrix, subData[i++], subData[i++])
      parts.push(`C${x1.toFixed(2)} ${y1.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)} ${x3.toFixed(2)} ${y3.toFixed(2)}`)
    } else if (op === DRAW_OPS.quadraticCurveTo && i + 3 < len) {
      const [x1, y1] = applyMatrix(combinedMatrix, subData[i++], subData[i++])
      const [x2, y2] = applyMatrix(combinedMatrix, subData[i++], subData[i++])
      parts.push(`Q${x1.toFixed(2)} ${y1.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`)
    } else if (op === DRAW_OPS.closePath) {
      if (parts[parts.length - 1] !== 'Z') parts.push('Z')
    } else {
      break
    }
  }
  return parts.join(' ')
}

const paintOpAttributes = (paintOp, state, strokeWidthPx) => {
  const close =
    paintOp === OPS.closeStroke ||
    paintOp === OPS.closeFillStroke ||
    paintOp === OPS.closeEOFillStroke
  const hasStroke =
    paintOp === OPS.stroke ||
    paintOp === OPS.closeStroke ||
    paintOp === OPS.fillStroke ||
    paintOp === OPS.eoFillStroke ||
    paintOp === OPS.closeFillStroke ||
    paintOp === OPS.closeEOFillStroke
  const hasFill =
    paintOp === OPS.fill ||
    paintOp === OPS.eoFill ||
    paintOp === OPS.fillStroke ||
    paintOp === OPS.eoFillStroke ||
    paintOp === OPS.closeFillStroke ||
    paintOp === OPS.closeEOFillStroke
  const evenOdd =
    paintOp === OPS.eoFill ||
    paintOp === OPS.eoFillStroke ||
    paintOp === OPS.closeEOFillStroke

  if (!hasStroke && !hasFill) return null

  const attrs = []
  attrs.push(`fill="${hasFill ? escapeHtml(state.fillColor) : 'none'}"`)
  if (hasFill && state.fillAlpha < 1) {
    attrs.push(`fill-opacity="${state.fillAlpha.toFixed(3)}"`)
  }
  if (hasFill && evenOdd) {
    attrs.push('fill-rule="evenodd"')
  }
  if (hasStroke) {
    attrs.push(`stroke="${escapeHtml(state.strokeColor)}"`)
    attrs.push(`stroke-width="${Math.max(0.6, strokeWidthPx).toFixed(2)}"`)
    if (state.strokeAlpha < 1) attrs.push(`stroke-opacity="${state.strokeAlpha.toFixed(3)}"`)
    if (state.lineCap !== 'butt') attrs.push(`stroke-linecap="${state.lineCap}"`)
    if (state.lineJoin !== 'miter') attrs.push(`stroke-linejoin="${state.lineJoin}"`)
    if (state.dashArray.length) {
      attrs.push(`stroke-dasharray="${state.dashArray.map((n) => n.toFixed(2)).join(' ')}"`)
      if (state.dashOffset) attrs.push(`stroke-dashoffset="${state.dashOffset.toFixed(2)}"`)
    }
  } else {
    attrs.push('stroke="none"')
  }

  return { close, attrs: attrs.join(' ') }
}

const getFontInfoSafe = (page, fontId) => {
  if (!fontId) return null
  try {
    return page.commonObjs.get(fontId) || null
  } catch {
    return null
  }
}

const getImageSafe = (page, imgId) => {
  if (!imgId) return null
  try {
    return page.objs.get(imgId) || null
  } catch {
    return null
  }
}

/**
 * Render a digital (or mixed) PDF page into pixel-accurate positioned HTML + inline SVG graphics.
 */
export const extractDigitalPage = async (page, pageNumber, preloaded = {}) => {
  const createCanvasFn = await getCanvasFactory()
  const viewport = page.getViewport({ scale: CSS_SCALE })
  const width = Number(viewport.width.toFixed(2))
  const height = Number(viewport.height.toFixed(2))

  const [textContent, operatorList] = await Promise.all([
    preloaded.textContent || page.getTextContent({ includeStyles: true }),
    preloaded.operatorList || page.getOperatorList(),
  ])

  const svgPaths = []
  const imageElements = []
  const textEvents = []

  const stack = []
  let state = {
    ctm: [1, 0, 0, 1, 0, 0],
    fillColor: '#000000',
    strokeColor: '#000000',
    fillAlpha: 1,
    strokeAlpha: 1,
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    dashArray: [],
    dashOffset: 0,
    fontId: null,
    fontSize: 12,
    textMatrix: [1, 0, 0, 1, 0, 0],
    textLineMatrix: [1, 0, 0, 1, 0, 0],
    textLeading: 0,
    charSpacing: 0,
    wordSpacing: 0,
    textRise: 0,
  }

  const fnArray = operatorList?.fnArray || []
  const argsArray = operatorList?.argsArray || []

  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i]
    const args = argsArray[i] || []

    switch (fn) {
      case OPS.save:
        stack.push(cloneState(state))
        break
      case OPS.restore:
        if (stack.length) state = stack.pop()
        break
      case OPS.transform:
        if (args.length >= 6) {
          state.ctm = Util.transform(state.ctm, args)
        }
        break
      case OPS.setLineWidth:
        if (typeof args[0] === 'number') state.lineWidth = args[0]
        break
      case OPS.setLineCap:
        state.lineCap = mapLineCap(args[0])
        break
      case OPS.setLineJoin:
        state.lineJoin = mapLineJoin(args[0])
        break
      case OPS.setDash:
        if (Array.isArray(args[0])) {
          const scale = Math.hypot(viewport.transform[0], viewport.transform[1]) || CSS_SCALE
          state.dashArray = args[0].map((v) => v * scale)
          state.dashOffset = Number(args[1] || 0) * scale
        }
        break
      case OPS.setGState:
        if (Array.isArray(args[0])) {
          for (const [k, v] of args[0]) {
            if (k === 'ca' && typeof v === 'number') state.fillAlpha = v
            if (k === 'CA' && typeof v === 'number') state.strokeAlpha = v
          }
        }
        break
      case OPS.setStrokeRGBColor:
      case OPS.setStrokeColor:
      case OPS.setStrokeColorN:
        state.strokeColor = normalizeCssColor(args, state.strokeColor)
        break
      case OPS.setFillRGBColor:
      case OPS.setFillColor:
      case OPS.setFillColorN:
        state.fillColor = normalizeCssColor(args, state.fillColor)
        break
      case OPS.setStrokeGray:
        state.strokeColor = normalizeCssColor([args[0]], state.strokeColor)
        break
      case OPS.setFillGray:
        state.fillColor = normalizeCssColor([args[0]], state.fillColor)
        break
      case OPS.setStrokeCMYKColor:
        if (args.length >= 4) state.strokeColor = cmykToCss(args[0], args[1], args[2], args[3])
        break
      case OPS.setFillCMYKColor:
        if (args.length >= 4) state.fillColor = cmykToCss(args[0], args[1], args[2], args[3])
        break
      case OPS.setStrokeTransparent:
        state.strokeAlpha = 0
        break
      case OPS.setFillTransparent:
        state.fillAlpha = 0
        break
      case OPS.beginText:
        state.textMatrix = [1, 0, 0, 1, 0, 0]
        state.textLineMatrix = [1, 0, 0, 1, 0, 0]
        break
      case OPS.setFont:
        state.fontId = args[0] || state.fontId
        if (typeof args[1] === 'number') state.fontSize = args[1]
        break
      case OPS.setTextMatrix:
        if (args[0]) {
          const m = Array.isArray(args[0]) ? args[0] : [args[0][0], args[0][1], args[0][2], args[0][3], args[0][4], args[0][5]]
          state.textMatrix = [...m]
          state.textLineMatrix = [...m]
        }
        break
      case OPS.moveText:
        if (args.length >= 2) {
          state.textLineMatrix = Util.transform(state.textLineMatrix, [1, 0, 0, 1, args[0], args[1]])
          state.textMatrix = [...state.textLineMatrix]
        }
        break
      case OPS.setLeadingMoveText:
        if (args.length >= 2) {
          state.textLeading = -args[1]
          state.textLineMatrix = Util.transform(state.textLineMatrix, [1, 0, 0, 1, args[0], args[1]])
          state.textMatrix = [...state.textLineMatrix]
        }
        break
      case OPS.nextLine:
        state.textLineMatrix = Util.transform(state.textLineMatrix, [1, 0, 0, 1, 0, -state.textLeading])
        state.textMatrix = [...state.textLineMatrix]
        break
      case OPS.setTextRise:
        state.textRise = Number(args[0] || 0)
        break
      case OPS.setCharSpacing:
        state.charSpacing = Number(args[0] || 0)
        break
      case OPS.setWordSpacing:
        state.wordSpacing = Number(args[0] || 0)
        break
      case OPS.showText:
      case OPS.showSpacedText:
      case OPS.nextLineShowText:
      case OPS.nextLineSetSpacingShowText: {
        const tm = Util.transform(state.ctm, state.textMatrix)
        textEvents.push({
          x: tm[4],
          y: tm[5],
          fontId: state.fontId,
          fillColor: state.fillColor,
          fillAlpha: state.fillAlpha,
          used: false,
        })
        break
      }
      case OPS.constructPath: {
        const paintOp = args[0]
        const rawSegments = Array.isArray(args[1]) ? args[1] : [args[1]]
        const combined = Util.transform(viewport.transform, state.ctm)
        const scaleFactor = Math.hypot(combined[0], combined[1]) || CSS_SCALE
        const paint = paintOpAttributes(paintOp, state, state.lineWidth * scaleFactor)
        if (!paint) break
        for (const seg of rawSegments) {
          if (!seg || !seg.length) continue
          let d = buildSvgPathD(seg, combined)
          if (!d) continue
          if (paint.close && !d.endsWith('Z')) d += ' Z'
          svgPaths.push(`<path d="${d}" ${paint.attrs} />`)
        }
        break
      }
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject: {
        const img = fn === OPS.paintInlineImageXObject ? args[0] : getImageSafe(page, args[0])
        const dataUri = imageObjectToDataUri(img, createCanvasFn)
        if (!dataUri) break
        const combined = Util.transform(viewport.transform, state.ctm)
        const corners = [
          applyMatrix(combined, 0, 0),
          applyMatrix(combined, 1, 0),
          applyMatrix(combined, 0, 1),
          applyMatrix(combined, 1, 1),
        ]
        const xs = corners.map((c) => c[0])
        const ys = corners.map((c) => c[1])
        const left = Math.min(...xs)
        const top = Math.min(...ys)
        const imgW = Math.max(...xs) - left
        const imgH = Math.max(...ys) - top
        if (imgW > 0.5 && imgH > 0.5) {
          imageElements.push(
            `<img class="pdf-img" src="${dataUri}" alt="" style="left:${left.toFixed(2)}px;top:${top.toFixed(2)}px;width:${imgW.toFixed(2)}px;height:${imgH.toFixed(2)}px" />`,
          )
        }
        break
      }
      default:
        break
    }
  }

  const findColorForItem = (item) => {
    const ix = item.transform[4]
    const iy = item.transform[5]
    let best = null
    let bestDist = Infinity
    for (const ev of textEvents) {
      if (ev.used) continue
      const dx = ev.x - ix
      const dy = ev.y - iy
      const dist = Math.hypot(dx, dy)
      if (dist < 4 && (ev.fontId === item.fontName || dist < bestDist)) {
        best = ev
        bestDist = dist
        if (dist < 0.5 && ev.fontId === item.fontName) break
      }
    }
    if (best) {
      best.used = true
      return { color: best.fillColor, alpha: best.fillAlpha }
    }
    for (const ev of textEvents) {
      if (ev.fontId === item.fontName && Math.abs(ev.y - iy) < 2.5) {
        return { color: ev.fillColor, alpha: ev.fillAlpha }
      }
    }
    return { color: '#000000', alpha: 1 }
  }

  const styles = textContent.styles || {}
  const fontFaceRules = []
  const seenFontFaces = new Set()

  const textElements = []
  for (const item of textContent.items || []) {
    if (!('str' in item) || !item.str) continue
    if (!item.str.trim() && item.width > 0) continue

    const m = Util.transform(viewport.transform, item.transform)
    const fontPx = Math.hypot(m[2], m[3]) || (item.height || 12) * CSS_SCALE
    const horizPx = Math.hypot(m[0], m[1]) || fontPx
    const scaleX = fontPx > 0 ? horizPx / fontPx : 1
    const angleDeg = (Math.atan2(m[1], m[0]) * 180) / Math.PI

    const fontObj = getFontInfoSafe(page, item.fontName)
    const style = styles[item.fontName]
    let fontStack = resolveFontStack(fontObj, style)

    if (fontObj?.data && fontObj?.mimetype && !seenFontFaces.has(item.fontName)) {
      seenFontFaces.add(item.fontName)
      const safeFamily = `pdf_${item.fontName.replace(/[^a-zA-Z0-9_-]/g, '')}`
      const base64 = Buffer.from(fontObj.data).toString('base64')
      fontFaceRules.push(
        `@font-face{font-family:'${safeFamily}';src:url('data:${fontObj.mimetype};base64,${base64}');font-display:swap;}`,
      )
      fontStack = `'${safeFamily}', ${fontStack}`
    }

    const weight = fontObj?.black ? 900 : fontObj?.bold ? 700 : 400
    const fontStyle = fontObj?.italic ? 'italic' : 'normal'
    const { color, alpha } = findColorForItem(item)

    // In CSS with line-height:1, half-leading shifts the baseline slightly above raw ascent.
    // Calibrated against Chrome + PyMuPDF: style.ascent + 0.09 aligns baselines within ~0.5px.
    const isMono = fontStack.includes('Courier New')
    const baselineRatio = isMono
      ? 0.76
      : typeof style?.ascent === 'number' && style.ascent > 0.4
        ? Math.min(0.88, style.ascent + 0.09)
        : 0.80
    const topPx = m[5] - fontPx * baselineRatio
    const leftPx = m[4]

    const css = [
      `left:${leftPx.toFixed(2)}px`,
      `top:${topPx.toFixed(2)}px`,
      `font-size:${fontPx.toFixed(2)}px`,
      `font-family:${fontStack}`,
      `color:${color}`,
    ]
    if (weight !== 400) css.push(`font-weight:${weight}`)
    if (fontStyle !== 'normal') css.push(`font-style:${fontStyle}`)
    if (alpha < 1) css.push(`opacity:${alpha.toFixed(3)}`)

    const transforms = []
    if (Math.abs(angleDeg) > 0.2) transforms.push(`rotate(${angleDeg.toFixed(2)}deg)`)

    let finalScaleX = scaleX
    if (item.width > 0 && item.str.trim().length > 2 && Math.abs(angleDeg) < 0.2) {
      try {
        const mCtx = getMeasureCtx(createCanvasFn)
        if (mCtx) {
          mCtx.font = `${fontStyle} ${weight} ${fontPx}px ${fontStack}`
          const measured = mCtx.measureText(item.str).width
          const targetWidth = item.width * CSS_SCALE
          if (measured > 4 && targetWidth > 4) {
            const widthRatio = targetWidth / measured
            if (widthRatio >= 0.85 && widthRatio <= 1.15 && Math.abs(widthRatio - 1) > 0.012) {
              finalScaleX = scaleX * widthRatio
            }
          }
        }
      } catch {
        // Ignore font measurement errors
      }
    }

    if (Math.abs(finalScaleX - 1) > 0.012) transforms.push(`scaleX(${finalScaleX.toFixed(4)})`)
    if (transforms.length) css.push(`transform:${transforms.join(' ')}`)

    textElements.push(
      `<span class="pdf-t" data-layer="native" style="${css.join(';')}">${escapeHtml(item.str)}</span>`,
    )
  }

  const svgBlock = svgPaths.length
    ? `<svg class="pdf-gfx" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">${svgPaths.join('')}</svg>`
    : ''

  const bodyHtml = [
    ...imageElements,
    svgBlock,
    `<div class="pdf-text-layer">${textElements.join('\n')}</div>`,
  ]
    .filter(Boolean)
    .join('\n')

  const pageFragment = `<section class="pdf-page" data-page-number="${pageNumber}" data-page-type="digital" data-width="${width}" data-height="${height}" style="width:${width}px;height:${height}px;">\n${bodyHtml}\n</section>`

  return {
    pageNumber,
    type: 'digital',
    width,
    height,
    fontFaceRules,
    pageFragment,
    html: wrapStandalonePage(pageFragment, width, height, fontFaceRules, `Page ${pageNumber}`),
  }
}

export const wrapStandalonePage = (pageFragment, width, height, fontFaceRules = [], title = 'Converted PDF') => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
${fontFaceRules.join('\n')}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#eef0f4;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.pdf-page{position:relative;width:${width}px;height:${height}px;margin:0 auto;background:#ffffff;overflow:hidden;box-shadow:0 6px 24px rgba(15,23,42,0.12)}
.pdf-gfx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pdf-img{position:absolute;pointer-events:none;image-rendering:auto}
.pdf-text-layer{position:absolute;inset:0}
.pdf-t{position:absolute;white-space:pre;line-height:1;transform-origin:0 0;user-select:text}
@media print{html,body{background:#fff}.pdf-page{margin:0;box-shadow:none;page-break-after:always}}
</style>
</head>
<body>
${pageFragment}
</body>
</html>`
