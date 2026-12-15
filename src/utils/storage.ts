import type { SignatureAsset, ThemeMode } from '../types/pdf'

const SIGNATURES_STORAGE_KEY = 'pdf-batch-signer:signatures:v1'
const THEME_STORAGE_KEY = 'pdf-batch-signer:theme'
const MAX_SAVED_SIGNATURES = 30

export function loadSavedSignatures(): SignatureAsset[] {
  try {
    const raw = localStorage.getItem(SIGNATURES_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.filter((item): item is SignatureAsset => {
      if (!item || typeof item !== 'object') return false
      const candidate = item as Record<string, unknown>
      return (
        typeof candidate.id === 'string' &&
        typeof candidate.dataUrl === 'string' &&
        candidate.dataUrl.startsWith('data:image/') &&
        typeof candidate.width === 'number' &&
        typeof candidate.height === 'number' &&
        (candidate.source === 'draw' || candidate.source === 'upload') &&
        typeof candidate.createdAt === 'number' &&
        typeof candidate.label === 'string'
      )
    })
  } catch {
    return []
  }
}

export function persistSavedSignatures(signatures: SignatureAsset[]): {
  ok: boolean
  error?: string
} {
  try {
    const trimmed = signatures.slice(0, MAX_SAVED_SIGNATURES)
    localStorage.setItem(SIGNATURES_STORAGE_KEY, JSON.stringify(trimmed))
    return { ok: true }
  } catch {
    return {
      ok: false,
      error:
        'พื้นที่เก็บข้อมูลในเบราว์เซอร์ (localStorage) เต็ม ลบลายเซ็นเก่าบางรายการเพื่อบันทึกใหม่',
    }
  }
}

export function loadThemePreference(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark'
    }
  } catch {
    // Fallback to light mode if storage is restricted
  }
  return 'light'
}

export function persistThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Ignore storage restriction errors
  }
}
