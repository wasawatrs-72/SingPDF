import { useMemo, useState, type FormEvent } from 'react'
import { CheckSquare, Layers, Search, Square } from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PageDimension, PlacedSignature } from '../types/pdf'
import {
  formatSelectedPagesSummary,
  parsePageRangeInput,
} from '../utils/pageRange'
import { ThumbnailRenderQueue } from '../utils/pdfService'
import { PageThumbnailItem } from './PageThumbnailItem'

interface PageThumbnailsPanelProps {
  pdfDoc: PDFDocumentProxy | null
  docRevision: number
  pageDimensions: PageDimension[]
  currentPage: number
  selectedPages: Set<number>
  placedSignatures: PlacedSignature[]
  onPageChange: (page: number) => void
  onTogglePageSelected: (page: number) => void
  onSelectAll: () => void
  onSelectSkipCover: () => void
  onClearSelection: () => void
  onApplyRangeSelection: (pages: number[]) => void
}

export function PageThumbnailsPanel({
  pdfDoc,
  docRevision,
  pageDimensions,
  currentPage,
  selectedPages,
  placedSignatures,
  onPageChange,
  onTogglePageSelected,
  onSelectAll,
  onSelectSkipCover,
  onClearSelection,
  onApplyRangeSelection,
}: PageThumbnailsPanelProps) {
  const [jumpInput, setJumpInput] = useState('')
  const [rangeInput, setRangeInput] = useState('')
  const [rangeError, setRangeError] = useState<string | null>(null)
  const [jumpError, setJumpError] = useState<string | null>(null)

  const renderQueue = useMemo(() => new ThumbnailRenderQueue(2), [])
  const totalPages = pageDimensions.length

  const pinsByPage = useMemo(() => {
    const map = new Map<number, PlacedSignature[]>()
    for (const pin of placedSignatures) {
      const list = map.get(pin.pageNumber)
      if (list) {
        list.push(pin)
      } else {
        map.set(pin.pageNumber, [pin])
      }
    }
    return map
  }, [placedSignatures])

  const handleJumpSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!totalPages) return
    const num = Number(jumpInput.trim())
    if (!Number.isInteger(num) || num < 1 || num > totalPages) {
      setJumpError(`ระบุเลขหน้า 1–${totalPages}`)
      return
    }
    setJumpError(null)
    onPageChange(num)
  }

  const handleRangeSubmit = (e: FormEvent) => {
    e.preventDefault()
    const result = parsePageRangeInput(rangeInput, totalPages)
    if (result.error) {
      setRangeError(result.error)
      return
    }
    setRangeError(null)
    onApplyRangeSelection(result.pages)
    if (result.pages.length > 0) {
      onPageChange(result.pages[0])
    }
  }

  if (!pdfDoc) {
    return (
      <aside className="hidden w-72 shrink-0 flex-col border-l border-slate-200 bg-white p-4 lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <Layers className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>จัดการหน้าเอกสาร</span>
        </div>
        <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-800/30">
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            ตัวอย่างหน้าเอกสารและเครื่องมือเลือกหลายหน้าจะแสดงที่นี่หลังจากอัปโหลด PDF
          </p>
        </div>
      </aside>
    )
  }

  return (
    <aside className="hidden w-72 shrink-0 flex-col border-l border-slate-200 bg-white lg:flex xl:w-80 dark:border-slate-800 dark:bg-slate-900">
      {/* Header & Navigation Controls */}
      <div className="flex flex-col gap-2.5 border-b border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2 className="text-xs font-bold tracking-wide text-slate-800 uppercase dark:text-slate-100">
              หน้าเอกสาร ({totalPages})
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-teal-800 tabular-nums dark:text-teal-300">
            เลือก {selectedPages.size} หน้า
          </span>
        </div>

        {/* Jump to Page Input */}
        <form onSubmit={handleJumpSubmit} className="flex flex-col gap-1">
          <label htmlFor="desktop-jump-page" className="sr-only">
            กระโดดไปยังเลขหน้า
          </label>
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="desktop-jump-page"
                type="number"
                min={1}
                max={totalPages}
                value={jumpInput}
                onChange={(e) => {
                  setJumpInput(e.target.value)
                  if (jumpError) setJumpError(null)
                }}
                placeholder={`ไปหน้าที่... (1-${totalPages})`}
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-2.5 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
            </div>
            <button
              type="submit"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              ไป
            </button>
          </div>
          {jumpError && (
            <p role="alert" className="text-[11px] font-medium text-red-600 dark:text-red-400">
              {jumpError}
            </p>
          )}
        </form>

        {/* Range Selection Input */}
        <form onSubmit={handleRangeSubmit} className="flex flex-col gap-1">
          <label
            htmlFor="desktop-range-select"
            className="text-[11px] font-medium text-slate-600 dark:text-slate-400"
          >
            เลือกช่วงหน้า (เช่น 1-5, 8, 12-20)
          </label>
          <div className="flex gap-1.5">
            <input
              id="desktop-range-select"
              type="text"
              value={rangeInput}
              onChange={(e) => {
                setRangeInput(e.target.value)
                if (rangeError) setRangeError(null)
              }}
              placeholder="1-5, 8, 12-20"
              className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
            />
            <button
              type="submit"
              className="h-8 shrink-0 rounded-lg bg-slate-800 px-2.5 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-white"
            >
              เลือกช่วง
            </button>
          </div>
          {rangeError && (
            <p role="alert" className="text-[11px] font-medium text-red-600 dark:text-red-400">
              {rangeError}
            </p>
          )}
        </form>

        {/* 1-Click Quick Shortcuts */}
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={onSelectAll}
            className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <CheckSquare className="h-3 w-3 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>ทุกหน้า</span>
          </button>
          <button
            type="button"
            onClick={onSelectSkipCover}
            disabled={totalPages <= 1}
            title="เลือกทุกหน้ายกเว้นหน้าปก (หน้า 2 เป็นต้นไป)"
            className="inline-flex h-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span>เว้นหน้า 1</span>
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            disabled={selectedPages.size === 0}
            className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Square className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span>ล้างเลือก</span>
          </button>
        </div>

        {selectedPages.size > 0 && (
          <p className="truncate rounded-md bg-teal-50 px-2 py-1 text-[11px] font-medium text-teal-800 tabular-nums dark:bg-teal-950/50 dark:text-teal-300">
            ที่เลือก: {formatSelectedPagesSummary(selectedPages)}
          </p>
        )}
      </div>

      {/* Lazy-rendered Thumbnail List */}
      <div className="thin-scrollbar flex-1 space-y-2.5 overflow-y-auto p-3">
        {pageDimensions.map((dim) => (
          <PageThumbnailItem
            key={`${docRevision}-${dim.pageNumber}`}
            pdfDoc={pdfDoc}
            docRevision={docRevision}
            dimension={dim}
            isActive={currentPage === dim.pageNumber}
            isSelected={selectedPages.has(dim.pageNumber)}
            pins={pinsByPage.get(dim.pageNumber) ?? []}
            renderQueue={renderQueue}
            variant="vertical"
            onSelectPage={onPageChange}
            onToggleChecked={onTogglePageSelected}
          />
        ))}
      </div>
    </aside>
  )
}
