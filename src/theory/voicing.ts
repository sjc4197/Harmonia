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

/* ---------- 이어지는 코드들: 왼손 근음과 가까운 자리 ---------- */

export interface SequenceOptions {
  baseOctave?: number
  /** 앞 코드에서 손이 가장 적게 움직이는 자리(전위)를 고른다 */
  smooth?: boolean
  /** 오른손 코드 아래에 왼손 근음(슬래시 코드는 베이스음)을 둔다 */
  leftHand?: boolean
}

export interface SequenceVoicing {
  notes: VoicedNote[]
  /** 오른손이 잡은 자리: 0 = 기본 자리, 1 = 1전위 … */
  inversion: number
}

/** 근음 위치 규칙에 따라 기본 자리의 건반 번호를 구한다 */
function rootPositionMidis(chord: Chord, low: number): number[] {
  const rootPc = pitchClass(chord.root)
  const rootMidi = low + rootPc + (rootPc < 5 ? 12 : 0)
  return chordTones(chord).map((t) => rootMidi + t.interval.semitones)
}

/** 두 손 모양 사이의 거리: 각 음에서 상대 쪽 가장 가까운 음까지의 거리를 모두 더한다 */
function handDistance(a: number[], b: number[]): number {
  const near = (x: number, ys: number[]) => Math.min(...ys.map((y) => Math.abs(x - y)))
  return a.reduce((sum, x) => sum + near(x, b), 0) + b.reduce((sum, y) => sum + near(y, a), 0)
}

const center = (midis: number[]) => midis.reduce((a, b) => a + b, 0) / midis.length

/** pc 음높이를 가진 건반 중 limit 보다 낮으면서 가장 높은 것 */
function highestBelow(pc: number, limit: number): number {
  return limit - 1 - ((((limit - 1 - pc) % 12) + 12) % 12)
}

/**
 * 코드 진행 전체를 건반에 놓는다.
 * - smooth: 둘째 코드부터는 모든 전위·옥타브 가운데 앞 코드와 가장 가까운 자리를 고른다.
 * - leftHand: 오른손 아래에 근음(또는 슬래시 코드의 베이스음)을 하나 더 둔다.
 */
export function voiceSequence(chords: Chord[], options: SequenceOptions = {}): SequenceVoicing[] {
  const baseOctave = options.baseOctave ?? 3
  const low = 12 * (baseOctave + 1)
  const high = low + 35
  const result: SequenceVoicing[] = []
  let previous: number[] | null = null
  let anchor = 0

  for (const chord of chords) {
    const tones = chordTones(chord)
    const base = rootPositionMidis(chord, low)
    const bassName = chord.bass ?? (options.leftHand ? chord.root : null)
    const bassUnder = (midis: number[]) => (bassName ? highestBelow(pitchClass(bassName), Math.min(...midis)) : null)
    // 후보: 모든 전위 × 옥타브. 화면 안에 들어오고, 왼손 음이 필요하면 그 자리도 남아야 한다
    const candidates: { midis: number[]; inversion: number }[] = []
    for (let inversion = 0; inversion < tones.length; inversion++) {
      const turned = base.map((m, i) => (i < inversion ? m + 12 : m))
      for (const shift of [-12, 0, 12]) {
        const midis = turned.map((m) => m + shift)
        const bass = bassUnder(midis)
        if (Math.min(...midis) >= low && Math.max(...midis) <= high && (bass === null || bass >= low)) candidates.push({ midis, inversion })
      }
    }

    // 기본은 기본 자리. 평소 위치에 왼손 자리가 없으면 한 옥타브 옮긴 기본 자리를 쓴다
    let pick = candidates
      .filter((c) => c.inversion === 0)
      .reduce<(typeof candidates)[number] | null>((best, c) => (!best || Math.abs(c.midis[0] - base[0]) < Math.abs(best.midis[0] - base[0]) ? c : best), null) ?? candidates[0]
    if (options.smooth && previous) {
      const prev = previous
      const score = (c: { midis: number[]; inversion: number }) =>
        handDistance(c.midis, prev) + 0.15 * Math.abs(center(c.midis) - anchor) + 0.01 * c.inversion
      pick = candidates.reduce((best, c) => (score(c) < score(best) ? c : best))
    }
    if (!previous) anchor = center(pick.midis)
    previous = pick.midis

    const notes: VoicedNote[] = tones.map((tone, i) => ({
      midi: pick.midis[i], name: tone.name, tone, isRoot: i === 0, isBass: false,
    }))
    const bassMidi = bassUnder(pick.midis)
    if (bassName && bassMidi !== null) notes.push({ midi: bassMidi, name: bassName, tone: null, isRoot: false, isBass: true })
    result.push({ notes: notes.sort((a, b) => a.midi - b.midi), inversion: pick.inversion })
  }
  return result
}
