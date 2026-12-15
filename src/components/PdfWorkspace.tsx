import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react'
import {
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileUp,
  Layers,
  Minus,
  PenTool,
  Pin,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type {
  ActiveSignatureBox,
  PageDimension,
  PlacedSignature,
} from '../types/pdf'
import {
  RenderingCancelledException,
  startPdfPageRender,
} from '../utils/pdfService'
import {
  MAX_NORM_SIZE,
  MIN_NORM_SIZE,
  clampNormalizedRect,
} from '../utils/coordinates'
import { SignatureOverlay } from './SignatureOverlay'

interface PdfWorkspaceProps {
  pdfDoc: PDFDocumentProxy | null
  pageDimensions: PageDimension[]
  currentPage: number
  zoom: number
  activeBox: ActiveSignatureBox | null
  placedSignatures: PlacedSignature[]
  selectedPages: Set<number>
  onPageChange: (page: number) => void
  onUploadPdf: (file: File) => void
  onLoadSamplePdf: () => void
  onContainerWidthChange: (width: number) => void
  onActiveBoxChange: (next: ActiveSignatureBox) => void
  onDismissActiveBox: () => void
  onPinHere: () => void
  onApplyToSelectedPages: () => void
  onDeletePin: (pinId: string) => void
  onOpenMobileSignatureSheet: () => void
  onOpenMobileBatchModal: () => void
}

export function PdfWorkspace({
  pdfDoc,
  pageDimensions,
  currentPage,
  zoom,
  activeBox,
  placedSignatures,
  selectedPages,
  onPageChange,
  onUploadPdf,
  onLoadSamplePdf,
  onContainerWidthChange,
  onActiveBoxChange,
  onDismissActiveBox,
  onPinHere,
  onApplyToSelectedPages,
  onDeletePin,
  onOpenMobileSignatureSheet,
  onOpenMobileBatchModal,
}: PdfWorkspaceProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const emptyInputRef = useRef<HTMLInputElement>(null)

  const [isDraggingPdf, setIsDraggingPdf] = useState(false)
  const [isRenderingPage, setIsRenderingPage] = useState(false)
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null)

  const currentDim = pageDimensions[currentPage - 1]
  const pageWidthPx = currentDim ? currentDim.width * zoom : 0
  const pageHeightPx = currentDim ? currentDim.height * zoom : 0

  const currentPagePins = placedSignatures.filter(
    (p) => p.pageNumber === currentPage,
  )

  useEffect(() => {
    setSelectedPinId(null)
  }, [currentPage, pdfDoc])

  // Track available container width for Fit Width calculation
  useEffect(() => {
    const el = scrollAreaRef.current
    if (!el) return

    const reportWidth = () => {
      onContainerWidthChange(el.clientWidth)
    }
    reportWidth()

    const observer = new ResizeObserver(reportWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [onContainerWidthChange])

  // Render active PDF page onto HiDPI canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!pdfDoc || !canvas || currentPage < 1 || currentPage > pdfDoc.numPages) {
      return
    }

    setIsRenderingPage(true)
    const renderHandle = startPdfPageRender({
      pdfDoc,
      pageNumber: currentPage,
      canvas,
      scale: zoom,
      maxPixelRatio: 2,
    })

    renderHandle.promise
      .catch((err: unknown) => {
        if (err instanceof RenderingCancelledException) return
        console.error('Failed to render page:', err)
      })
      .finally(() => {
        setIsRenderingPage(false)
      })

    return () => {
      renderHandle.cancel()
    }
  }, [pdfDoc, currentPage, zoom])

  const handleDropPdf = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingPdf(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      onUploadPdf(file)
    }
  }

  const handleEmptyInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onUploadPdf(file)
    e.target.value = ''
  }

  const handleScaleActiveBox = (factor: number) => {
    if (!activeBox || pageWidthPx <= 0 || pageHeightPx <= 0) return
    const pageAspect = pageWidthPx / pageHeightPx
    const imgAspect =
      Math.max(1, activeBox.naturalWidth) / Math.max(1, activeBox.naturalHeight)
    let normW = Math.min(
      MAX_NORM_SIZE,
      Math.max(MIN_NORM_SIZE, activeBox.normW * factor),
    )
    let normH = (normW * pageAspect) / imgAspect
    if (normH > MAX_NORM_SIZE) {
      normH = MAX_NORM_SIZE
      normW = (normH * imgAspect) / pageAspect
    }
    const centerX = activeBox.normX + activeBox.normW / 2
    const centerY = activeBox.normY + activeBox.normH / 2
    const clamped = clampNormalizedRect({
      normX: centerX - normW / 2,
      normY: centerY - normH / 2,
      normW,
      normH,
    })
    onActiveBoxChange({ ...activeBox, ...clamped })
  }

  if (!pdfDoc) {
    return (
      <main
        ref={scrollAreaRef}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDraggingPdf(true)
        }}
        onDragLeave={() => setIsDraggingPdf(false)}
        onDrop={handleDropPdf}
        className="pdf-desk-bg relative flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-8"
      >
        <input
          ref={emptyInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={handleEmptyInputChange}
        />

        <div
          className={`flex w-full max-w-lg flex-col items-center rounded-2xl border-2 border-dashed bg-white/95 p-6 text-center shadow-lg transition-colors sm:p-10 dark:bg-slate-900/95 ${
            isDraggingPdf
              ? 'border-teal-600 bg-teal-50/80 dark:border-teal-400 dark:bg-teal-950/40'
              : 'border-slate-300 dark:border-slate-700'
          }`}
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 ring-1 ring-teal-200 dark:bg-teal-950/70 dark:text-teal-300 dark:ring-teal-800">
            <FileUp className="h-7 w-7" aria-hidden="true" />
          </div>

          <h2 className="text-lg font-bold text-slate-900 sm:text-xl dark:text-slate-100">
            อัปโหลดเอกสาร PDF เพื่อเริ่มเซ็น
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            ลากไฟล์ PDF มาวางที่นี่ หรือเลือกไฟล์จากเครื่องของคุณ
            ไฟล์ทั้งหมดจะประมวลผลในเบราว์เซอร์ 100% ไม่มีการส่งออกไปยังเซิร์ฟเวอร์
          </p>

          <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => emptyInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>เลือกไฟล์ PDF</span>
            </button>

            <button
              type="button"
              onClick={onLoadSamplePdf}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileText className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>สร้าง PDF ตัวอย่าง (5 หน้า)</span>
            </button>
          </div>

          <div className="mt-6 grid w-full grid-cols-3 gap-2 border-t border-slate-100 pt-5 text-left text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                1. สร้างลายเซ็น
              </p>
              <p className="mt-0.5">วาดสดหรืออัปโหลดรูป ลบพื้นขาวอัตโนมัติ</p>
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                2. จัดวางอิสระ
              </p>
              <p className="mt-0.5">ลากย้ายและย่อ-ขยายสัดส่วนแม่นยำ</p>
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                3. เซ็นหลายหน้า
              </p>
              <p className="mt-0.5">วางจุดเดียวหรือทำซ้ำทุกหน้าที่เลือก</p>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
      {/* Contextual Placement Action Bar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur-xs sm:px-4 dark:border-slate-800 dark:bg-slate-900/95">
        {/* Page quick prev/next */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label="หน้าก่อนหน้า"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="px-2 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
            หน้า {currentPage} / {pdfDoc.numPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= pdfDoc.numPages}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="หน้าถัดไป"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Placement Actions when Active Signature Box is loaded */}
        {activeBox ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Single-pointer resize buttons (accessibility alternative to drag) */}
            <div className="hidden items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 sm:flex dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleScaleActiveBox(0.9)}
                aria-label="ลดขนาดกรอบลายเซ็น"
                title="ลดขนาดกรอบลายเซ็น"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="px-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                ขนาดลายเซ็น
              </span>
              <button
                type="button"
                onClick={() => handleScaleActiveBox(1.1)}
                aria-label="ขยายขนาดกรอบลายเซ็น"
                title="ขยายขนาดกรอบลายเซ็น"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onPinHere}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>วางเฉพาะจุดนี้</span>
            </button>

            <button
              type="button"
              onClick={onApplyToSelectedPages}
              disabled={selectedPages.size === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                วางในหน้าที่เลือก ({selectedPages.size})
              </span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
              วาดหรือเลือกลายเซ็นทางซ้ายเพื่อวางลงบนหน้า PDF
            </span>
            <button
              type="button"
              onClick={onOpenMobileSignatureSheet}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white lg:hidden dark:bg-teal-400 dark:text-slate-950"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>สร้าง / เลือกลายเซ็น</span>
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Canvas Desk */}
      <div
        ref={scrollAreaRef}
        onClick={() => setSelectedPinId(null)}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDraggingPdf(true)
        }}
        onDragLeave={() => setIsDraggingPdf(false)}
        onDrop={handleDropPdf}
        className="pdf-desk-bg thin-scrollbar relative flex-1 overflow-auto p-4 sm:p-6 lg:p-8"
      >
        {isDraggingPdf && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-teal-900/25 backdrop-blur-xs">
            <div className="rounded-2xl border-2 border-dashed border-teal-500 bg-white px-8 py-6 text-center shadow-xl dark:bg-slate-900">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                วางไฟล์ PDF เพื่อเปิดเอกสารใหม่
              </p>
            </div>
          </div>
        )}

        <div className="mx-auto flex min-h-full w-fit items-start justify-center">
          <div
            style={{
              width: pageWidthPx > 0 ? `${pageWidthPx}px` : undefined,
              height: pageHeightPx > 0 ? `${pageHeightPx}px` : undefined,
            }}
            className="relative shrink-0 overflow-visible rounded-sm bg-white shadow-xl ring-1 ring-slate-900/10 dark:ring-white/10"
          >
            <canvas
              ref={canvasRef}
              style={{
                width: pageWidthPx > 0 ? `${pageWidthPx}px` : undefined,
                height: pageHeightPx > 0 ? `${pageHeightPx}px` : undefined,
              }}
              className="block rounded-sm"
            />

            {isRenderingPage && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-[1px]">
                <span className="rounded-full bg-slate-900/80 px-3 py-1 text-xs font-medium text-white">
                  กำลังแสดงผลหน้า {currentPage}...
                </span>
              </div>
            )}

            {/* Pinned Signatures on Current Page */}
            {currentPagePins.map((pin, idx) => {
              const isSelected = selectedPinId === pin.id
              return (
                <div
                  key={pin.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`ลายเซ็นที่ปักหมุดจุดที่ ${idx + 1} คลิกเพื่อเลือกหรือลบ`}
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelectedPinId((prev) => (prev === pin.id ? null : pin.id))
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Delete' || e.key === 'Backspace') {
                      e.preventDefault()
                      onDeletePin(pin.id)
                    } else if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedPinId((prev) =>
                        prev === pin.id ? null : pin.id,
                      )
                    }
                  }}
                  style={{
                    left: `${pin.normX * 100}%`,
                    top: `${pin.normY * 100}%`,
                    width: `${pin.normW * 100}%`,
                    height: `${pin.normH * 100}%`,
                  }}
                  className={`group absolute z-10 cursor-pointer rounded-sm transition-all ${
                    isSelected
                      ? 'border-2 border-red-600 bg-red-500/5 ring-2 ring-red-500/20'
                      : 'border border-dashed border-emerald-600/55 hover:border-emerald-700 hover:bg-emerald-500/5'
                  }`}
                >
                  <img
                    src={pin.dataUrl}
                    alt={`ลายเซ็นที่ปักหมุด #${idx + 1}`}
                    draggable={false}
                    className="pointer-events-none h-full w-full object-fill"
                  />

                  {/* Pin badge & Delete button */}
                  <button
                    type="button"
                    aria-label={`ลบลายเซ็นจุดที่ ${idx + 1}`}
                    title="คลิกเพื่อลบหมุดนี้"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeletePin(pin.id)
                      setSelectedPinId(null)
                    }}
                    className={`absolute -top-3 -right-3 inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow-md transition-opacity hover:bg-red-700 ${
                      isSelected
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                    }`}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              )
            })}

            {/* Active Draggable & Resizable Signature Box */}
            {activeBox && pageWidthPx > 0 && pageHeightPx > 0 && (
              <SignatureOverlay
                box={activeBox}
                pageWidthPx={pageWidthPx}
                pageHeightPx={pageHeightPx}
                onChange={onActiveBoxChange}
                onPinHere={onPinHere}
                onDismiss={onDismissActiveBox}
              />
            )}
          </div>
        </div>
      </div>

      {/* Tablet & Mobile Floating Quick Bar above Bottom Strip */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2 lg:hidden dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={onOpenMobileSignatureSheet}
          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-400 dark:text-slate-950"
        >
          <PenTool className="h-4 w-4" aria-hidden="true" />
          <span>{activeBox ? 'เปลี่ยน / วาดลายเซ็น' : 'วาด / เลือกลายเซ็น'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenMobileBatchModal}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <Layers className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>เลือกหลายหน้า ({selectedPages.size})</span>
        </button>
      </div>
    </main>
  )
}
