import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { Move, Pin, X } from 'lucide-react'
import type { ActiveSignatureBox } from '../types/pdf'
import {
  MIN_NORM_SIZE,
  MAX_NORM_SIZE,
  clampNormalizedRect,
} from '../utils/coordinates'

type HandleCorner = 'nw' | 'ne' | 'sw' | 'se'

interface SignatureOverlayProps {
  box: ActiveSignatureBox
  pageWidthPx: number
  pageHeightPx: number
  onChange: (next: ActiveSignatureBox) => void
  onPinHere: () => void
  onDismiss: () => void
}

type InteractionState =
  | {
      mode: 'move'
      pointerId: number
      startX: number
      startY: number
      startBox: ActiveSignatureBox
    }
  | {
      mode: 'resize'
      corner: HandleCorner
      pointerId: number
      startX: number
      startY: number
      startBox: ActiveSignatureBox
    }

export function SignatureOverlay({
  box,
  pageWidthPx,
  pageHeightPx,
  onChange,
  onPinHere,
  onDismiss,
}: SignatureOverlayProps) {
  const interactionRef = useRef<InteractionState | null>(null)

  const handleBoxPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    interactionRef.current = {
      mode: 'move',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startBox: box,
    }
  }

  const handleCornerPointerDown = (
    corner: HandleCorner,
    e: PointerEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    interactionRef.current = {
      mode: 'resize',
      corner,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startBox: box,
    }
  }

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    const state = interactionRef.current
    if (!state || state.pointerId !== e.pointerId) return
    if (pageWidthPx <= 0 || pageHeightPx <= 0) return

    const dx = (e.clientX - state.startX) / pageWidthPx
    const dy = (e.clientY - state.startY) / pageHeightPx
    const start = state.startBox

    if (state.mode === 'move') {
      const clamped = clampNormalizedRect({
        normX: start.normX + dx,
        normY: start.normY + dy,
        normW: start.normW,
        normH: start.normH,
      })
      onChange({ ...box, ...clamped })
      return
    }

    const pageAspect = pageWidthPx / pageHeightPx
    const imgAspect =
      Math.max(1, start.naturalWidth) / Math.max(1, start.naturalHeight)
    const minW = Math.max(
      MIN_NORM_SIZE,
      (MIN_NORM_SIZE * imgAspect) / pageAspect,
    )

    const anchorX =
      state.corner === 'se' || state.corner === 'ne'
        ? start.normX
        : start.normX + start.normW
    const anchorY =
      state.corner === 'se' || state.corner === 'sw'
        ? start.normY
        : start.normY + start.normH

    const isRight = state.corner === 'se' || state.corner === 'ne'
    const isBottom = state.corner === 'se' || state.corner === 'sw'

    // Combine horizontal & vertical delta cleanly for diagonal drag feel
    const deltaWFromX = isRight ? dx : -dx
    const deltaWFromY = ((isBottom ? dy : -dy) * imgAspect) / pageAspect
    const deltaW =
      Math.abs(deltaWFromX) >= Math.abs(deltaWFromY)
        ? deltaWFromX
        : deltaWFromY

    const maxWByX = isRight ? 1 - anchorX : anchorX
    let normW = Math.min(
      MAX_NORM_SIZE,
      maxWByX,
      Math.max(minW, start.normW + deltaW),
    )
    let normH = (normW * pageAspect) / imgAspect

    const maxHByY = isBottom ? 1 - anchorY : anchorY
    if (normH > Math.min(MAX_NORM_SIZE, maxHByY)) {
      normH = Math.min(MAX_NORM_SIZE, maxHByY)
      normW = (normH * imgAspect) / pageAspect
    }

    const normX = isRight ? anchorX : anchorX - normW
    const normY = isBottom ? anchorY : anchorY - normH

    const clamped = clampNormalizedRect({ normX, normY, normW, normH })
    onChange({ ...box, ...clamped })
  }

  const handlePointerUp = (e: PointerEvent<HTMLElement>) => {
    const state = interactionRef.current
    if (state && state.pointerId === e.pointerId) {
      interactionRef.current = null
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.0025 : 0.012
    switch (e.key) {
      case 'ArrowLeft': {
        e.preventDefault()
        const next = clampNormalizedRect({
          ...box,
          normX: box.normX - step,
        })
        onChange({ ...box, ...next })
        break
      }
      case 'ArrowRight': {
        e.preventDefault()
        const next = clampNormalizedRect({
          ...box,
          normX: box.normX + step,
        })
        onChange({ ...box, ...next })
        break
      }
      case 'ArrowUp': {
        e.preventDefault()
        const next = clampNormalizedRect({
          ...box,
          normY: box.normY - step,
        })
        onChange({ ...box, ...next })
        break
      }
      case 'ArrowDown': {
        e.preventDefault()
        const next = clampNormalizedRect({
          ...box,
          normY: box.normY + step,
        })
        onChange({ ...box, ...next })
        break
      }
      case '+':
      case '=': {
        e.preventDefault()
        resizeByFactor(1.08)
        break
      }
      case '-':
      case '_': {
        e.preventDefault()
        resizeByFactor(0.92)
        break
      }
      case 'Enter': {
        e.preventDefault()
        onPinHere()
        break
      }
      case 'Escape': {
        e.preventDefault()
        onDismiss()
        break
      }
      default:
        break
    }
  }

  const resizeByFactor = (factor: number) => {
    if (pageWidthPx <= 0 || pageHeightPx <= 0) return
    const pageAspect = pageWidthPx / pageHeightPx
    const imgAspect =
      Math.max(1, box.naturalWidth) / Math.max(1, box.naturalHeight)
    let normW = Math.min(MAX_NORM_SIZE, Math.max(MIN_NORM_SIZE, box.normW * factor))
    let normH = (normW * pageAspect) / imgAspect
    if (normH > MAX_NORM_SIZE) {
      normH = MAX_NORM_SIZE
      normW = (normH * imgAspect) / pageAspect
    }
    const centerX = box.normX + box.normW / 2
    const centerY = box.normY + box.normH / 2
    const clamped = clampNormalizedRect({
      normX: centerX - normW / 2,
      normY: centerY - normH / 2,
      normW,
      normH,
    })
    onChange({ ...box, ...clamped })
  }

  const corners: Array<{
    id: HandleCorner
    posClass: string
    cursorClass: string
    label: string
  }> = [
    {
      id: 'nw',
      posClass: '-top-3 -left-3',
      cursorClass: 'cursor-nwse-resize',
      label: 'ปรับขนาดมุมซ้ายบน',
    },
    {
      id: 'ne',
      posClass: '-top-3 -right-3',
      cursorClass: 'cursor-nesw-resize',
      label: 'ปรับขนาดมุมขวาบน',
    },
    {
      id: 'sw',
      posClass: '-bottom-3 -left-3',
      cursorClass: 'cursor-nesw-resize',
      label: 'ปรับขนาดมุมซ้ายล่าง',
    },
    {
      id: 'se',
      posClass: '-bottom-3 -right-3',
      cursorClass: 'cursor-nwse-resize',
      label: 'ปรับขนาดมุมขวาล่าง',
    },
  ]

  return (
    <div
      role="region"
      tabIndex={0}
      aria-label="กรอบลายเซ็นกำลังปรับตำแหน่ง ใช้ลูกศรเพื่อเลื่อน กด Enter เพื่อปักหมุด"
      onKeyDown={handleKeyDown}
      onPointerDown={handleBoxPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        left: `${box.normX * 100}%`,
        top: `${box.normY * 100}%`,
        width: `${box.normW * 100}%`,
        height: `${box.normH * 100}%`,
      }}
      className="group absolute z-20 touch-none select-none rounded-md border-2 border-teal-700 bg-teal-500/5 shadow-sm ring-4 ring-teal-500/15 transition-shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-600/40 dark:border-teal-400 dark:bg-teal-400/10"
    >
      {/* Top Floating Quick Action Pill (flips below box if near top edge) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-slate-200 bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-slate-800 shadow-md backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100 ${
          box.normY < 0.08 ? '-bottom-9' : '-top-9'
        }`}
      >
        <Move className="h-3 w-3 text-teal-700 dark:text-teal-400" aria-hidden="true" />
        <span className="hidden sm:inline">ลากย้าย / ดึงมุม</span>
        <button
          type="button"
          onClick={onPinHere}
          aria-label="ปักหมุดจุดนี้"
          title="ปักหมุดจุดนี้"
          className="inline-flex h-6 items-center gap-1 rounded-full bg-teal-700 px-2 text-[11px] font-semibold text-white hover:bg-teal-800 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
        >
          <Pin className="h-3 w-3" aria-hidden="true" />
          <span>ปักหมุด</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="ซ่อนกรอบลายเซ็นชั่วคราว"
          title="ปิดกรอบ"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>

      {/* Signature Image */}
      <img
        src={box.dataUrl}
        alt="ลายเซ็นที่กำลังวางตำแหน่ง"
        draggable={false}
        className="pointer-events-none h-full w-full object-fill"
      />

      {/* 4 Corner Resize Handles with enlarged touch hit area */}
      {corners.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-label={c.label}
          onPointerDown={(e) => handleCornerPointerDown(c.id, e)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute ${c.posClass} ${c.cursorClass} flex h-7 w-7 touch-none items-center justify-center rounded-full focus-visible:outline-none`}
        >
          <span className="h-3.5 w-3.5 rounded-xs border-2 border-teal-700 bg-white shadow-sm dark:border-teal-300 dark:bg-slate-900" />
        </button>
      ))}
    </div>
  )
}
