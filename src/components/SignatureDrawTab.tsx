import { useEffect, useRef, useState } from 'react'
import SignaturePad from 'signature_pad'
import { Download, Eraser, Sparkles } from 'lucide-react'
import { downloadDataUrl, trimTransparentCanvas } from '../utils/imageProcessing'

interface SignatureDrawTabProps {
  onApplySignature: (payload: {
    dataUrl: string
    width: number
    height: number
    source: 'draw'
    label?: string
  }) => void
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void
}

const INK_COLORS = [
  { id: 'black', label: 'ดำ', hex: '#0F172A' },
  { id: 'navy', label: 'น้ำเงินกรมท่า', hex: '#1E3A8A' },
  { id: 'red', label: 'แดง', hex: '#DC2626' },
] as const

export function SignatureDrawTab({
  onApplySignature,
  onNotify,
}: SignatureDrawTabProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const padRef = useRef<SignaturePad | null>(null)

  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex)
  const [strokeSize, setStrokeSize] = useState<number>(2.4)
  const [hasInk, setHasInk] = useState<boolean>(false)
  const [customLabel, setCustomLabel] = useState<string>('')

  const initialOptionsRef = useRef({
    inkColor: INK_COLORS[0].hex as string,
    strokeSize: 2.4,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const { inkColor: initColor, strokeSize: initStroke } =
      initialOptionsRef.current
    const pad = new SignaturePad(canvas, {
      minWidth: initStroke * 0.45,
      maxWidth: initStroke * 1.25,
      penColor: initColor,
      throttle: 12,
      velocityFilterWeight: 0.65,
    })
    padRef.current = pad

    const handleEndStroke = () => {
      setHasInk(!pad.isEmpty())
    }
    pad.addEventListener('endStroke', handleEndStroke)

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect()
      if (rect.width < 10 || rect.height < 10) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const strokes = pad.toData()

      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))

      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }

      pad.clear()
      if (strokes.length > 0) {
        pad.fromData(strokes)
        setHasInk(!pad.isEmpty())
      } else {
        setHasInk(false)
      }
    }

    resizeCanvas()
    const observer = new ResizeObserver(resizeCanvas)
    observer.observe(container)

    return () => {
      observer.disconnect()
      pad.removeEventListener('endStroke', handleEndStroke)
      pad.off()
      padRef.current = null
    }
  }, [])

  useEffect(() => {
    const pad = padRef.current
    if (!pad) return
    pad.penColor = inkColor
    pad.minWidth = Math.max(0.5, strokeSize * 0.45)
    pad.maxWidth = Math.max(1.2, strokeSize * 1.25)
  }, [inkColor, strokeSize])

  const handleClear = () => {
    padRef.current?.clear()
    setHasInk(false)
  }

  const exportTrimmedSignature = () => {
    const pad = padRef.current
    const canvas = canvasRef.current
    if (!pad || !canvas || pad.isEmpty()) {
      onNotify('info', 'กรุณาวาดลายเซ็นบนกระดานก่อน')
      return null
    }
    const trimmed = trimTransparentCanvas(canvas, 12, 900)
    if (!trimmed) {
      onNotify('info', 'กรุณาวาดลายเซ็นให้ชัดเจนก่อนใช้งาน')
      return null
    }
    return trimmed
  }

  const handlePlaceNow = () => {
    const result = exportTrimmedSignature()
    if (!result) return
    const trimmedLabel = customLabel.trim()
    onApplySignature({
      ...result,
      source: 'draw',
      label: trimmedLabel || undefined,
    })
    setCustomLabel('')
  }

  const handleDownloadPng = () => {
    const result = exportTrimmedSignature()
    if (!result) return
    const timestamp = new Date().toISOString().slice(0, 10)
    downloadDataUrl(result.dataUrl, `signature-${timestamp}.png`)
    onNotify('success', 'ดาวน์โหลดลายเซ็น (.PNG พื้นหลังโปร่งใส) แล้ว')
  }

  return (
    <div className="flex flex-col gap-3.5">
      {/* Drawing Canvas */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            กระดานวาดลายเซ็น (เมาส์ / ปากกา / นิ้ว)
          </span>
          <button
            type="button"
            onClick={handleClear}
            disabled={!hasInk}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ล้างกระดาน</span>
          </button>
        </div>

        <div
          ref={containerRef}
          className="relative h-44 w-full overflow-hidden rounded-xl border border-slate-300 bg-white shadow-xs dark:border-slate-600"
        >
          {/* Baseline signing guide */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 bottom-8 border-b border-dashed border-slate-300"
          />
          {!hasInk && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-2.5 text-center text-[11px] font-medium text-slate-400"
            >
              ลากเส้นเพื่อเซ็นชื่อที่นี่ (พื้นหลังโปร่งใสอัตโนมัติ)
            </span>
          )}
          <canvas
            ref={canvasRef}
            aria-label="พื้นที่วาดลายเซ็น"
            className="block h-full w-full touch-none select-none"
          />
        </div>
      </div>

      {/* Ink Color Selector */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          สีหมึก
        </span>
        <div className="flex items-center gap-2" role="radiogroup" aria-label="เลือกสีหมึก">
          {INK_COLORS.map((color) => {
            const active = inkColor === color.hex
            return (
              <button
                key={color.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`หมึกสี${color.label}`}
                title={color.label}
                onClick={() => setInkColor(color.hex)}
                className={`flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-all ${
                  active
                    ? 'border-teal-700 bg-white text-slate-900 ring-2 ring-teal-700/20 dark:border-teal-400 dark:bg-slate-900 dark:text-slate-100 dark:ring-teal-400/20'
                    : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 rounded-full border border-black/15"
                  style={{ backgroundColor: color.hex }}
                />
                <span>{color.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Stroke Thickness */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
        <div className="mb-1 flex items-center justify-between">
          <label
            htmlFor="signature-stroke-slider"
            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            ความหนาเส้น
          </label>
          <span className="text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400">
            {strokeSize.toFixed(1)} px
          </span>
        </div>
        <input
          id="signature-stroke-slider"
          type="range"
          min={1.0}
          max={5.0}
          step={0.2}
          value={strokeSize}
          onChange={(e) => setStrokeSize(Number(e.target.value))}
          className="h-2 w-full cursor-pointer accent-teal-700 dark:accent-teal-400"
        />
      </div>

      {/* Optional Custom Name */}
      <div className="flex flex-col gap-1">
        <label
          htmlFor="draw-signature-name"
          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          ชื่อลายเซ็น (ไม่บังคับ)
        </label>
        <input
          id="draw-signature-name"
          type="text"
          maxLength={60}
          value={customLabel}
          onChange={(e) => setCustomLabel(e.target.value)}
          placeholder="เช่น ลายเซ็นทางการ, ลายเซ็นย่อ"
          className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={handlePlaceNow}
          disabled={!hasInk}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>นำไปวางบนเอกสารทันที</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={!hasInk}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>ดาวน์โหลดลายเซ็น (.PNG)</span>
        </button>
      </div>
    </div>
  )
}
