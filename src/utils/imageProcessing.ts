export interface ProcessedImageResult {
  dataUrl: string
  width: number
  height: number
}

/**
 * Trim excess transparent margins around a canvas drawing and export as a high-res transparent PNG.
 */
export function trimTransparentCanvas(
  sourceCanvas: HTMLCanvasElement,
  padding = 12,
  maxWidth = 900,
): ProcessedImageResult | null {
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  const { width, height } = sourceCanvas
  if (width === 0 || height === 0) return null

  const imageData = ctx.getImageData(0, 0, width, height)
  const { data } = imageData

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width * 4
    for (let x = 0; x < width; x += 1) {
      const alpha = data[rowOffset + x * 4 + 3]
      if (alpha > 4) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null
  }

  const cropX = Math.max(0, minX - padding)
  const cropY = Math.max(0, minY - padding)
  const cropRight = Math.min(width - 1, maxX + padding)
  const cropBottom = Math.min(height - 1, maxY + padding)
  const cropW = cropRight - cropX + 1
  const cropH = cropBottom - cropY + 1

  const scale = cropW > maxWidth ? maxWidth / cropW : 1
  const outW = Math.max(1, Math.round(cropW * scale))
  const outH = Math.max(1, Math.round(cropH * scale))

  const outCanvas = document.createElement('canvas')
  outCanvas.width = outW
  outCanvas.height = outH
  const outCtx = outCanvas.getContext('2d')
  if (!outCtx) return null

  outCtx.imageSmoothingEnabled = true
  outCtx.imageSmoothingQuality = 'high'
  outCtx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH)

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    width: outW,
    height: outH,
  }
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('ไม่สามารถโหลดรูปภาพลายเซ็นได้'))
    img.src = src
  })
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'))
      }
    }
    reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการอ่านไฟล์รูปภาพ'))
    reader.readAsDataURL(file)
  })
}

/**
 * Convert an uploaded image (PNG/JPG/WebP) to a normalized PNG data URL,
 * optionally removing white/near-white paper backgrounds with smooth edge feathering.
 */
export async function processUploadedSignatureImage(
  sourceDataUrl: string,
  options: {
    removeWhiteBg: boolean
    threshold?: number
    maxDimension?: number
  },
): Promise<ProcessedImageResult> {
  const img = await loadImageElement(sourceDataUrl)
  const maxDim = options.maxDimension ?? 1200
  const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight))
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผล Canvas 2D')
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)

  if (options.removeWhiteBg) {
    const threshold = options.threshold ?? 232
    const featherSpan = 28
    const imgData = ctx.getImageData(0, 0, width, height)
    const pixels = imgData.data

    for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3]
      if (a === 0) continue

      const r = pixels[i]
      const g = pixels[i + 1]
      const b = pixels[i + 2]

      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const chroma = maxC - minC
      const luminance = 0.299 * r + 0.587 * g + 0.114 * b

      // Neutral white/off-white background pixels
      if (chroma < 48 && luminance >= threshold) {
        pixels[i + 3] = 0
      } else if (chroma < 56 && luminance > threshold - featherSpan) {
        const opacityFactor = (threshold - luminance) / featherSpan
        pixels[i + 3] = Math.max(
          0,
          Math.min(255, Math.round(a * opacityFactor * opacityFactor)),
        )
      }
    }
    ctx.putImageData(imgData, 0, 0)
  }

  const trimmed = trimTransparentCanvas(canvas, 8, 900)
  if (trimmed) {
    return trimmed
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
  }
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIndex = dataUrl.indexOf(',')
  if (commaIndex === -1) {
    throw new Error('รูปแบบ Data URL ไม่ถูกต้อง')
  }
  const base64 = dataUrl.slice(commaIndex + 1)
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const bytes = dataUrlToUint8Array(dataUrl)
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer
  downloadBlob(new Blob([buffer], { type: 'image/png' }), filename)
}
