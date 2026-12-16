import { chordName, transposeBySemitones, voiceSequence, type Chord, type SequenceVoicing } from '../theory'
import { parseChart } from './chart'
import { patternHits, type PatternId } from './patterns'
import { buildTapTimeline, buildTimeline, mapTimeline, type Timeline } from './timeline'

/** 재생 엔진이 예약할 소리 하나 */
export interface SourceHit {
  beat: number
  midis: number[]
  /** 소리 길이(박) */
  beats: number
}

/** 코드가 한 번 적힌 뒤 다음 코드가 나올 때까지의 구간 */
export interface Run {
  start: number
  beats: number
  chord: Chord
}

export interface SourceOptions {
  baseOctave: number
  smooth: boolean
  leftHand: boolean
  pattern: PatternId
  /** 키 올리기·내리기 (반음) */
  transpose?: number
  /** 직접 찍은 시각으로 펼칠 때 */
  taps?: { taps: readonly (number | null)[]; end?: number }
}

export interface SongSource {
  timeline: Timeline
  /** 직접 찍기 방식이면 60 (1박 = 1초) */
  bpm: number
  runs: Run[]
  /** 구간 번호 → runs 번호 (아직 코드가 없으면 -1) */
  runOfSegment: number[]
  voicings: SequenceVoicing[]
  hits: SourceHit[]
}

const HIT_BEATS: Record<PatternId, number> = { block: 0, beat4: 1, beat8: 0.5, arpeggio: 2, split: 1 }

/**
 * 곡 전체의 코드를 한꺼번에 옮긴다. 표기(D♭ / C♯)를 곡 전체에 맞춰 고르므로
 * 악보 표시와 재생이 같은 표기를 쓰도록 둘 다 이것을 거친다.
 */
export function transposer(lines: readonly { chords: string }[], shift: number): (chord: Chord) => Chord {
  if (!shift) return (c) => c
  const all: Chord[] = []
  const at = new Map<string, number>()
  for (const line of lines) for (const bar of parseChart(line.chords).bars) for (const slot of bar.slots) {
    if (slot && !at.has(chordName(slot))) { at.set(chordName(slot), all.length); all.push(slot) }
  }
  const moved = transposeBySemitones(all, shift)
  return (c) => {
    const i = at.get(chordName(c))
    return i === undefined ? transposeBySemitones([c], shift)[0] : moved[i]
  }
}

/** 곡의 코드 줄들을 재생·표시에 필요한 모양으로 펼친다. */
export function buildSource(lines: readonly { chords: string }[], bpm: number, beatsPerBar: number, options: SourceOptions): SongSource {
  const tapped = options.taps
  const plain = tapped ? buildTapTimeline(lines, tapped.taps, tapped.end) : buildTimeline(lines, beatsPerBar)
  const shift = options.transpose ?? 0
  const timeline = shift ? mapTimeline(plain, transposer(lines, shift)) : plain
  // 직접 찍기에는 박이 없으므로 코드가 바뀔 때 한 번 누르는 반주만 쓴다
  const pattern: PatternId = tapped ? 'block' : options.pattern

  const runs: Run[] = []
  const runOfSegment: number[] = []
  for (const seg of timeline.segments) {
    if (seg.chord && !seg.held) runs.push({ start: seg.start, beats: seg.beats, chord: seg.chord })
    else if (runs.length) runs[runs.length - 1].beats += seg.beats
    runOfSegment.push(runs.length - 1)
  }
  const voicings = voiceSequence(runs.map((r) => r.chord), options)
  const hits: SourceHit[] = runs.flatMap((run, i) =>
    patternHits(pattern, run.start, run.beats, voicings[i].notes).map((h) => ({
      ...h, beats: pattern === 'block' ? run.beats : HIT_BEATS[pattern],
    })),
  )
  return { timeline, bpm: tapped ? 60 : bpm, runs, runOfSegment, voicings, hits }
}
