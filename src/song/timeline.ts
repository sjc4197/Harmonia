import type { Chord } from '../theory'
import { parseChart } from './chart'

/** 한 코드가 차지하는 구간 */
export interface Segment {
  /** 곡 처음부터 센 시작 박 */
  start: number
  beats: number
  /** 아직 코드가 나오지 않은 구간이면 null */
  chord: Chord | null
  /** 앞 코드를 그대로 이어 가는 구간인지 */
  held: boolean
  bar: number
  line: number
}

export interface TimelineBar {
  index: number
  line: number
  /** 줄 안에서 몇째 마디인지 */
  inLine: number
  start: number
  /** 이 마디에 적힌 대로의 칸 (null = 앞 코드 유지) */
  slots: (Chord | null)[]
}

export interface Timeline {
  beatsPerBar: number
  bars: TimelineBar[]
  segments: Segment[]
  totalBeats: number
  /** 줄마다 첫 마디의 번호. 코드가 없는 줄은 -1 */
  lineStart: number[]
}

/** 줄마다 적은 코드들을 곡 전체의 박 위에 펼친다. */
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
      bars.push({ index, line: lineIndex, inLine, start, slots: bar.slots })
      const beats = beatsPerBar / bar.slots.length
      bar.slots.forEach((slot, i) => {
        if (slot) current = slot
        segments.push({ start: start + i * beats, beats, chord: current, held: !slot, bar: index, line: lineIndex })
      })
    })
  })
  return { beatsPerBar, bars, segments, totalBeats: bars.length * beatsPerBar, lineStart }
}

/** 곡에 나오는 모든 코드를 한꺼번에 바꾼다 (키 옮기기). 같은 코드는 같은 결과로 바뀐다. */
export function mapChords(timeline: Timeline, convert: (chords: Chord[]) => Chord[]): Timeline {
  const found = new Map<Chord, Chord>()
  for (const bar of timeline.bars) for (const slot of bar.slots) if (slot) found.set(slot, slot)
  const before = [...found.keys()]
  convert(before).forEach((after, i) => found.set(before[i], after))
  const swap = (c: Chord | null) => (c ? found.get(c) ?? c : null)
  return {
    ...timeline,
    bars: timeline.bars.map((b) => ({ ...b, slots: b.slots.map(swap) })),
    segments: timeline.segments.map((s) => ({ ...s, chord: swap(s.chord) })),
  }
}

export interface Position {
  /** 0 ~ totalBeats 로 맞춘 박 */
  beat: number
  bar: number
  /** 마디 안에서 몇째 박인지 (0부터) */
  beatInBar: number
  /** 마디 안에서의 진행 (0~1) */
  barProgress: number
  line: number
  segment: number
}

/** 박 위치가 어느 마디·어느 코드에 있는지 찾는다. 곡이 비어 있으면 null. */
export function locate(timeline: Timeline, beat: number): Position | null {
  if (timeline.bars.length === 0) return null
  const clamped = Math.max(0, Math.min(beat, timeline.totalBeats - 1e-9))
  const bar = Math.floor(clamped / timeline.beatsPerBar)
  const inBar = clamped - bar * timeline.beatsPerBar
  let lo = 0, hi = timeline.segments.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (timeline.segments[mid].start <= clamped + 1e-9) lo = mid
    else hi = mid - 1
  }
  return {
    beat: clamped, bar, beatInBar: Math.floor(inBar + 1e-9), barProgress: inBar / timeline.beatsPerBar,
    line: timeline.bars[bar].line, segment: lo,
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
