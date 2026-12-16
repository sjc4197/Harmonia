import { chordTones, type Chord, type ChordTone } from './chord'
import { LETTERS, letterPitchClass, pitchClass, type PitchName } from './note'
import { isBlueNote, type ScaleId, type ScaleTone } from './scale'

/**
 * 지금 코드와 스케일 위에서 음 하나가 맡는 역할.
 * - root / chord: 코드톤 (가장 안정)
 * - tension: 스케일 안의 음이지만 코드 밖 (9, 11, 13 … 색을 더한다)
 * - avoid: 스케일 안의 음이지만 코드톤 바로 반음 위라 길게 끌면 부딪힌다
 * - blue: 블루스 스케일의 ♭5
 * - outside: 스케일 밖 (옆 코드톤으로 바로 가면 꾸밈음)
 */
export type NoteRole = 'root' | 'chord' | 'tension' | 'avoid' | 'blue' | 'outside'

export interface RoleInfo {
  role: NoteRole
  pc: number
  /** 이 맥락에서 쓰는 음이름 (코드톤이면 코드의 표기, 스케일 음이면 스케일의 표기) */
  name: PitchName
  /** 코드톤일 때 코드 안의 도수: 1, ♭3, 5, ♭7 … */
  chordDegree?: string
  /** 코드 근음에서 센 음정 이름: 9, ♯11, ♭13 … (코드톤이 아닐 때) */
  tension?: string
  /** 스케일 안의 도수 (스케일 음일 때) */
  scaleDegree?: string
  /** 반음 위·아래의 가장 가까운 코드톤 */
  above: ChordTone
  below: ChordTone
  /** above·below 까지의 반음 수 */
  up: number
  down: number
}

const FROM_ROOT: Record<number, string> = { 0: '1', 1: '♭9', 2: '9', 3: '♯9', 4: '3', 5: '11', 6: '♯11', 7: '5', 8: '♭13', 9: '13', 10: '♭7', 11: '7' }

/** 스케일 밖 음의 이름: 키가 플랫 쪽이면 플랫, 아니면 샵 */
function plainName(pc: number, flats: boolean): PitchName {
  const natural = LETTERS.find((l) => letterPitchClass(l) === pc)
  if (natural) return { letter: natural, acc: 0 }
  return flats
    ? { letter: LETTERS.find((l) => letterPitchClass(l) === (pc + 1) % 12)!, acc: -1 }
    : { letter: LETTERS.find((l) => letterPitchClass(l) === (pc + 11) % 12)!, acc: 1 }
}

export function noteRole(pc: number, chord: Chord, scale: readonly ScaleTone[], scaleId: ScaleId): RoleInfo {
  const p = ((pc % 12) + 12) % 12
  const tones = chordTones(chord)
  const near = (dir: 1 | -1) => tones
    .map((t) => ({ t, d: (((pitchClass(t.name) - p) * dir) % 12 + 12) % 12 }))
    .filter((x) => x.d > 0)
    .sort((a, b) => a.d - b.d)[0] ?? { t: tones[0], d: 12 }
  const a = near(1), b = near(-1)
  const base = { pc: p, above: a.t, below: b.t, up: a.d, down: b.d }

  const tone = tones.find((t) => pitchClass(t.name) === p)
  if (tone) return { ...base, role: tone.index === 0 ? 'root' : 'chord', name: tone.name, chordDegree: tone.interval.label }

  const fromRoot = FROM_ROOT[(p - pitchClass(chord.root) + 12) % 12]
  const inScale = scale.find((s) => s.pc === p)
  if (inScale) {
    const info = { ...base, name: inScale.name, tension: fromRoot, scaleDegree: inScale.degree }
    if (isBlueNote(scaleId, inScale)) return { ...info, role: 'blue' }
    // 코드톤 바로 반음 위의 스케일 음은 부딪힌다 (예: C 코드의 F, G7 의 C)
    if (b.d === 1) return { ...info, role: 'avoid' }
    return { ...info, role: 'tension' }
  }
  const flats = scale.some((s) => s.name.acc < 0)
  return { ...base, role: 'outside', name: plainName(p, flats), tension: fromRoot }
}

/** 열두 음 모두의 역할 (음높이 0~11 순서) */
export function roleMap(chord: Chord, scale: readonly ScaleTone[], scaleId: ScaleId): RoleInfo[] {
  return Array.from({ length: 12 }, (_, pc) => noteRole(pc, chord, scale, scaleId))
}
