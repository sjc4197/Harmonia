/** 반주 패턴: 한 코드 구간 안에서 언제 어떤 음을 칠지 정한다. */

export type PatternId = 'block' | 'beat4' | 'beat8' | 'arpeggio' | 'split'

export interface Pattern {
  id: PatternId
  name: string
  desc: string
}

export const PATTERNS: readonly Pattern[] = [
  { id: 'block', name: '블록 코드', desc: '코드가 바뀔 때 한 번 길게 누릅니다.' },
  { id: 'beat4', name: '4비트', desc: '박마다 오른손 코드를 누릅니다.' },
  { id: 'beat8', name: '8비트', desc: '반 박마다 오른손 코드를 누릅니다.' },
  { id: 'arpeggio', name: '아르페지오', desc: '구성음을 낮은 음부터 하나씩 펼쳐 칩니다.' },
  { id: 'split', name: '왼손 – 오른손', desc: '왼손 근음과 오른손 코드를 번갈아 칩니다.' },
]

export interface Hit {
  /** 곡 처음부터 센 박 */
  beat: number
  midis: number[]
}

interface PatternNote { midi: number; isBass: boolean }

/**
 * 한 코드 구간에서 칠 음들을 박 순서대로 돌려준다.
 * 왼손 음(isBass)이 없으면 오른손의 가장 낮은 음이 그 역할을 맡는다.
 */
export function patternHits(id: PatternId, start: number, beats: number, notes: readonly PatternNote[]): Hit[] {
  const sorted = [...notes].sort((a, b) => a.midi - b.midi)
  if (sorted.length === 0 || beats <= 0) return []
  const hasBass = sorted.some((n) => n.isBass)
  const left = hasBass ? sorted.filter((n) => n.isBass).map((n) => n.midi) : [sorted[0].midi]
  const right = hasBass ? sorted.filter((n) => !n.isBass).map((n) => n.midi) : sorted.map((n) => n.midi)
  const all = sorted.map((n) => n.midi)
  const hits: Hit[] = []
  const grid = (step: number, at: (k: number) => number[]) => {
    for (let k = 0; k * step < beats - 1e-9; k++) {
      const midis = at(k)
      if (midis.length) hits.push({ beat: start + k * step, midis })
    }
  }
  switch (id) {
    case 'block':
      hits.push({ beat: start, midis: all })
      break
    case 'beat4':
      grid(1, (k) => (k === 0 ? all : k % 2 === 0 && hasBass ? all : right))
      break
    case 'beat8':
      grid(0.5, (k) => (k === 0 ? all : k % 4 === 0 && hasBass ? all : right))
      break
    case 'arpeggio':
      grid(0.5, (k) => [all[k % all.length]])
      break
    case 'split':
      grid(1, (k) => (k % 2 === 0 ? left : hasBass ? right : right.slice(1).length ? right.slice(1) : right))
      break
  }
  return hits
}
