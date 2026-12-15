import {
  GlobalWorkerOptions,
  RenderingCancelledException,
  getDocument,
  type PDFDocumentProxy,
  type RenderTask,
} from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { PageDimension } from '../types/pdf'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export { RenderingCancelledException }

export async function loadPdfDocument(
  pdfBytes: Uint8Array,
): Promise<PDFDocumentProxy> {
  // Clone bytes because PDF.js transfers TypedArray ownership to the worker thread
  const loadingTask = getDocument({
    data: pdfBytes.slice(),
    useWorkerFetch: false,
    useWasm: false,
  })
  return loadingTask.promise
}

export async function extractPageDimensions(
  pdfDoc: PDFDocumentProxy,
): Promise<PageDimension[]> {
  const dimensions: PageDimension[] = []
  for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
    const page = await pdfDoc.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    dimensions.push({
      pageNumber,
      width: viewport.width,
      height: viewport.height,
    })
  }
  return dimensions
}

export interface RenderPdfPageParams {
  pdfDoc: PDFDocumentProxy
  pageNumber: number
  canvas: HTMLCanvasElement
  scale: number
  maxPixelRatio?: number
}

export function startPdfPageRender({
  pdfDoc,
  pageNumber,
  canvas,
  scale,
  maxPixelRatio = 2,
}: RenderPdfPageParams): {
  promise: Promise<{ width: number; height: number }>
  cancel: () => void
} {
  let cancelled = false
  let activeTask: RenderTask | null = null

  const promise = (async () => {
    const page = await pdfDoc.getPage(pageNumber)
    if (cancelled) {
      throw new RenderingCancelledException('Render cancelled before start')
    }

    const viewport = page.getViewport({ scale })
    const dpr = Math.min(window.devicePixelRatio || 1, maxPixelRatio)
    const pixelWidth = Math.max(1, Math.floor(viewport.width * dpr))
    const pixelHeight = Math.max(1, Math.floor(viewport.height * dpr))

    canvas.width = pixelWidth
    canvas.height = pixelHeight

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('ไม่สามารถสร้าง Canvas 2D Context ได้')
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, pixelWidth, pixelHeight)

    activeTask = page.render({
      canvas,
      canvasContext: ctx,
      viewport,
      transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
    })

    await activeTask.promise
    return {
      width: viewport.width,
      height: viewport.height,
    }
  })()

  return {
    promise,
    cancel: () => {
      cancelled = true
      if (activeTask) {
        activeTask.cancel()
      }
    },
  }
}

interface ThumbnailJob {
  run: () => Promise<void>
  reject: (err: unknown) => void
}

/**
 * Concurrency-limited render queue so multi-dozen-page PDF thumbnails render smoothly
 * without blocking UI interactions.
 */
export class ThumbnailRenderQueue {
  private readonly maxConcurrent: number
  private running = 0
  private readonly queue: ThumbnailJob[] = []

  constructor(maxConcurrent = 2) {
    this.maxConcurrent = maxConcurrent
  }

  enqueue(taskFn: () => Promise<void>): {
    promise: Promise<void>
    cancelQueued: () => void
  } {
    let jobRef: ThumbnailJob | null = null
    const promise = new Promise<void>((resolve, reject) => {
      const job: ThumbnailJob = {
        run: async () => {
          try {
            await taskFn()
            resolve()
          } catch (err) {
            reject(err)
          }
        },
        reject,
      }
      jobRef = job
      this.queue.push(job)
      this.pump()
    })

    return {
      promise,
      cancelQueued: () => {
        if (!jobRef) return
        const idx = this.queue.indexOf(jobRef)
        if (idx !== -1) {
          this.queue.splice(idx, 1)
          jobRef.reject(new RenderingCancelledException('Queued thumbnail cancelled'))
        }
      },
    }
  }

  private pump(): void {
    while (this.running < this.maxConcurrent && this.queue.length > 0) {
      const next = this.queue.shift()
      if (!next) return
      this.running += 1
      void next.run().finally(() => {
        this.running -= 1
        this.pump()
      })
    }
  }
}

/**
 * Create a clean 5-page sample PDF completely client-side for immediate testing.
 */
export async function createSamplePdfBytes(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica)
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)

  const totalPages = 5
  for (let i = 1; i <= totalPages; i += 1) {
    const page = doc.addPage([595.28, 841.89]) // A4 portrait
    const { width, height } = page.getSize()

    // Subtle header accent bar
    page.drawRectangle({
      x: 48,
      y: height - 76,
      width: width - 96,
      height: 3,
      color: rgb(0.05, 0.46, 0.43),
    })

    if (i === 1) {
      page.drawText('SERVICE AGREEMENT', {
        x: 48,
        y: height - 130,
        size: 26,
        font: fontBold,
        color: rgb(0.06, 0.09, 0.16),
      })
      page.drawText('Sample Multi-Page Document for Batch Signing (Cover Page)', {
        x: 48,
        y: height - 160,
        size: 12,
        font: fontRegular,
        color: rgb(0.28, 0.33, 0.41),
      })
      page.drawRectangle({
        x: 48,
        y: height - 340,
        width: width - 96,
        height: 130,
        borderColor: rgb(0.8, 0.84, 0.88),
        borderWidth: 1,
        color: rgb(0.97, 0.98, 0.99),
      })
      page.drawText('Document Summary:', {
        x: 68,
        y: height - 242,
        size: 13,
        font: fontBold,
        color: rgb(0.06, 0.09, 0.16),
      })
      page.drawText(
        'Try "Skip Cover" to select pages 2-5 automatically, or type "2-4, 5".',
        {
          x: 68,
          y: height - 270,
          size: 11,
          font: fontRegular,
          color: rgb(0.28, 0.33, 0.41),
        },
      )
      page.drawText(
        'All processing stays 100% inside your browser without uploading files.',
        {
          x: 68,
          y: height - 292,
          size: 11,
          font: fontRegular,
          color: rgb(0.28, 0.33, 0.41),
        },
      )
    } else {
      page.drawText(`SECTION ${i - 1}: TERMS AND ACKNOWLEDGEMENT`, {
        x: 48,
        y: height - 114,
        size: 16,
        font: fontBold,
        color: rgb(0.06, 0.09, 0.16),
      })

      for (let line = 0; line < 10; line += 1) {
        const yPos = height - 160 - line * 28
        page.drawRectangle({
          x: 48,
          y: yPos,
          width: line % 3 === 2 ? width - 190 : width - 96,
          height: 10,
          color: rgb(0.91, 0.93, 0.95),
        })
      }

      // Signature block area
      page.drawRectangle({
        x: 310,
        y: 120,
        width: 237,
        height: 92,
        borderColor: rgb(0.58, 0.64, 0.72),
        borderWidth: 1,
        borderDashArray: [4, 4],
      })
      page.drawText('Authorized Signature', {
        x: 326,
        y: 134,
        size: 10,
        font: fontRegular,
        color: rgb(0.39, 0.45, 0.55),
      })
    }

    page.drawText(`Page ${i} of ${totalPages}`, {
      x: width - 120,
      y: 42,
      size: 10,
      font: fontRegular,
      color: rgb(0.39, 0.45, 0.55),
    })
  }

  return doc.save()
}
