import { transposeBySemitones, voiceSequence, type Chord, type SequenceVoicing } from '../theory'
import { patternHits, type PatternId } from './patterns'
import { buildTimeline, mapChords, type Timeline } from './timeline'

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
}

export interface SongSource {
  timeline: Timeline
  bpm: number
  runs: Run[]
  /** 구간 번호 → runs 번호 (아직 코드가 없으면 -1) */
  runOfSegment: number[]
  voicings: SequenceVoicing[]
  hits: SourceHit[]
}

const HIT_BEATS: Record<PatternId, number> = { block: 0, beat4: 1, beat8: 0.5, arpeggio: 2, split: 1 }

/** 곡의 코드 줄들을 재생·표시에 필요한 모양으로 펼친다. */
export function buildSource(lines: readonly { chords: string }[], bpm: number, beatsPerBar: number, options: SourceOptions): SongSource {
  const plain = buildTimeline(lines, beatsPerBar)
  const shift = options.transpose ?? 0
  const timeline = shift ? mapChords(plain, (chords) => transposeBySemitones(chords, shift)) : plain
  const runs: Run[] = []
  const runOfSegment: number[] = []
  for (const seg of timeline.segments) {
    if (seg.chord && !seg.held) runs.push({ start: seg.start, beats: seg.beats, chord: seg.chord })
    else if (runs.length) runs[runs.length - 1].beats += seg.beats
    runOfSegment.push(runs.length - 1)
  }
  const voicings = voiceSequence(runs.map((r) => r.chord), options)
  const hits: SourceHit[] = runs.flatMap((run, i) =>
    patternHits(options.pattern, run.start, run.beats, voicings[i].notes).map((h) => ({
      ...h, beats: options.pattern === 'block' ? run.beats : HIT_BEATS[options.pattern],
    })),
  )
  return { timeline, bpm, runs, runOfSegment, voicings, hits }
}
