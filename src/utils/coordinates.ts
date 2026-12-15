import type { ActiveSignatureBox, NormalizedRect } from '../types/pdf'

export const MIN_NORM_SIZE = 0.03
export const MAX_NORM_SIZE = 0.95

/**
 * Clamp a normalized rectangle strictly inside [0, 1] x [0, 1].
 */
export function clampNormalizedRect(rect: NormalizedRect): NormalizedRect {
  const normW = Math.min(MAX_NORM_SIZE, Math.max(MIN_NORM_SIZE, rect.normW))
  const normH = Math.min(MAX_NORM_SIZE, Math.max(MIN_NORM_SIZE, rect.normH))
  const normX = Math.min(Math.max(0, rect.normX), 1 - normW)
  const normY = Math.min(Math.max(0, rect.normY), 1 - normH)
  return { normX, normY, normW, normH }
}

/**
 * Compute an initial centered normalized signature box preserving natural aspect ratio
 * on the target page dimensions.
 */
export function createInitialSignatureBox(params: {
  signatureId: string
  dataUrl: string
  naturalWidth: number
  naturalHeight: number
  pageWidth: number
  pageHeight: number
}): ActiveSignatureBox {
  const safePageW = Math.max(1, params.pageWidth)
  const safePageH = Math.max(1, params.pageHeight)
  const safeImgW = Math.max(1, params.naturalWidth)
  const safeImgH = Math.max(1, params.naturalHeight)

  const pageAspect = safePageW / safePageH
  const imgAspect = safeImgW / safeImgH

  let normW = 0.26
  let normH = (normW * pageAspect) / imgAspect

  if (normH > 0.25) {
    normH = 0.25
    normW = (normH * imgAspect) / pageAspect
  }
  if (normW < 0.08) {
    normW = 0.08
    normH = (normW * pageAspect) / imgAspect
  }

  const clamped = clampNormalizedRect({
    normX: (1 - normW) / 2,
    normY: 0.72 - normH / 2,
    normW,
    normH,
  })

  return {
    signatureId: params.signatureId,
    dataUrl: params.dataUrl,
    naturalWidth: safeImgW,
    naturalHeight: safeImgH,
    ...clamped,
  }
}

/**
 * Recalculate normalized height when switching between pages with different aspect ratios
 * so the signature never appears stretched visually.
 */
export function adaptBoxToPageAspect(
  box: ActiveSignatureBox,
  pageWidth: number,
  pageHeight: number,
): ActiveSignatureBox {
  const pageAspect = Math.max(1, pageWidth) / Math.max(1, pageHeight)
  const imgAspect =
    Math.max(1, box.naturalWidth) / Math.max(1, box.naturalHeight)

  let normW = box.normW
  let normH = (normW * pageAspect) / imgAspect
  if (normH > MAX_NORM_SIZE) {
    normH = MAX_NORM_SIZE
    normW = (normH * imgAspect) / pageAspect
  }

  const clamped = clampNormalizedRect({
    normX: box.normX,
    normY: box.normY,
    normW,
    normH,
  })

  return {
    ...box,
    ...clamped,
  }
}

export interface PdfDrawPlacement {
  x: number
  y: number
  width: number
  height: number
  rotateDegrees: 0 | 90 | 180 | 270
}

/**
 * Convert top-left normalized viewport coordinates (0..1) into pdf-lib page coordinates,
 * accounting for bottom-left PDF origin (`pageHeight - y - height`), CropBox offset,
 * and PDF page /Rotate angles (0, 90, 180, 270).
 */
export function normToPdfPlacement(
  rect: NormalizedRect,
  cropBox: { x: number; y: number; width: number; height: number },
  pageRotationDegrees: number,
): PdfDrawPlacement {
  const { x: cx, y: cy, width: cw, height: ch } = cropBox
  const rot = (((pageRotationDegrees % 360) + 360) % 360) as number

  if (rot === 90) {
    const width = rect.normW * ch
    const height = rect.normH * cw
    return {
      x: cx + (rect.normY + rect.normH) * cw,
      y: cy + rect.normX * ch,
      width,
      height,
      rotateDegrees: 90,
    }
  }

  if (rot === 180) {
    const width = rect.normW * cw
    const height = rect.normH * ch
    return {
      x: cx + (1 - rect.normX) * cw,
      y: cy + (rect.normY + rect.normH) * ch,
      width,
      height,
      rotateDegrees: 180,
    }
  }

  if (rot === 270) {
    const width = rect.normW * ch
    const height = rect.normH * cw
    return {
      x: cx + (1 - rect.normY - rect.normH) * cw,
      y: cy + (1 - rect.normX) * ch,
      width,
      height,
      rotateDegrees: 270,
    }
  }

  const width = rect.normW * cw
  const height = rect.normH * ch
  const topOffset = rect.normY * ch
  return {
    x: cx + rect.normX * cw,
    y: cy + (ch - topOffset - height),
    width,
    height,
    rotateDegrees: 0,
  }
}
