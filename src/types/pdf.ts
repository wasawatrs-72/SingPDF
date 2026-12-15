export type ThemeMode = 'light' | 'dark'

export type SignatureTab = 'draw' | 'upload' | 'saved'

export type SignatureSource = 'draw' | 'upload'

export interface SignatureAsset {
  id: string
  dataUrl: string
  width: number
  height: number
  source: SignatureSource
  createdAt: number
  label: string
}

export interface NormalizedRect {
  /** Normalized X offset from left edge of visible page (0.0 to 1.0) */
  normX: number
  /** Normalized Y offset from top edge of visible page (0.0 to 1.0) */
  normY: number
  /** Normalized width relative to visible page width (0.0 to 1.0) */
  normW: number
  /** Normalized height relative to visible page height (0.0 to 1.0) */
  normH: number
}

export interface ActiveSignatureBox extends NormalizedRect {
  signatureId: string
  dataUrl: string
  naturalWidth: number
  naturalHeight: number
}

export interface PlacedSignature extends NormalizedRect {
  id: string
  pageNumber: number
  signatureId: string
  dataUrl: string
  createdAt: number
}

export interface PageDimension {
  pageNumber: number
  /** Visual page width in PDF points at scale=1 (respects page rotation & CropBox) */
  width: number
  /** Visual page height in PDF points at scale=1 (respects page rotation & CropBox) */
  height: number
}

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}
