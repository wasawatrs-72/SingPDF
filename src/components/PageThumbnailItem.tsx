import { useEffect, useRef, useState } from 'react'
import { Check, CheckSquare, Pin, Square } from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PageDimension, PlacedSignature } from '../types/pdf'
import {
  RenderingCancelledException,
  ThumbnailRenderQueue,
  startPdfPageRender,
} from '../utils/pdfService'

interface PageThumbnailItemProps {
  pdfDoc: PDFDocumentProxy
  docRevision: number
  dimension: PageDimension
  isActive: boolean
  isSelected: boolean
  pins: PlacedSignature[]
  renderQueue: ThumbnailRenderQueue
  variant: 'vertical' | 'horizontal'
  onSelectPage: (pageNumber: number) => void
  onToggleChecked: (pageNumber: number) => void
}

export function PageThumbnailItem({
  pdfDoc,
  docRevision,
  dimension,
  isActive,
  isSelected,
  pins,
  renderQueue,
  variant,
  onSelectPage,
  onToggleChecked,
}: PageThumbnailItemProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isInView, setIsInView] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)

  const { pageNumber, width, height } = dimension
  const aspectRatio = width > 0 && height > 0 ? `${width} / ${height}` : '595 / 842'

  useEffect(() => {
    setIsLoaded(false)
    setIsInView(false)
  }, [docRevision, pageNumber])

  useEffect(() => {
    const el = cardRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsInView(true)
            observer.disconnect()
            break
          }
        }
      },
      { rootMargin: '240px' },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [docRevision, pageNumber])

  useEffect(() => {
    if (!isInView || !pdfDoc || !canvasRef.current) return

    let activeCancel: (() => void) | null = null
    let disposed = false

    const targetThumbWidth = variant === 'horizontal' ? 92 : 168
    const thumbScale = Math.max(0.14, targetThumbWidth / Math.max(1, width))

    const queued = renderQueue.enqueue(async () => {
      if (disposed || !canvasRef.current) return
      const handle = startPdfPageRender({
        pdfDoc,
        pageNumber,
        canvas: canvasRef.current,
        scale: thumbScale,
        maxPixelRatio: 1.5,
      })
      activeCancel = handle.cancel
      await handle.promise
      if (!disposed) {
        setIsLoaded(true)
      }
    })

    queued.promise.catch((err: unknown) => {
      if (err instanceof RenderingCancelledException) return
      if (!disposed) {
        console.error(`Thumbnail render error on page ${pageNumber}:`, err)
      }
    })

    return () => {
      disposed = true
      queued.cancelQueued()
      if (activeCancel) activeCancel()
    }
  }, [isInView, pdfDoc, docRevision, pageNumber, width, variant, renderQueue])

  useEffect(() => {
    if (isActive && cardRef.current) {
      cardRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      })
    }
  }, [isActive])

  if (variant === 'horizontal') {
    return (
      <div
        ref={cardRef}
        className={`relative flex shrink-0 flex-col items-center gap-1 rounded-xl border p-1.5 transition-all ${
          isActive
            ? 'border-teal-700 bg-teal-50/70 ring-2 ring-teal-700/20 dark:border-teal-400 dark:bg-teal-950/30 dark:ring-teal-400/20'
            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
        }`}
      >
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            onClick={() => onSelectPage(pageNumber)}
            aria-label={`ไปยังหน้า ${pageNumber}`}
            style={{ aspectRatio }}
            className="relative h-16 overflow-hidden rounded-md border border-slate-200 bg-white shadow-2xs dark:border-slate-700"
          >
            {!isLoaded && (
              <div className="absolute inset-0 animate-pulse bg-slate-200 dark:bg-slate-800" />
            )}
            <canvas
              ref={canvasRef}
              className={`block h-full w-full object-contain transition-opacity duration-200 ${
                isLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
            {pins.map((pin) => (
              <img
                key={pin.id}
                src={pin.dataUrl}
                alt=""
                aria-hidden="true"
                style={{
                  left: `${pin.normX * 100}%`,
                  top: `${pin.normY * 100}%`,
                  width: `${pin.normW * 100}%`,
                  height: `${pin.normH * 100}%`,
                }}
                className="pointer-events-none absolute object-fill"
              />
            ))}
          </button>

          {/* Selection Checkbox */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleChecked(pageNumber)
            }}
            aria-label={
              isSelected
                ? `ยกเลิกการเลือกหน้า ${pageNumber}`
                : `เลือกหน้า ${pageNumber} สำหรับวางลายเซ็น`
            }
            aria-pressed={isSelected}
            className={`absolute -top-1.5 -left-1.5 flex h-6 w-6 items-center justify-center rounded-md border shadow-xs transition-colors ${
              isSelected
                ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                : 'border-slate-300 bg-white text-slate-400 dark:border-slate-600 dark:bg-slate-800'
            }`}
          >
            {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>

          {/* Pin count badge */}
          {pins.length > 0 && (
            <span
              title={`วางลายเซ็นแล้ว ${pins.length} จุด`}
              className="absolute -top-1.5 -right-1.5 inline-flex min-w-[20px] items-center justify-center gap-0.5 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums shadow-xs"
            >
              {pins.length}
            </span>
          )}
        </div>

        <span
          className={`text-[11px] font-semibold tabular-nums ${
            isActive
              ? 'text-teal-800 dark:text-teal-300'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {pageNumber}
        </span>
      </div>
    )
  }

  return (
    <div
      ref={cardRef}
      className={`group relative rounded-xl border p-2 transition-all ${
        isActive
          ? 'border-teal-700 bg-teal-50/60 ring-2 ring-teal-700/20 dark:border-teal-400 dark:bg-teal-950/25 dark:ring-teal-400/20'
          : isSelected
            ? 'border-teal-600/50 bg-slate-50 dark:border-teal-500/40 dark:bg-slate-800/50'
            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
      }`}
    >
      {/* Top Row: Checkbox, Page Number, Pin Badge */}
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onToggleChecked(pageNumber)}
          aria-label={
            isSelected
              ? `ยกเลิกการเลือกหน้า ${pageNumber}`
              : `เลือกหน้า ${pageNumber}`
          }
          aria-pressed={isSelected}
          className="inline-flex min-h-[28px] items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {isSelected ? (
            <CheckSquare
              className="h-4 w-4 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
          ) : (
            <Square
              className="h-4 w-4 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
          )}
          <span className="tabular-nums">หน้า {pageNumber}</span>
        </button>

        {pins.length > 0 && (
          <span
            aria-label={`มีลายเซ็น ${pins.length} จุด`}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 tabular-nums dark:bg-emerald-950/80 dark:text-emerald-300"
          >
            <Pin className="h-2.5 w-2.5" aria-hidden="true" />
            {pins.length}
          </span>
        )}
      </div>

      {/* Thumbnail Canvas Preview */}
      <button
        type="button"
        onClick={() => onSelectPage(pageNumber)}
        aria-label={`ดูหน้า ${pageNumber}`}
        style={{ aspectRatio }}
        className="relative block w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs dark:border-slate-700"
      >
        {!isLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-100 dark:bg-slate-800">
            <div className="h-full w-full animate-pulse bg-slate-200/80 dark:bg-slate-700/60" />
            <span className="absolute text-[11px] font-medium text-slate-500 dark:text-slate-400">
              กำลังโหลด...
            </span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`block h-full w-full object-contain transition-opacity duration-200 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Mini pinned signature previews */}
        {pins.map((pin) => (
          <img
            key={pin.id}
            src={pin.dataUrl}
            alt=""
            aria-hidden="true"
            style={{
              left: `${pin.normX * 100}%`,
              top: `${pin.normY * 100}%`,
              width: `${pin.normW * 100}%`,
              height: `${pin.normH * 100}%`,
            }}
            className="pointer-events-none absolute object-fill"
          />
        ))}
      </button>
    </div>
  )
}
