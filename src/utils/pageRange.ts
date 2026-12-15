export interface PageRangeParseResult {
  pages: number[]
  error: string | null
}

/**
 * Parse a human-entered page range specification such as "1-5, 8, 12-20"
 * into a sorted, deduplicated list of 1-based page numbers.
 */
export function parsePageRangeInput(
  input: string,
  totalPages: number,
): PageRangeParseResult {
  const trimmed = input.trim()
  if (!trimmed) {
    return { pages: [], error: 'กรุณาระบุเลขหน้าหรือช่วงหน้า เช่น 1-5, 8' }
  }
  if (totalPages < 1) {
    return { pages: [], error: 'ยังไม่มีเอกสาร PDF ที่เปิดอยู่' }
  }

  const tokens = trimmed
    .split(/[,，\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)

  if (tokens.length === 0) {
    return { pages: [], error: 'รูปแบบช่วงหน้าไม่ถูกต้อง' }
  }

  const selected = new Set<number>()

  for (const token of tokens) {
    const rangeMatch = /^(\d+)\s*[-–—]\s*(\d+)$/.exec(token)
    if (rangeMatch) {
      const rawStart = Number(rangeMatch[1])
      const rawEnd = Number(rangeMatch[2])
      if (
        !Number.isInteger(rawStart) ||
        !Number.isInteger(rawEnd) ||
        rawStart < 1 ||
        rawEnd < 1 ||
        rawStart > totalPages ||
        rawEnd > totalPages
      ) {
        return {
          pages: [],
          error: `ช่วงหน้า "${token}" อยู่นอกขอบเขต (1–${totalPages})`,
        }
      }
      const start = Math.min(rawStart, rawEnd)
      const end = Math.max(rawStart, rawEnd)
      for (let p = start; p <= end; p += 1) {
        selected.add(p)
      }
      continue
    }

    if (/^\d+$/.test(token)) {
      const page = Number(token)
      if (page < 1 || page > totalPages) {
        return {
          pages: [],
          error: `เลขหน้า ${page} อยู่นอกขอบเขต (1–${totalPages})`,
        }
      }
      selected.add(page)
      continue
    }

    return {
      pages: [],
      error: `รูปแบบ "${token}" ไม่ถูกต้อง (ตัวอย่าง: 1-5, 8, 12-20)`,
    }
  }

  const sorted = Array.from(selected).sort((a, b) => a - b)
  return { pages: sorted, error: null }
}

/**
 * Format a set of page numbers into compact ranges like "1-3, 5, 8-10".
 */
export function formatSelectedPagesSummary(pages: Iterable<number>): string {
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b)
  if (sorted.length === 0) return 'ยังไม่เลือกหน้า'

  const ranges: string[] = []
  let start = sorted[0]
  let prev = sorted[0]

  for (let i = 1; i < sorted.length; i += 1) {
    const curr = sorted[i]
    if (curr === prev + 1) {
      prev = curr
    } else {
      ranges.push(start === prev ? `${start}` : `${start}-${prev}`)
      start = curr
      prev = curr
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}-${prev}`)
  return ranges.join(', ')
}
