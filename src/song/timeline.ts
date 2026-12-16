import type { Chord } from '../theory'
import { parseChart } from './chart'

/**
 * 곡을 시간 위에 펼친다. 단위는 '박'.
 * - 마디 방식: 마디마다 박 수가 같고, 빠르기(BPM)로 초로 바꾼다.
 * - 직접 찍기 방식: 칸마다 찍은 시각이 시작이고, 1박 = 1초로 둔다 (BPM 60).
 */

/** 한 코드가 차지하는 구간 */
export interface Segment {
  start: number
  beats: number
  /** 아직 코드가 나오지 않은 구간이면 null */
  chord: Chord | null
  /** 앞 코드를 그대로 이어 가는 구간인지 */
  held: boolean
  bar: number
  line: number
}

/** 마디 (직접 찍기에서는 칸 하나) */
export interface TimelineBar {
  index: number
  line: number
  /** 줄 안에서 몇째 마디(칸)인지 */
  inLine: number
  start: number
  length: number
  /** 적힌 대로의 칸 (null = 앞 코드 유지) */
  slots: (Chord | null)[]
  /** 곡 전체 칸 번호. 마디 방식에서는 마디 번호와 같다 */
  cell: number
}

export interface Timeline {
  kind: 'bars' | 'taps'
  beatsPerBar: number
  bars: TimelineBar[]
  segments: Segment[]
  totalBeats: number
  /** 줄마다 첫 마디의 번호. 마디가 없는 줄은 -1 */
  lineStart: number[]
}

/** 줄마다 적은 코드들을 마디 단위로 펼친다. */
export function buildTimeline(lines: readonly { chords: string }[], beatsPerBar: number): Timeline {
  const bars: TimelineBar[] = []
  const segments: Segment[] = []
  const lineStart: number[] = []
  let current: Chord | null = null
  lines.forEach((line, lineIndex) => {
    const parsed = parseChart(line.chords).bars
    lineStart.push(parsed.length ? bars.length : -1)
    parsed.forEach((bar, inLine) => {
      const index = bars.length
      const start = index * beatsPerBar
      bars.push({ index, line: lineIndex, inLine, start, length: beatsPerBar, slots: bar.slots, cell: index })
      const beats = beatsPerBar / bar.slots.length
      bar.slots.forEach((slot, i) => {
        if (slot) current = slot
        segments.push({ start: start + i * beats, beats, chord: current, held: !slot, bar: index, line: lineIndex })
      })
    })
  })
  return { kind: 'bars', beatsPerBar, bars, segments, totalBeats: bars.length * beatsPerBar, lineStart }
}

/** 찍은 시각이 없을 때 마지막 칸의 길이(초) */
const LAST_CELL = 4

/**
 * 직접 찍은 시각으로 펼친다. 칸 하나가 코드 하나이고, 찍힌 칸만 시간 위에 놓인다.
 * 시각이 앞 칸보다 이르면 그 칸은 건너뛴다.
 */
export function buildTapTimeline(lines: readonly { chords: string }[], taps: readonly (number | null)[], end?: number): Timeline {
  const cells: { line: number; inLine: number; chord: Chord | null }[] = []
  lines.forEach((line, lineIndex) => {
    let inLine = 0
    for (const bar of parseChart(line.chords).bars) for (const slot of bar.slots) cells.push({ line: lineIndex, inLine: inLine++, chord: slot })
  })
  const kept: number[] = []
  cells.forEach((_, i) => {
    const t = taps[i]
    if (typeof t === 'number' && Number.isFinite(t) && (kept.length === 0 || t > taps[kept[kept.length - 1]]!)) kept.push(i)
  })

  const bars: TimelineBar[] = []
  const segments: Segment[] = []
  const lineStart = lines.map(() => -1)
  let current: Chord | null = null
  kept.forEach((cell, index) => {
    const start = taps[cell]!
    const nextStart = index + 1 < kept.length ? taps[kept[index + 1]]! : end !== undefined && end > start ? end : start + LAST_CELL
    const { line, inLine, chord } = cells[cell]
    if (lineStart[line] < 0) lineStart[line] = index
    bars.push({ index, line, inLine, start, length: nextStart - start, slots: [chord], cell })
    if (chord) current = chord
    segments.push({ start, beats: nextStart - start, chord: current, held: !chord, bar: index, line })
  })
  const last = bars[bars.length - 1]
  return { kind: 'taps', beatsPerBar: 1, bars, segments, totalBeats: last ? last.start + last.length : 0, lineStart }
}

/** 곡에 나오는 코드를 모두 바꾼다 (키 옮기기). */
export function mapTimeline(timeline: Timeline, convert: (chord: Chord) => Chord): Timeline {
  const cache = new Map<Chord, Chord>()
  const swap = (c: Chord | null) => {
    if (!c) return null
    if (!cache.has(c)) cache.set(c, convert(c))
    return cache.get(c)!
  }
  return {
    ...timeline,
    bars: timeline.bars.map((b) => ({ ...b, slots: b.slots.map(swap) })),
    segments: timeline.segments.map((s) => ({ ...s, chord: swap(s.chord) })),
  }
}

export interface Position {
  beat: number
  bar: number
  /** 마디 안에서 몇째 박인지 (0부터) */
  beatInBar: number
  /** 마디 안에서의 진행 (0~1) */
  barProgress: number
  line: number
  segment: number
}

/** starts 가운데 value 이하인 마지막 자리 */
function lastAtOrBefore<T>(items: readonly T[], value: number, start: (item: T) => number): number {
  let lo = 0, hi = items.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (start(items[mid]) <= value + 1e-9) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** 박 위치가 어느 마디·어느 코드에 있는지 찾는다. 곡이 비어 있으면 null. */
export function locate(timeline: Timeline, beat: number): Position | null {
  const { bars } = timeline
  if (bars.length === 0) return null
  const clamped = Math.max(bars[0].start, Math.min(beat, timeline.totalBeats - 1e-9))
  const bar = lastAtOrBefore(bars, clamped, (b) => b.start)
  const inBar = clamped - bars[bar].start
  return {
    beat: clamped, bar, beatInBar: Math.floor(inBar + 1e-9), barProgress: bars[bar].length ? inBar / bars[bar].length : 0,
    line: bars[bar].line, segment: lastAtOrBefore(timeline.segments, clamped, (s) => s.start),
  }
}

/** 지금 구간 다음에 나오는, 이름이 다른 첫 코드 */
export function nextChange(timeline: Timeline, segment: number, same: (a: Chord, b: Chord) => boolean): Segment | null {
  const now = timeline.segments[segment]?.chord
  for (let i = segment + 1; i < timeline.segments.length; i++) {
    const s = timeline.segments[i]
    if (s.chord && !s.held && (!now || !same(now, s.chord))) return s
  }
  return null
}

export const beatsToSeconds = (beats: number, bpm: number) => (beats * 60) / bpm
export const secondsToBeats = (seconds: number, bpm: number) => (seconds * bpm) / 60

/** 영상 시각 → 곡의 박 위치 (첫 마디 시작 시각을 빼고 센다) */
export const videoTimeToBeat = (time: number, offset: number, bpm: number) => secondsToBeats(time - offset, bpm)
export const beatToVideoTime = (beat: number, offset: number, bpm: number) => offset + beatsToSeconds(beat, bpm)
