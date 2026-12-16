import type { SongLine } from './model'

/**
 * 코드 칸 다루기. 줄의 코드 표기 'C G | Am | | F' 를 마디별 칸으로 나누고,
 * 칸을 바꾸거나 넣거나 빼서 다시 표기로 돌린다.
 * 직접 찍은 시각(taps)은 곡 전체에서 몇째 칸인지로 짝을 맞춘다.
 */

/** 줄 번호, 줄 안의 마디 번호, 마디 안의 칸 번호 */
export interface CellRef { line: number; bar: number; slot: number }

/** parseChart 와 같은 규칙으로 나눈다. 빈 마디는 '%' (앞 코드 유지) */
export function tokenize(chords: string): string[][] {
  const src = chords.replace(/[｜│]/g, '|').trim()
  if (!src) return []
  return src.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => {
    const tokens = cell.trim().split(/\s+/).filter(Boolean)
    return tokens.length ? tokens : ['%']
  })
}

export const serialize = (bars: string[][]) => bars.map((b) => b.join(' ')).join(' | ')

export const tokenCount = (chords: string) => tokenize(chords).reduce((n, b) => n + b.length, 0)

export const cellCount = (lines: readonly SongLine[]) => lines.reduce((n, l) => n + tokenCount(l.chords), 0)

/** 곡 전체에서 몇째 칸인지 */
export function flatIndex(lines: readonly SongLine[], ref: CellRef): number {
  let n = 0
  for (let i = 0; i < ref.line; i++) n += tokenCount(lines[i].chords)
  const bars = tokenize(lines[ref.line]?.chords ?? '')
  for (let b = 0; b < ref.bar; b++) n += bars[b]?.length ?? 0
  return n + ref.slot
}

/** 곡 전체 칸 번호 → 위치 */
export function refAt(lines: readonly SongLine[], index: number): CellRef | null {
  if (index < 0) return null
  let n = index
  for (let line = 0; line < lines.length; line++) {
    const bars = tokenize(lines[line].chords)
    for (let bar = 0; bar < bars.length; bar++) {
      if (n < bars[bar].length) return { line, bar, slot: n }
      n -= bars[bar].length
    }
  }
  return null
}

export function tokenAt(lines: readonly SongLine[], ref: CellRef): string | undefined {
  return tokenize(lines[ref.line]?.chords ?? '')[ref.bar]?.[ref.slot]
}

/** 찍은 시각을 칸 수에 맞춘다 (모자라면 null 로 채우고 남으면 자른다) */
export function alignTaps(lines: readonly SongLine[], taps: readonly (number | null)[] = []): (number | null)[] {
  const n = cellCount(lines)
  return Array.from({ length: n }, (_, i) => (typeof taps[i] === 'number' ? taps[i] : null))
}

/**
 * 줄이 바뀐 뒤(가사 붙여 넣기, 줄 지우기, 코드 고치기) 찍은 시각을 줄 단위로 다시 맞춘다.
 * 같은 줄(id)의 시각은 그대로 따라가고, 칸이 늘면 끝에 빈 시각, 줄면 끝에서 자른다.
 */
export function realignTaps(before: readonly SongLine[], after: readonly SongLine[], taps: readonly (number | null)[] = []): (number | null)[] {
  const old = alignTaps(before, taps)
  const byId = new Map<string, (number | null)[]>()
  let at = 0
  for (const line of before) {
    const n = tokenCount(line.chords)
    byId.set(line.id, old.slice(at, at + n))
    at += n
  }
  return after.flatMap((line) => {
    const n = tokenCount(line.chords)
    const kept = byId.get(line.id) ?? []
    return Array.from({ length: n }, (_, i) => kept[i] ?? null)
  })
}

const MIN_GAP = 0.05
const round = (t: number) => Math.round(t * 1000) / 1000

/**
 * index 칸의 시각을 정한다. 시각은 칸 순서대로 늘어나야 하므로
 * 앞뒤에서 순서가 어긋나는 시각은 지운다 (다시 찍거나 고치라는 뜻으로 빈 칸이 된다).
 */
export function setTap(taps: readonly (number | null)[], index: number, time: number): (number | null)[] {
  const t = round(Math.max(0, time))
  return taps.map((x, i) => {
    if (i === index) return t
    if (x === null) return null
    if (i > index && x <= t + MIN_GAP) return null
    if (i < index && x >= t - MIN_GAP) return null
    return x
  })
}

/** 모든 시각을 d 초 옮긴다 */
export function shiftTaps(taps: readonly (number | null)[], d: number): (number | null)[] {
  return taps.map((x) => (x === null ? null : round(Math.max(0, x + d))))
}

export interface Content { lines: SongLine[]; taps: (number | null)[] }

function withBars(lines: readonly SongLine[], line: number, bars: string[][]): SongLine[] {
  return lines.map((l, i) => (i === line ? { ...l, chords: serialize(bars) } : l))
}

export function replaceToken(c: Content, ref: CellRef, token: string): Content {
  const bars = tokenize(c.lines[ref.line].chords)
  if (!bars[ref.bar] || ref.slot >= bars[ref.bar].length) return c
  bars[ref.bar][ref.slot] = token
  return { lines: withBars(c.lines, ref.line, bars), taps: c.taps }
}

/**
 * 칸을 하나 넣는다. newBar 면 마디를 새로 만든다.
 * 새 칸의 시각은 앞뒤 칸이 모두 찍혀 있으면 그 가운데, 아니면 빈 시각.
 */
export function insertToken(c: Content, ref: CellRef, side: 'before' | 'after', token: string, newBar = false): { content: Content; ref: CellRef } {
  const bars = tokenize(c.lines[ref.line].chords)
  let at: CellRef
  if (newBar || bars.length === 0) {
    const bar = bars.length === 0 ? 0 : ref.bar + (side === 'after' ? 1 : 0)
    bars.splice(bar, 0, [token])
    at = { line: ref.line, bar, slot: 0 }
  } else {
    const slot = ref.slot + (side === 'after' ? 1 : 0)
    bars[ref.bar].splice(slot, 0, token)
    at = { line: ref.line, bar: ref.bar, slot }
  }
  const lines = withBars(c.lines, ref.line, bars)
  const taps = alignTaps(c.lines, c.taps)
  const i = flatIndex(lines, at)
  const prev = taps[i - 1], next = taps[i]
  taps.splice(i, 0, prev != null && next != null ? round((prev + next) / 2) : null)
  return { content: { lines, taps }, ref: at }
}

/** 칸을 하나 뺀다. 마디가 비면 마디도 없앤다. 다음에 고를 칸을 함께 돌려준다 */
export function removeToken(c: Content, ref: CellRef): { content: Content; ref: CellRef | null } {
  const bars = tokenize(c.lines[ref.line].chords)
  if (!bars[ref.bar]?.[ref.slot]) return { content: c, ref }
  const i = flatIndex(c.lines, ref)
  bars[ref.bar].splice(ref.slot, 1)
  if (bars[ref.bar].length === 0) bars.splice(ref.bar, 1)
  const lines = withBars(c.lines, ref.line, bars)
  const taps = alignTaps(c.lines, c.taps)
  taps.splice(i, 1)
  const total = cellCount(lines)
  return { content: { lines, taps }, ref: total ? refAt(lines, Math.min(i, total - 1)) : null }
}
