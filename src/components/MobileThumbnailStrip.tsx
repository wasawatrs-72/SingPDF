import { useMemo } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PageDimension, PlacedSignature } from '../types/pdf'
import { ThumbnailRenderQueue } from '../utils/pdfService'
import { PageThumbnailItem } from './PageThumbnailItem'

interface MobileThumbnailStripProps {
  pdfDoc: PDFDocumentProxy | null
  docRevision: number
  pageDimensions: PageDimension[]
  currentPage: number
  selectedPages: Set<number>
  placedSignatures: PlacedSignature[]
  onPageChange: (page: number) => void
  onTogglePageSelected: (page: number) => void
}

export function MobileThumbnailStrip({
  pdfDoc,
  docRevision,
  pageDimensions,
  currentPage,
  selectedPages,
  placedSignatures,
  onPageChange,
  onTogglePageSelected,
}: MobileThumbnailStripProps) {
  const renderQueue = useMemo(() => new ThumbnailRenderQueue(2), [])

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

  if (!pdfDoc) return null

  return (
    <section
      aria-label="แถบหน้าเอกสาร"
      className="z-20 shrink-0 border-t border-slate-200 bg-slate-50 px-2.5 py-2 lg:hidden dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="thin-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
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
            variant="horizontal"
            onSelectPage={onPageChange}
            onToggleChecked={onTogglePageSelected}
          />
        ))}
      </div>
    </section>
  )
}
