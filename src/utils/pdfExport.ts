import { PDFDocument, degrees, type PDFImage } from 'pdf-lib'
import type { PlacedSignature } from '../types/pdf'
import { normToPdfPlacement } from './coordinates'
import { dataUrlToUint8Array } from './imageProcessing'

export interface ExportSignedPdfOptions {
  originalPdfBytes: Uint8Array
  placements: PlacedSignature[]
}

/**
 * Embed all placed signatures into the original PDF using pdf-lib.
 * Deduplicates embedded image resources per signature dataUrl for fast batch exports.
 */
export async function exportSignedPdf({
  originalPdfBytes,
  placements,
}: ExportSignedPdfOptions): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalPdfBytes, {
    ignoreEncryption: false,
  })

  const pages = pdfDoc.getPages()
  const embeddedImages = new Map<string, PDFImage>()

  for (const placement of placements) {
    const pageIndex = placement.pageNumber - 1
    const page = pages[pageIndex]
    if (!page) continue

    let embeddedImage = embeddedImages.get(placement.dataUrl)
    if (!embeddedImage) {
      const imageBytes = dataUrlToUint8Array(placement.dataUrl)
      if (placement.dataUrl.startsWith('data:image/jpeg')) {
        embeddedImage = await pdfDoc.embedJpg(imageBytes)
      } else {
        embeddedImage = await pdfDoc.embedPng(imageBytes)
      }
      embeddedImages.set(placement.dataUrl, embeddedImage)
    }

    const cropBox = page.getCropBox()
    const rotationAngle = page.getRotation().angle
    const drawSpec = normToPdfPlacement(placement, cropBox, rotationAngle)

    page.drawImage(embeddedImage, {
      x: drawSpec.x,
      y: drawSpec.y,
      width: drawSpec.width,
      height: drawSpec.height,
      ...(drawSpec.rotateDegrees !== 0
        ? { rotate: degrees(drawSpec.rotateDegrees) }
        : {}),
    })
  }

  return pdfDoc.save()
}
