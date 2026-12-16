/** 음이름: 글자 + 변화표. C♯ 과 D♭ 은 같은 건반이지만 다른 음이름으로 다룬다. */

export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'

export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PC: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export interface PitchName {
  letter: Letter
  /** 변화표. -2 겹내림, -1 내림, 0 제자리, 1 올림, 2 겹올림 */
  acc: number
}

/** 0(C) ~ 11(B) */
export function pitchClass(p: PitchName): number {
  return (((LETTER_PC[p.letter] + p.acc) % 12) + 12) % 12
}

export function letterPitchClass(letter: Letter): number {
  return LETTER_PC[letter]
}

/** 'C#', 'Db', 'F##', 'E♭', 'Bbb' 같은 표기를 읽는다. 읽을 수 없으면 null. */
export function parsePitchName(text: string): PitchName | null {
  const m = /^([A-Ga-g])([#♯b♭x𝄪𝄫]*)$/u.exec(text.trim())
  if (!m) return null
  let acc = 0
  for (const ch of m[2]) {
    if (ch === '#' || ch === '♯') acc += 1
    else if (ch === 'b' || ch === '♭') acc -= 1
    else if (ch === 'x' || ch === '𝄪') acc += 2
    else if (ch === '𝄫') acc -= 2
  }
  if (acc < -2 || acc > 2) return null
  return { letter: m[1].toUpperCase() as Letter, acc }
}

export function accidentalText(acc: number): string {
  return acc > 0 ? '♯'.repeat(acc) : '♭'.repeat(-acc)
}

/** 화면 표시용: C♯, E♭ */
export function formatPitchName(p: PitchName): string {
  return p.letter + accidentalText(p.acc)
}

/** 저장·주소용: C#, Eb */
export function pitchNameKey(p: PitchName): string {
  return p.letter + (p.acc > 0 ? '#'.repeat(p.acc) : 'b'.repeat(-p.acc))
}

export function samePitchName(a: PitchName, b: PitchName): boolean {
  return a.letter === b.letter && a.acc === b.acc
}

/** 루트로 고를 수 있는 17개 음이름 */
export const ROOTS: readonly PitchName[] = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B',
].map((s) => parsePitchName(s)!)

/* ---------- MIDI 번호: 건반 위치·소리·MIDI 입력이 모두 이 번호를 쓴다 ---------- */

const BLACK = new Set([1, 3, 6, 8, 10])

export function isBlackKey(midi: number): boolean {
  return BLACK.has(((midi % 12) + 12) % 12)
}

/** 가온 다(C4) = 60 */
export function midiOctave(midi: number): number {
  return Math.floor(midi / 12) - 1
}

/** A4(69) = 440Hz, 평균율 */
export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/** 흰 건반의 음이름 (검은 건반이면 null) */
export function whiteKeyLetter(midi: number): Letter | null {
  const pc = ((midi % 12) + 12) % 12
  return LETTERS.find((l) => LETTER_PC[l] === pc) ?? null
}
