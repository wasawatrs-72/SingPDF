import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { MobileBatchSelectorContent } from './components/MobileBatchSelectorContent'
import { MobileBottomSheet } from './components/MobileBottomSheet'
import { MobileThumbnailStrip } from './components/MobileThumbnailStrip'
import { PageThumbnailsPanel } from './components/PageThumbnailsPanel'
import { PdfWorkspace } from './components/PdfWorkspace'
import { SignaturePanelContent } from './components/SignaturePanelContent'
import { ToastContainer } from './components/ToastContainer'
import { TopToolbar } from './components/TopToolbar'
import type {
  ActiveSignatureBox,
  PageDimension,
  PlacedSignature,
  SignatureAsset,
  SignatureTab,
  ThemeMode,
  ToastMessage,
} from './types/pdf'
import {
  adaptBoxToPageAspect,
  createInitialSignatureBox,
} from './utils/coordinates'
import { downloadBlob } from './utils/imageProcessing'
import { exportSignedPdf } from './utils/pdfExport'
import {
  createSamplePdfBytes,
  extractPageDimensions,
  loadPdfDocument,
} from './utils/pdfService'
import {
  loadSavedSignatures,
  loadThemePreference,
  persistSavedSignatures,
  persistThemePreference,
} from './utils/storage'

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference())
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  // PDF document state
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
  const [originalPdfBytes, setOriginalPdfBytes] = useState<Uint8Array | null>(
    null,
  )
  const [fileName, setFileName] = useState<string | null>(null)
  const [docRevision, setDocRevision] = useState(0)
  const [pageDimensions, setPageDimensions] = useState<PageDimension[]>([])
  const [currentPage, setCurrentPage] = useState(1)

  // Viewport & zoom state
  const [zoom, setZoom] = useState(1)
  const [isFitWidth, setIsFitWidth] = useState(true)
  const [workspaceWidth, setWorkspaceWidth] = useState(0)

  // Signature manager state
  const [signatureTab, setSignatureTab] = useState<SignatureTab>('draw')
  const [savedSignatures, setSavedSignatures] = useState<SignatureAsset[]>(() =>
    loadSavedSignatures(),
  )
  const [activeBox, setActiveBox] = useState<ActiveSignatureBox | null>(null)
  const [pendingAsset, setPendingAsset] = useState<SignatureAsset | null>(null)

  // Batch selection & placed signatures
  const [selectedPages, setSelectedPages] = useState<Set<number>>(
    () => new Set(),
  )
  const [placedSignatures, setPlacedSignatures] = useState<PlacedSignature[]>(
    [],
  )
  const [undoHistory, setUndoHistory] = useState<PlacedSignature[][]>([])
  const [isExporting, setIsExporting] = useState(false)

  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true)
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true)

  // Mobile/Tablet drawers
  const [isMobileSignSheetOpen, setIsMobileSignSheetOpen] = useState(false)
  const [isMobileBatchSheetOpen, setIsMobileBatchSheetOpen] = useState(false)

  const pdfDocRef = useRef<PDFDocumentProxy | null>(null)

  const notify = useCallback(
    (type: ToastMessage['type'], message: string) => {
      const id = makeId('toast')
      setToasts((prev) => [...prev.slice(-3), { id, type, message }])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id))
      }, 4000)
    },
    [],
  )

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    persistThemePreference(theme)
  }, [theme])

  // Cleanup PDF.js document on unmount
  useEffect(() => {
    return () => {
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup()
        pdfDocRef.current = null
      }
    }
  }, [])

  // Compute Fit Width zoom automatically when active
  const currentDim = pageDimensions[currentPage - 1]
  const effectiveZoom = useMemo(() => {
    if (!isFitWidth || !currentDim || workspaceWidth <= 0) {
      return zoom
    }
    const horizontalPadding = workspaceWidth < 640 ? 32 : 64
    const available = Math.max(200, workspaceWidth - horizontalPadding)
    const computed = available / Math.max(1, currentDim.width)
    return Math.min(2.2, Math.max(0.35, Math.round(computed * 100) / 100))
  }, [isFitWidth, currentDim, workspaceWidth, zoom])

  const openPdfFromBytes = useCallback(
    async (bytes: Uint8Array, name: string) => {
      try {
        const nextDoc = await loadPdfDocument(bytes)
        const dims = await extractPageDimensions(nextDoc)

        if (pdfDocRef.current) {
          void pdfDocRef.current.cleanup()
        }
        pdfDocRef.current = nextDoc

        setPdfDoc(nextDoc)
        setOriginalPdfBytes(bytes)
        setFileName(name)
        setPageDimensions(dims)
        setCurrentPage(1)
        setPlacedSignatures([])
        setUndoHistory([])
        setSelectedPages(new Set())
        setIsFitWidth(true)
        setDocRevision((prev) => prev + 1)

        const firstDim = dims[0]
        if (firstDim && pendingAsset) {
          setActiveBox(
            createInitialSignatureBox({
              signatureId: pendingAsset.id,
              dataUrl: pendingAsset.dataUrl,
              naturalWidth: pendingAsset.width,
              naturalHeight: pendingAsset.height,
              pageWidth: firstDim.width,
              pageHeight: firstDim.height,
            }),
          )
          setPendingAsset(null)
        } else if (firstDim && activeBox) {
          setActiveBox((prev) =>
            prev
              ? adaptBoxToPageAspect(prev, firstDim.width, firstDim.height)
              : null,
          )
        }

        notify('success', `เปิดไฟล์ "${name}" (${dims.length} หน้า) สำเร็จ`)
      } catch (err) {
        notify(
          'error',
          err instanceof Error
            ? `ไม่สามารถเปิดไฟล์ PDF ได้: ${err.message}`
            : 'ไม่สามารถเปิดไฟล์ PDF ได้ (ไฟล์อาจเสียหายหรือมีการเข้ารหัส)',
        )
      }
    },
    [activeBox, notify, pendingAsset],
  )

  const handleUploadPdf = useCallback(
    (file: File) => {
      if (
        file.type !== 'application/pdf' &&
        !file.name.toLowerCase().endsWith('.pdf')
      ) {
        notify('error', 'กรุณาเลือกไฟล์นามสกุล .pdf เท่านั้น')
        return
      }
      void file
        .arrayBuffer()
        .then((buf) => openPdfFromBytes(new Uint8Array(buf), file.name))
        .catch(() => notify('error', 'ไม่สามารถอ่านไฟล์ PDF ได้'))
    },
    [notify, openPdfFromBytes],
  )

  const handleLoadSamplePdf = useCallback(() => {
    void createSamplePdfBytes()
      .then((bytes) => openPdfFromBytes(bytes, 'sample-agreement-5pages.pdf'))
      .catch(() => notify('error', 'ไม่สามารถสร้างไฟล์ PDF ตัวอย่างได้'))
  }, [notify, openPdfFromBytes])

  const saveOrReuseSignatureAsset = useCallback(
    (payload: {
      dataUrl: string
      width: number
      height: number
      source: 'draw' | 'upload'
      label?: string
    }): SignatureAsset => {
      const customName = payload.label?.trim()
      const existing = savedSignatures.find(
        (item) => item.dataUrl === payload.dataUrl,
      )
      if (existing) {
        if (customName && customName !== existing.label) {
          const updated = savedSignatures.map((item) =>
            item.id === existing.id ? { ...item, label: customName } : item,
          )
          setSavedSignatures(updated)
          persistSavedSignatures(updated)
          return { ...existing, label: customName }
        }
        return existing
      }

      const countOfType =
        savedSignatures.filter((s) => s.source === payload.source).length + 1
      const newAsset: SignatureAsset = {
        id: makeId('sig'),
        dataUrl: payload.dataUrl,
        width: payload.width,
        height: payload.height,
        source: payload.source,
        createdAt: Date.now(),
        label:
          customName ||
          (payload.source === 'draw'
            ? `ลายเซ็นวาด #${countOfType}`
            : `ลายเซ็นรูป #${countOfType}`),
      }

      const nextList = [newAsset, ...savedSignatures]
      setSavedSignatures(nextList)
      const persisted = persistSavedSignatures(nextList)
      if (!persisted.ok && persisted.error) {
        notify('info', persisted.error)
      }
      return newAsset
    },
    [notify, savedSignatures],
  )

  const activateSignatureAsset = useCallback(
    (asset: SignatureAsset) => {
      if (!pdfDoc || !currentDim) {
        setPendingAsset(asset)
        setIsMobileSignSheetOpen(false)
        notify(
          'info',
          'บันทึกลายเซ็นไว้ในคลังแล้ว — อัปโหลดเอกสาร PDF เพื่อวางลงหน้ากระดาษ',
        )
        return
      }

      setActiveBox(
        createInitialSignatureBox({
          signatureId: asset.id,
          dataUrl: asset.dataUrl,
          naturalWidth: asset.width,
          naturalHeight: asset.height,
          pageWidth: currentDim.width,
          pageHeight: currentDim.height,
        }),
      )
      setIsMobileSignSheetOpen(false)
      notify('info', 'วางลายเซ็นลงหน้าเอกสารแล้ว ลากย้ายหรือดึงมุมเพื่อปรับขนาดได้เลย')
    },
    [currentDim, notify, pdfDoc],
  )

  const handleApplyNewSignature = useCallback(
    (payload: {
      dataUrl: string
      width: number
      height: number
      source: 'draw' | 'upload'
      label?: string
    }) => {
      const asset = saveOrReuseSignatureAsset(payload)
      activateSignatureAsset(asset)
    },
    [activateSignatureAsset, saveOrReuseSignatureAsset],
  )

  const handleSaveSignatureOnly = useCallback(
    (payload: {
      dataUrl: string
      width: number
      height: number
      source: 'draw' | 'upload'
      label?: string
    }) => {
      const existed = savedSignatures.some((s) => s.dataUrl === payload.dataUrl)
      saveOrReuseSignatureAsset(payload)
      notify(
        'success',
        existed
          ? 'อัปเดตข้อมูลลายเซ็นในคลังแล้ว'
          : 'บันทึกลายเซ็นลงคลัง (Local Storage) เรียบร้อย',
      )
    },
    [notify, saveOrReuseSignatureAsset, savedSignatures],
  )

  const handleRenameSavedSignature = useCallback(
    (id: string, nextLabel: string) => {
      const trimmed = nextLabel.trim()
      if (!trimmed) return
      const next = savedSignatures.map((s) =>
        s.id === id ? { ...s, label: trimmed } : s,
      )
      setSavedSignatures(next)
      persistSavedSignatures(next)
      notify('success', `เปลี่ยนชื่อลายเซ็นเป็น "${trimmed}" แล้ว`)
    },
    [notify, savedSignatures],
  )

  const handleDeleteSavedSignature = useCallback(
    (id: string) => {
      const next = savedSignatures.filter((s) => s.id !== id)
      setSavedSignatures(next)
      persistSavedSignatures(next)
      notify('info', 'ลบลายเซ็นออกจากคลังแล้ว')
    },
    [notify, savedSignatures],
  )

  const handlePageChange = useCallback(
    (nextPage: number) => {
      if (!pdfDoc) return
      const bounded = Math.min(Math.max(1, nextPage), pdfDoc.numPages)
      setCurrentPage(bounded)
      const nextDim = pageDimensions[bounded - 1]
      if (nextDim) {
        setActiveBox((prev) =>
          prev
            ? adaptBoxToPageAspect(prev, nextDim.width, nextDim.height)
            : null,
        )
      }
    },
    [pageDimensions, pdfDoc],
  )

  const commitPlacements = useCallback(
    (updater: (prev: PlacedSignature[]) => PlacedSignature[]) => {
      setPlacedSignatures((prev) => {
        const next = updater(prev)
        if (next === prev) return prev
        setUndoHistory((hist) => [...hist.slice(-49), prev])
        return next
      })
    },
    [],
  )

  const handlePinHere = useCallback(() => {
    if (!activeBox || !pdfDoc) return
    const newPin: PlacedSignature = {
      id: makeId('pin'),
      pageNumber: currentPage,
      signatureId: activeBox.signatureId,
      dataUrl: activeBox.dataUrl,
      normX: activeBox.normX,
      normY: activeBox.normY,
      normW: activeBox.normW,
      normH: activeBox.normH,
      createdAt: Date.now(),
    }
    commitPlacements((prev) => [...prev, newPin])
    notify('success', `ปักหมุดลายเซ็นบนหน้า ${currentPage} แล้ว`)
  }, [activeBox, commitPlacements, currentPage, notify, pdfDoc])

  const handleApplyToSelectedPages = useCallback(() => {
    if (!activeBox || !pdfDoc || selectedPages.size === 0) return

    const sortedTargets = Array.from(selectedPages).sort((a, b) => a - b)
    const createdAt = Date.now()
    const batchPins: PlacedSignature[] = []

    for (const pageNum of sortedTargets) {
      const dim = pageDimensions[pageNum - 1]
      const adapted = dim
        ? adaptBoxToPageAspect(activeBox, dim.width, dim.height)
        : activeBox
      batchPins.push({
        id: makeId('pin'),
        pageNumber: pageNum,
        signatureId: activeBox.signatureId,
        dataUrl: activeBox.dataUrl,
        normX: adapted.normX,
        normY: adapted.normY,
        normW: adapted.normW,
        normH: adapted.normH,
        createdAt,
      })
    }

    commitPlacements((prev) => [...prev, ...batchPins])
    notify(
      'success',
      `วางลายเซ็นลงบน ${batchPins.length} หน้าที่เลือกเรียบร้อย`,
    )
  }, [
    activeBox,
    commitPlacements,
    notify,
    pageDimensions,
    pdfDoc,
    selectedPages,
  ])

  const handleDeletePin = useCallback(
    (pinId: string) => {
      commitPlacements((prev) => prev.filter((item) => item.id !== pinId))
      notify('info', 'ลบหมุดลายเซ็นจุดที่เลือกแล้ว')
    },
    [commitPlacements, notify],
  )

  const handleClearAllPins = useCallback(() => {
    if (placedSignatures.length === 0) return
    commitPlacements(() => [])
    notify('info', 'ล้างหมุดลายเซ็นทั้งหมดแล้ว (กด Undo เพื่อกู้คืนได้)')
  }, [commitPlacements, notify, placedSignatures.length])

  const handleUndo = useCallback(() => {
    setUndoHistory((hist) => {
      if (hist.length === 0) return hist
      const previous = hist[hist.length - 1]
      setPlacedSignatures(previous)
      notify('info', 'ย้อนกลับ (Undo) เรียบร้อย')
      return hist.slice(0, -1)
    })
  }, [notify])

  // Global keyboard shortcut for Undo (Ctrl+Z / Cmd+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (undoHistory.length > 0) {
          e.preventDefault()
          handleUndo()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, undoHistory.length])

  // Page selection helpers
  const handleTogglePageSelected = useCallback((pageNum: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev)
      if (next.has(pageNum)) {
        next.delete(pageNum)
      } else {
        next.add(pageNum)
      }
      return next
    })
  }, [])

  const handleSelectAll = useCallback(() => {
    if (!pdfDoc) return
    const all = new Set<number>()
    for (let i = 1; i <= pdfDoc.numPages; i += 1) {
      all.add(i)
    }
    setSelectedPages(all)
    notify('info', `เลือกครบทั้ง ${pdfDoc.numPages} หน้าแล้ว`)
  }, [notify, pdfDoc])

  const handleSelectSkipCover = useCallback(() => {
    if (!pdfDoc || pdfDoc.numPages <= 1) return
    const pages = new Set<number>()
    for (let i = 2; i <= pdfDoc.numPages; i += 1) {
      pages.add(i)
    }
    setSelectedPages(pages)
    notify('info', `เลือกหน้า 2–${pdfDoc.numPages} (ยกเว้นหน้า 1) แล้ว`)
  }, [notify, pdfDoc])

  const handleClearSelection = useCallback(() => {
    setSelectedPages(new Set())
  }, [])

  const handleApplyRangeSelection = useCallback(
    (pages: number[]) => {
      setSelectedPages(new Set(pages))
      notify('success', `เลือก ${pages.length} หน้าตามช่วงที่ระบุแล้ว`)
    },
    [notify],
  )

  const handleZoomIn = useCallback(() => {
    setIsFitWidth(false)
    setZoom(() => Math.min(2.5, Math.round((effectiveZoom + 0.15) * 100) / 100))
  }, [effectiveZoom])

  const handleZoomOut = useCallback(() => {
    setIsFitWidth(false)
    setZoom(() => Math.max(0.35, Math.round((effectiveZoom - 0.15) * 100) / 100))
  }, [effectiveZoom])

  const handleFitWidth = useCallback(() => {
    setIsFitWidth(true)
  }, [])

  const handleExportPdf = useCallback(async () => {
    if (!originalPdfBytes || placedSignatures.length === 0) return
    setIsExporting(true)
    try {
      const signedBytes = await exportSignedPdf({
        originalPdfBytes,
        placements: placedSignatures,
      })
      const buffer = signedBytes.buffer.slice(
        signedBytes.byteOffset,
        signedBytes.byteOffset + signedBytes.byteLength,
      ) as ArrayBuffer
      const blob = new Blob([buffer], { type: 'application/pdf' })
      const baseName = fileName
        ? fileName.replace(/\.pdf$/i, '')
        : 'document'
      downloadBlob(blob, `${baseName}-signed.pdf`)
      notify(
        'success',
        `ส่งออกไฟล์ "${baseName}-signed.pdf" (${placedSignatures.length} ลายเซ็น) สำเร็จ!`,
      )
    } catch (err) {
      notify(
        'error',
        err instanceof Error
          ? `ส่งออก PDF ไม่สำเร็จ: ${err.message}`
          : 'เกิดข้อผิดพลาดระหว่างสร้างไฟล์ PDF',
      )
    } finally {
      setIsExporting(false)
    }
  }, [fileName, notify, originalPdfBytes, placedSignatures])

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopToolbar
        fileName={fileName}
        totalPages={pageDimensions.length}
        currentPage={currentPage}
        zoom={effectiveZoom}
        isFitWidth={isFitWidth}
        canUndo={undoHistory.length > 0}
        placedCount={placedSignatures.length}
        isExporting={isExporting}
        theme={theme}
        isLeftSidebarOpen={isLeftSidebarOpen}
        isRightSidebarOpen={isRightSidebarOpen}
        onUploadPdf={handleUploadPdf}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitWidth={handleFitWidth}
        onUndo={handleUndo}
        onClearAllPins={handleClearAllPins}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onToggleLeftSidebar={() => setIsLeftSidebarOpen((prev) => !prev)}
        onToggleRightSidebar={() => setIsRightSidebarOpen((prev) => !prev)}
        onExportPdf={() => void handleExportPdf()}
      />

      {/* Main 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Sidebar: Signature Studio */}
        {isLeftSidebarOpen && (
          <aside
            aria-label="แผงจัดการลายเซ็น"
            className="hidden w-80 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900"
          >
            <SignaturePanelContent
              activeTab={signatureTab}
              onTabChange={setSignatureTab}
              savedSignatures={savedSignatures}
              activeSignatureId={activeBox?.signatureId ?? null}
              onApplyNewSignature={handleApplyNewSignature}
              onSaveSignatureOnly={handleSaveSignatureOnly}
              onSelectSavedSignature={activateSignatureAsset}
              onRenameSavedSignature={handleRenameSavedSignature}
              onDeleteSavedSignature={handleDeleteSavedSignature}
              onNotify={notify}
            />
          </aside>
        )}

        {/* Center Workspace */}
        <PdfWorkspace
          pdfDoc={pdfDoc}
          pageDimensions={pageDimensions}
          currentPage={currentPage}
          zoom={effectiveZoom}
          activeBox={activeBox}
          placedSignatures={placedSignatures}
          selectedPages={selectedPages}
          onPageChange={handlePageChange}
          onUploadPdf={handleUploadPdf}
          onLoadSamplePdf={handleLoadSamplePdf}
          onContainerWidthChange={setWorkspaceWidth}
          onActiveBoxChange={setActiveBox}
          onDismissActiveBox={() => setActiveBox(null)}
          onPinHere={handlePinHere}
          onApplyToSelectedPages={handleApplyToSelectedPages}
          onDeletePin={handleDeletePin}
          onOpenMobileSignatureSheet={() => setIsMobileSignSheetOpen(true)}
          onOpenMobileBatchModal={() => setIsMobileBatchSheetOpen(true)}
        />

        {/* Desktop Right Sidebar: Canva-style Page Thumbnails */}
        {isRightSidebarOpen && (
          <PageThumbnailsPanel
            pdfDoc={pdfDoc}
            docRevision={docRevision}
            pageDimensions={pageDimensions}
            currentPage={currentPage}
            selectedPages={selectedPages}
            placedSignatures={placedSignatures}
            onPageChange={handlePageChange}
            onTogglePageSelected={handleTogglePageSelected}
            onSelectAll={handleSelectAll}
            onSelectSkipCover={handleSelectSkipCover}
            onClearSelection={handleClearSelection}
            onApplyRangeSelection={handleApplyRangeSelection}
          />
        )}
      </div>

      {/* Tablet & Mobile Horizontal Bottom Thumbnail Strip */}
      <MobileThumbnailStrip
        pdfDoc={pdfDoc}
        docRevision={docRevision}
        pageDimensions={pageDimensions}
        currentPage={currentPage}
        selectedPages={selectedPages}
        placedSignatures={placedSignatures}
        onPageChange={handlePageChange}
        onTogglePageSelected={handleTogglePageSelected}
      />

      {/* Tablet & Mobile Signature Bottom Sheet */}
      <MobileBottomSheet
        isOpen={isMobileSignSheetOpen}
        title="จัดการและวาดลายเซ็น"
        onClose={() => setIsMobileSignSheetOpen(false)}
      >
        <SignaturePanelContent
          activeTab={signatureTab}
          onTabChange={setSignatureTab}
          savedSignatures={savedSignatures}
          activeSignatureId={activeBox?.signatureId ?? null}
          onApplyNewSignature={handleApplyNewSignature}
          onSaveSignatureOnly={handleSaveSignatureOnly}
          onSelectSavedSignature={activateSignatureAsset}
          onRenameSavedSignature={handleRenameSavedSignature}
          onDeleteSavedSignature={handleDeleteSavedSignature}
          onNotify={notify}
        />
      </MobileBottomSheet>

      {/* Tablet & Mobile Batch Page Selector Bottom Sheet */}
      <MobileBottomSheet
        isOpen={isMobileBatchSheetOpen}
        title="เลือกหน้าและช่วงหน้าเอกสาร"
        onClose={() => setIsMobileBatchSheetOpen(false)}
      >
        <MobileBatchSelectorContent
          totalPages={pageDimensions.length}
          selectedPages={selectedPages}
          onPageChange={handlePageChange}
          onSelectAll={handleSelectAll}
          onSelectSkipCover={handleSelectSkipCover}
          onClearSelection={handleClearSelection}
          onApplyRangeSelection={handleApplyRangeSelection}
          onClose={() => setIsMobileBatchSheetOpen(false)}
        />
      </MobileBottomSheet>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
