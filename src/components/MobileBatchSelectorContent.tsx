import { useState, type FormEvent } from 'react'
import { CheckSquare, Search, Square } from 'lucide-react'
import {
  formatSelectedPagesSummary,
  parsePageRangeInput,
} from '../utils/pageRange'

interface MobileBatchSelectorContentProps {
  totalPages: number
  selectedPages: Set<number>
  onPageChange: (page: number) => void
  onSelectAll: () => void
  onSelectSkipCover: () => void
  onClearSelection: () => void
  onApplyRangeSelection: (pages: number[]) => void
  onClose: () => void
}

export function MobileBatchSelectorContent({
  totalPages,
  selectedPages,
  onPageChange,
  onSelectAll,
  onSelectSkipCover,
  onClearSelection,
  onApplyRangeSelection,
  onClose,
}: MobileBatchSelectorContentProps) {
  const [jumpInput, setJumpInput] = useState('')
  const [rangeInput, setRangeInput] = useState('')
  const [jumpError, setJumpError] = useState<string | null>(null)
  const [rangeError, setRangeError] = useState<string | null>(null)

  const handleJump = (e: FormEvent) => {
    e.preventDefault()
    const num = Number(jumpInput.trim())
    if (!Number.isInteger(num) || num < 1 || num > totalPages) {
      setJumpError(`กรุณาระบุเลขหน้า 1–${totalPages}`)
      return
    }
    setJumpError(null)
    onPageChange(num)
    onClose()
  }

  const handleRange = (e: FormEvent) => {
    e.preventDefault()
    const res = parsePageRangeInput(rangeInput, totalPages)
    if (res.error) {
      setRangeError(res.error)
      return
    }
    setRangeError(null)
    onApplyRangeSelection(res.pages)
    if (res.pages.length > 0) {
      onPageChange(res.pages[0])
    }
    onClose()
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Jump to Page */}
      <form onSubmit={handleJump} className="flex flex-col gap-1.5">
        <label
          htmlFor="mobile-jump-page"
          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          กระโดดไปยังหน้า (ทั้งหมด {totalPages} หน้า)
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="mobile-jump-page"
              type="number"
              min={1}
              max={totalPages}
              value={jumpInput}
              onChange={(e) => {
                setJumpInput(e.target.value)
                if (jumpError) setJumpError(null)
              }}
              placeholder={`เลขหน้า 1-${totalPages}`}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            ไปยังหน้า
          </button>
        </div>
        {jumpError && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {jumpError}
          </p>
        )}
      </form>

      {/* Range Selection */}
      <form onSubmit={handleRange} className="flex flex-col gap-1.5">
        <label
          htmlFor="mobile-range-select"
          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          เลือกช่วงหน้า (เช่น 1-5, 8, 12-20)
        </label>
        <div className="flex gap-2">
          <input
            id="mobile-range-select"
            type="text"
            value={rangeInput}
            onChange={(e) => {
              setRangeInput(e.target.value)
              if (rangeError) setRangeError(null)
            }}
            placeholder="1-5, 8, 12-20"
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="submit"
            className="h-11 shrink-0 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-400 dark:text-slate-950"
          >
            เลือกช่วง
          </button>
        </div>
        {rangeError && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {rangeError}
          </p>
        )}
      </form>

      {/* 1-Click Shortcuts */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          ทางลัดเลือกหน้า
        </span>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              onSelectAll()
              onClose()
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <CheckSquare className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>เลือกทุกหน้า</span>
          </button>
          <button
            type="button"
            disabled={totalPages <= 1}
            onClick={() => {
              onSelectSkipCover()
              onClose()
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <span>เว้นหน้า 1</span>
          </button>
          <button
            type="button"
            disabled={selectedPages.size === 0}
            onClick={() => {
              onClearSelection()
              onClose()
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Square className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>ล้างเลือก</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900 dark:bg-teal-950/50 dark:text-teal-300">
        หน้าที่เลือกตอนนี้ ({selectedPages.size}/{totalPages}):{' '}
        <span className="font-semibold">
          {formatSelectedPagesSummary(selectedPages)}
        </span>
      </div>
    </div>
  )
}
