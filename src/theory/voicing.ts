import { chordTones, type Chord, type ChordTone } from './chord'
import { pitchClass, type PitchName } from './note'

/** 건반에 놓인 구성음 */
export interface VoicedNote {
  midi: number
  name: PitchName
  /** 코드 구성음이면 그 정보, 슬래시 코드의 베이스음이면 null */
  tone: ChordTone | null
  isRoot: boolean
  isBass: boolean
}

export interface VoicingOptions {
  /** 0 = 기본 자리, 1 = 1전위 … */
  inversion?: number
  /** 건반 화면이 시작하는 옥타브 (C3 부터면 3). 코드는 그 위 두 옥타브 안에 놓인다. */
  baseOctave?: number
}

/** 전위 가능한 횟수 (구성음 수 - 1, 최대 3) */
export function inversionCount(chord: Chord): number {
  return Math.min(chordTones(chord).length - 1, 3)
}

/**
 * 코드를 건반에 놓는다.
 * - 근음은 F~B 면 baseOctave, C~E 면 그 위 옥타브에 둔다 (화면 가운데에 오도록).
 * - n전위는 아래쪽 구성음 n개를 한 옥타브 올린다.
 * - 슬래시 코드의 베이스음은 가장 낮은 구성음 바로 아래에 둔다.
 * 돌려주는 순서는 낮은 음부터.
 */
export function voiceChord(chord: Chord, options: VoicingOptions = {}): VoicedNote[] {
  const baseOctave = options.baseOctave ?? 3
  const tones = chordTones(chord)
  const inversion = Math.max(0, Math.min(options.inversion ?? 0, inversionCount(chord)))
  const low = 12 * (baseOctave + 1)                 // 화면 맨 왼쪽 C
  const high = low + 35                             // 세 옥타브의 마지막 B

  const rootPc = pitchClass(chord.root)
  const rootMidi = low + rootPc + (rootPc < 5 ? 12 : 0)
  const midis = tones.map((t) => rootMidi + t.interval.semitones)
  for (let i = 0; i < inversion; i++) midis[i] += 12
  if (Math.max(...midis) > high) for (let i = 0; i < midis.length; i++) midis[i] -= 12

  const notes: VoicedNote[] = tones.map((tone, i) => ({
    midi: midis[i], name: tone.name, tone, isRoot: i === 0, isBass: false,
  }))

  if (chord.bass) {
    const lowest = Math.min(...midis)
    let bassMidi = lowest - (((lowest - pitchClass(chord.bass)) % 12) + 12) % 12
    if (bassMidi === lowest) bassMidi -= 12
    if (bassMidi < low) {
      // 아래에 자리가 없으면 전체를 한 옥타브 올릴 수 있는지 본다
      if (Math.max(...midis) + 12 <= high) {
        notes.forEach((n) => { n.midi += 12 })
        bassMidi += 12
      }
    }
    if (bassMidi >= low) notes.push({ midi: bassMidi, name: chord.bass, tone: null, isRoot: false, isBass: true })
  }

  return notes.sort((a, b) => a.midi - b.midi)
}
