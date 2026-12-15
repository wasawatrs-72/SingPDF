import { Bookmark, ImagePlus, PenTool } from 'lucide-react'
import type { SignatureAsset, SignatureTab } from '../types/pdf'
import { SignatureDrawTab } from './SignatureDrawTab'
import { SignatureSavedTab } from './SignatureSavedTab'
import { SignatureUploadTab } from './SignatureUploadTab'

interface SignaturePanelContentProps {
  activeTab: SignatureTab
  onTabChange: (tab: SignatureTab) => void
  savedSignatures: SignatureAsset[]
  activeSignatureId: string | null
  onApplyNewSignature: (payload: {
    dataUrl: string
    width: number
    height: number
    source: 'draw' | 'upload'
    label?: string
  }) => void
  onSaveSignatureOnly: (payload: {
    dataUrl: string
    width: number
    height: number
    source: 'draw' | 'upload'
    label?: string
  }) => void
  onSelectSavedSignature: (sig: SignatureAsset) => void
  onRenameSavedSignature: (id: string, nextLabel: string) => void
  onDeleteSavedSignature: (id: string) => void
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void
}

export function SignaturePanelContent({
  activeTab,
  onTabChange,
  savedSignatures,
  activeSignatureId,
  onApplyNewSignature,
  onSaveSignatureOnly,
  onSelectSavedSignature,
  onRenameSavedSignature,
  onDeleteSavedSignature,
  onNotify,
}: SignaturePanelContentProps) {
  const tabs: Array<{
    id: SignatureTab
    label: string
    icon: typeof PenTool
    badge?: number
  }> = [
    { id: 'draw', label: 'วาด', icon: PenTool },
    { id: 'upload', label: 'อัปโหลด', icon: ImagePlus },
    {
      id: 'saved',
      label: 'คลัง',
      icon: Bookmark,
      badge: savedSignatures.length,
    },
  ]

  return (
    <div className="flex h-full flex-col">
      {/* Tab Switcher */}
      <div
        role="tablist"
        aria-label="เครื่องมือจัดการลายเซ็น"
        className="grid grid-cols-3 gap-1 border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/60"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                selected
                  ? 'bg-white text-teal-800 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700'
                  : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 tabular-nums dark:bg-slate-700 dark:text-slate-200">
                  {tab.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Body */}
      <div className="thin-scrollbar flex-1 overflow-y-auto p-3.5">
        {activeTab === 'draw' && (
          <SignatureDrawTab
            onApplySignature={onApplyNewSignature}
            onNotify={onNotify}
          />
        )}
        {activeTab === 'upload' && (
          <SignatureUploadTab
            onApplySignature={onApplyNewSignature}
            onSaveOnly={onSaveSignatureOnly}
            onNotify={onNotify}
          />
        )}
        {activeTab === 'saved' && (
          <SignatureSavedTab
            signatures={savedSignatures}
            activeSignatureId={activeSignatureId}
            onSelectSignature={onSelectSavedSignature}
            onRenameSignature={onRenameSavedSignature}
            onDeleteSignature={onDeleteSavedSignature}
          />
        )}
      </div>
    </div>
  )
}
