import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bookmark, Check, Pencil, Trash2, X } from 'lucide-react'
import type { SignatureAsset } from '../types/pdf'

interface SignatureSavedTabProps {
  signatures: SignatureAsset[]
  activeSignatureId: string | null
  onSelectSignature: (sig: SignatureAsset) => void
  onRenameSignature: (id: string, nextLabel: string) => void
  onDeleteSignature: (id: string) => void
}

export function SignatureSavedTab({
  signatures,
  activeSignatureId,
  onSelectSignature,
  onRenameSignature,
  onDeleteSignature,
}: SignatureSavedTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftLabel, setDraftLabel] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editingId])

  const startEditing = (sig: SignatureAsset) => {
    setEditingId(sig.id)
    setDraftLabel(sig.label)
  }

  const cancelEditing = () => {
    setEditingId(null)
    setDraftLabel('')
  }

  const commitEditing = (id: string, e?: FormEvent) => {
    e?.preventDefault()
    const trimmed = draftLabel.trim()
    if (!trimmed) {
      cancelEditing()
      return
    }
    onRenameSignature(id, trimmed)
    setEditingId(null)
    setDraftLabel('')
  }

  if (signatures.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
        <Bookmark
          className="mb-2 h-7 w-7 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          ยังไม่มีลายเซ็นในคลัง
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          เมื่อวาดหรืออัปโหลดลายเซ็นและกดนำไปใช้ ระบบจะบันทึกเก็บไว้ในเครื่องอัตโนมัติ
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        คลิกที่ลายเซ็นเพื่อหยิบไปวางบนเอกสาร หรือกดไอคอนดินสอเพื่อแก้ไขชื่อ (เก็บเฉพาะในเครื่องคุณ)
      </p>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        {signatures.map((sig) => {
          const isActive = sig.id === activeSignatureId
          const isEditing = editingId === sig.id
          const formattedDate = new Date(sig.createdAt).toLocaleDateString(
            'th-TH',
            {
              day: 'numeric',
              month: 'short',
            },
          )

          return (
            <div
              key={sig.id}
              className={`group relative overflow-hidden rounded-xl border transition-all ${
                isActive
                  ? 'border-teal-700 bg-teal-50/40 ring-2 ring-teal-700/20 dark:border-teal-400 dark:bg-teal-950/20 dark:ring-teal-400/20'
                  : 'border-slate-200 bg-white hover:border-teal-600/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/60'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectSignature(sig)}
                className="checkerboard-bg flex h-20 w-full items-center justify-center p-2.5"
                aria-label={`เลือกลายเซ็น ${sig.label}`}
              >
                <img
                  src={sig.dataUrl}
                  alt={sig.label}
                  className="max-h-full max-w-full object-contain"
                />
              </button>

              <div className="border-t border-slate-100 px-2.5 py-2 dark:border-slate-800">
                {isEditing ? (
                  <form
                    onSubmit={(e) => commitEditing(sig.id, e)}
                    className="flex items-center gap-1"
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      maxLength={60}
                      value={draftLabel}
                      onChange={(e) => setDraftLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault()
                          cancelEditing()
                        }
                      }}
                      aria-label="แก้ไขชื่อลายเซ็น"
                      className="h-7 min-w-0 flex-1 rounded-md border border-teal-700 bg-white px-2 text-xs font-medium text-slate-900 focus:outline-none dark:border-teal-400 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      aria-label="บันทึกชื่อลายเซ็น"
                      title="บันทึก"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-400 dark:text-slate-950"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditing}
                      aria-label="ยกเลิกการแก้ไขชื่อ"
                      title="ยกเลิก"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSignature(sig)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {sig.label}
                        </span>
                        {isActive && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-teal-700 px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-teal-400 dark:text-slate-950">
                            <Check className="h-2.5 w-2.5" aria-hidden="true" />
                            กำลังใช้
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {sig.source === 'draw' ? 'วาดเอง' : 'อัปโหลด'} •{' '}
                        {formattedDate}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditing(sig)}
                      aria-label={`แก้ไขชื่อ ${sig.label}`}
                      title="แก้ไขชื่อลายเซ็น"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-teal-600 hover:bg-teal-50 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-400 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onDeleteSignature(sig.id)}
                aria-label={`ลบ ${sig.label}`}
                title="ลบลายเซ็นนี้"
                className="absolute top-1.5 right-1.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/90 text-slate-500 shadow-xs transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
