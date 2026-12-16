import { parseChordSymbol, type Chord } from '../theory'

/** 한 마디. 코드가 여러 개면 마디를 똑같이 나눠 가진다. null 은 앞 코드를 이어 간다는 뜻. */
export interface ChartBar {
  slots: (Chord | null)[]
}

export interface ParsedChart {
  bars: ChartBar[]
  /** 읽지 못한 코드 표기 */
  invalid: string[]
}

const HOLD = new Set(['%', '-', '–', '—', '.'])

/**
 * 'C | G/B | Am7 F | %' 같은 한 줄을 마디들로 읽는다.
 * - '|' 하나가 마디 하나
 * - 한 마디에 코드를 여러 개 적으면 똑같이 나눈다
 * - 빈 마디나 '%' 는 앞 코드를 이어 간다
 * - 줄 맨 앞과 맨 뒤의 '|' 는 꾸밈으로 보고 무시한다
 */
export function parseChart(text: string): ParsedChart {
  const src = text.replace(/[｜│]/g, '|').trim()
  if (!src) return { bars: [], invalid: [] }
  const cells = src.replace(/^\|/, '').replace(/\|$/, '').split('|')
  const invalid: string[] = []
  const bars = cells.map((cell) => {
    const tokens = cell.trim().split(/\s+/).filter(Boolean)
    if (tokens.length === 0) return { slots: [null] }
    return {
      slots: tokens.map((token) => {
        if (HOLD.has(token)) return null
        const chord = parseChordSymbol(token)
        if (!chord) invalid.push(token)
        return chord
      }),
    }
  })
  return { bars, invalid }
}
