import { newLine, type SongLine } from './model'

const clean = (text: string) => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

export interface PairedLyrics {
  lines: SongLine[]
  /** 붙여 넣은 두 가사의 줄 수 */
  counts: [original: number, korean: number]
}

/**
 * 따로 붙여 넣은 원어 가사와 한글 가사를 줄 순서대로 짝짓는다.
 * 빈 줄은 건너뛰고, 줄 수가 다르면 남는 줄은 짝 없이 둔다.
 */
export function pairLyrics(original: string, korean: string): PairedLyrics {
  const a = clean(original), b = clean(korean)
  const lines = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => newLine({ text: a[i] ?? '', textKo: b[i] ?? '' }))
  return { lines, counts: [a.length, b.length] }
}
