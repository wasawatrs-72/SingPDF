import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Bookmark, Download, ImagePlus, Sparkles } from 'lucide-react'
import {
  downloadDataUrl,
  fileToDataUrl,
  processUploadedSignatureImage,
  type ProcessedImageResult,
} from '../utils/imageProcessing'

interface SignatureUploadTabProps {
  onApplySignature: (payload: {
    dataUrl: string
    width: number
    height: number
    source: 'upload'
    label?: string
  }) => void
  onSaveOnly: (payload: {
    dataUrl: string
    width: number
    height: number
    source: 'upload'
    label?: string
  }) => void
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void
}

export function SignatureUploadTab({
  onApplySignature,
  onSaveOnly,
  onNotify,
}: SignatureUploadTabProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [rawDataUrl, setRawDataUrl] = useState<string | null>(null)
  const [processed, setProcessed] = useState<ProcessedImageResult | null>(null)
  const [removeWhiteBg, setRemoveWhiteBg] = useState<boolean>(true)
  const [threshold, setThreshold] = useState<number>(232)
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false)
  const [isProcessing, setIsProcessing] = useState<boolean>(false)
  const [customLabel, setCustomLabel] = useState<string>('')

  useEffect(() => {
    if (!rawDataUrl) {
      setProcessed(null)
      return
    }
    let cancelled = false
    setIsProcessing(true)
    void processUploadedSignatureImage(rawDataUrl, {
      removeWhiteBg,
      threshold,
    })
      .then((res) => {
        if (!cancelled) setProcessed(res)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onNotify(
            'error',
            err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปภาพได้',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setIsProcessing(false)
      })

    return () => {
      cancelled = true
    }
  }, [rawDataUrl, removeWhiteBg, threshold, onNotify])

  const acceptFile = async (file: File) => {
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp)$/i.test(file.name)
    if (!isImage) {
      onNotify('error', 'รองรับเฉพาะไฟล์รูปภาพ PNG, JPG หรือ WebP')
      return
    }
    try {
      const dataUrl = await fileToDataUrl(file)
      setRawDataUrl(dataUrl)
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์รูปภาพได้',
      )
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      void acceptFile(file)
    }
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      void acceptFile(file)
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Dropzone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDraggingOver(true)
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
          isDraggingOver
            ? 'border-teal-600 bg-teal-50/70 dark:border-teal-400 dark:bg-teal-950/30'
            : 'border-slate-300 bg-slate-50 hover:border-teal-600/70 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-teal-400/70 dark:hover:bg-slate-800'
        }`}
      >
        <ImagePlus
          className="mb-2 h-6 w-6 text-teal-700 dark:text-teal-400"
          aria-hidden="true"
        />
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
          คลิกหรือลากรูปภาพลายเซ็นมาวาง
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          รองรับไฟล์ PNG, JPG, WebP
        </p>
      </div>

      {/* Remove White Background Switch */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              ลบพื้นหลังสีขาวอัตโนมัติ
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Remove White Background
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={removeWhiteBg}
            aria-label="ลบพื้นหลังสีขาวอัตโนมัติ"
            onClick={() => setRemoveWhiteBg((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              removeWhiteBg
                ? 'bg-teal-700 dark:bg-teal-400'
                : 'bg-slate-300 dark:bg-slate-600'
            }`}
          >
            <span
              className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform dark:bg-slate-950 ${
                removeWhiteBg ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {removeWhiteBg && (
          <div className="border-t border-slate-200 pt-2 dark:border-slate-700">
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="white-bg-threshold"
                className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
              >
                ระดับความไวในการตัดพื้นหลัง
              </label>
              <span className="text-[11px] font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                {threshold}
              </span>
            </div>
            <input
              id="white-bg-threshold"
              type="range"
              min={185}
              max={248}
              step={1}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-teal-700 dark:accent-teal-400"
            />
          </div>
        )}
      </div>

      {/* Preview */}
      {processed && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold">ตัวอย่างผลลัพธ์</span>
            <span className="tabular-nums">
              {processed.width} × {processed.height} px
            </span>
          </div>
          <div className="checkerboard-bg relative flex h-32 items-center justify-center overflow-hidden rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            {isProcessing ? (
              <span className="text-xs font-medium text-slate-500">
                กำลังประมวลผล...
              </span>
            ) : (
              <img
                src={processed.dataUrl}
                alt="ตัวอย่างลายเซ็นที่อัปโหลด"
                className="max-h-full max-w-full object-contain"
              />
            )}
          </div>
        </div>
      )}

      {/* Optional Custom Name */}
      {processed && (
        <div className="flex flex-col gap-1">
          <label
            htmlFor="upload-signature-name"
            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            ชื่อลายเซ็น (ไม่บังคับ)
          </label>
          <input
            id="upload-signature-name"
            type="text"
            maxLength={60}
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="เช่น ตราประทับบริษัท, ลายเซ็นสแกน"
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
          />
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={!processed || isProcessing}
          onClick={() => {
            if (!processed) return
            const trimmedLabel = customLabel.trim()
            onApplySignature({
              ...processed,
              source: 'upload',
              label: trimmedLabel || undefined,
            })
            setCustomLabel('')
          }}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>นำไปวางบนเอกสารทันที</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!processed || isProcessing}
            onClick={() => {
              if (!processed) return
              const trimmedLabel = customLabel.trim()
              onSaveOnly({
                ...processed,
                source: 'upload',
                label: trimmedLabel || undefined,
              })
              setCustomLabel('')
            }}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>บันทึกลงคลัง</span>
          </button>
          <button
            type="button"
            disabled={!processed || isProcessing}
            onClick={() => {
              if (!processed) return
              const stamp = new Date().toISOString().slice(0, 10)
              downloadDataUrl(processed.dataUrl, `signature-clean-${stamp}.png`)
              onNotify('success', 'ดาวน์โหลดไฟล์ .PNG เรียบร้อย')
            }}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>โหลด .PNG</span>
          </button>
        </div>
      </div>
    </div>
  )
}
