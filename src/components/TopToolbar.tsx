import { useRef, type ChangeEvent } from 'react'
import {
  Download,
  FileText,
  FileUp,
  Maximize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  RefreshCw,
  Sun,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type { ThemeMode } from '../types/pdf'

interface TopToolbarProps {
  fileName: string | null
  totalPages: number
  currentPage: number
  zoom: number
  isFitWidth: boolean
  canUndo: boolean
  placedCount: number
  isExporting: boolean
  theme: ThemeMode
  isLeftSidebarOpen: boolean
  isRightSidebarOpen: boolean
  onUploadPdf: (file: File) => void
  onZoomIn: () => void
  onZoomOut: () => void
  onFitWidth: () => void
  onUndo: () => void
  onClearAllPins: () => void
  onToggleTheme: () => void
  onToggleLeftSidebar: () => void
  onToggleRightSidebar: () => void
  onExportPdf: () => void
}

export function TopToolbar({
  fileName,
  totalPages,
  currentPage,
  zoom,
  isFitWidth,
  canUndo,
  placedCount,
  isExporting,
  theme,
  isLeftSidebarOpen,
  isRightSidebarOpen,
  onUploadPdf,
  onZoomIn,
  onZoomOut,
  onFitWidth,
  onUndo,
  onClearAllPins,
  onToggleTheme,
  onToggleLeftSidebar,
  onToggleRightSidebar,
  onExportPdf,
}: TopToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const hasDoc = totalPages > 0

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      onUploadPdf(file)
    }
    e.target.value = ''
  }

  return (
    <header className="z-30 shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        {/* Brand & File Info */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleLeftSidebar}
            aria-expanded={isLeftSidebarOpen}
            aria-label={
              isLeftSidebarOpen ? 'ซ่อนแผงลายเซ็นด้านซ้าย' : 'แสดงแผงลายเซ็นด้านซ้าย'
            }
            title={isLeftSidebarOpen ? 'ซ่อนแผงลายเซ็น' : 'แสดงแผงลายเซ็น'}
            className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors lg:inline-flex ${
              isLeftSidebarOpen
                ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                : 'border-teal-700/40 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-400/40 dark:bg-teal-950/60 dark:text-teal-300'
            }`}
          >
            {isLeftSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950">
            <PenTool className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-slate-100">
                PDF Batch Signer
              </h1>
              <span className="hidden rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800 xl:inline-flex dark:border-teal-800/70 dark:bg-teal-950/60 dark:text-teal-300">
                100% ในเบราว์เซอร์
              </span>
            </div>
            {hasDoc && fileName ? (
              <p className="flex items-center gap-1.5 truncate text-xs text-slate-600 tabular-nums dark:text-slate-400">
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-[140px] truncate sm:max-w-[220px]">
                  {fileName}
                </span>
                <span aria-hidden="true">•</span>
                <span>
                  หน้า {currentPage}/{totalPages}
                </span>
              </p>
            ) : (
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                เซ็นเอกสาร PDF หลายหน้า ไม่อัปโหลดไฟล์ขึ้นเซิร์ฟเวอร์
              </p>
            )}
          </div>
        </div>

        {/* Center Controls: Zoom & History (Desktop / Tablet inline) */}
        <div className="order-3 flex w-full items-center justify-between gap-1.5 border-t border-slate-100 pt-2 md:order-2 md:w-auto md:border-t-0 md:pt-0 dark:border-slate-800">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={onZoomOut}
              disabled={!hasDoc || zoom <= 0.35}
              aria-label="ย่อขนาดหน้ากระดาษ"
              title="ย่อ (Zoom Out)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[3.25rem] text-center text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              disabled={!hasDoc || zoom >= 2.5}
              aria-label="ขยายขนาดหน้ากระดาษ"
              title="ขยาย (Zoom In)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onFitWidth}
              disabled={!hasDoc}
              aria-label="ปรับขนาดให้พอดีความกว้างหน้าจอ"
              title="พอดีความกว้าง (Fit Width)"
              className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isFitWidth
                  ? 'bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950'
                  : 'text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">พอดีกว้าง</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="ย้อนกลับ (Undo)"
              title="ย้อนกลับ (Ctrl+Z)"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              onClick={onClearAllPins}
              disabled={placedCount === 0}
              aria-label="ล้างหมุดลายเซ็นทั้งหมด"
              title="ล้างหมุดทั้งหมด"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-red-600 transition-colors hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-red-400 dark:hover:border-red-900 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xl:inline">ล้างหมุด</span>
              {placedCount > 0 && (
                <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700 tabular-nums dark:bg-red-950 dark:text-red-300">
                  {placedCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Right Actions: Upload, Theme, Export */}
        <div className="order-2 flex items-center gap-1.5 md:order-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 sm:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <FileUp className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="hidden sm:inline">
              {hasDoc ? 'เปลี่ยน PDF' : 'อัปโหลด PDF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'
            }
            title={theme === 'dark' ? 'โหมดสว่าง (Light)' : 'โหมดมืด (Dark)'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            disabled={!hasDoc || placedCount === 0 || isExporting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 sm:px-3.5 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
          >
            {isExporting ? (
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isExporting ? 'กำลังส่งออก...' : 'Export PDF'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleRightSidebar}
            aria-expanded={isRightSidebarOpen}
            aria-label={
              isRightSidebarOpen ? 'ซ่อนแถบหน้าด้านขวา' : 'แสดงแถบหน้าด้านขวา'
            }
            title={isRightSidebarOpen ? 'ซ่อนแถบหน้า' : 'แสดงแถบหน้า'}
            className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors lg:inline-flex ${
              isRightSidebarOpen
                ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                : 'border-teal-700/40 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-400/40 dark:bg-teal-950/60 dark:text-teal-300'
            }`}
          >
            {isRightSidebarOpen ? (
              <PanelRightClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
