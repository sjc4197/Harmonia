import { LETTERS, letterPitchClass, pitchClass, type PitchName } from './note'

/** 음정 = 도수(글자 사이 거리) + 반음 수. 둘 다 있어야 이명동음을 구분할 수 있다. */
export interface Interval {
  /** 1 = 같은 음, 3 = 3도, 9 = 9도 */
  degree: number
  semitones: number
  /** 화면 표시: ♭3, ♯5 */
  label: string
  ko: string
}

const def = (degree: number, semitones: number, label: string, ko: string): Interval => ({ degree, semitones, label, ko })

export const INTERVALS = {
  '1': def(1, 0, '1', '근음'),
  '2': def(2, 2, '2', '장2도'),
  b3: def(3, 3, '♭3', '단3도'),
  '3': def(3, 4, '3', '장3도'),
  '4': def(4, 5, '4', '완전4도'),
  b5: def(5, 6, '♭5', '감5도'),
  '5': def(5, 7, '5', '완전5도'),
  '#5': def(5, 8, '♯5', '증5도'),
  '6': def(6, 9, '6', '장6도'),
  bb7: def(7, 9, '♭♭7', '감7도'),
  b7: def(7, 10, '♭7', '단7도'),
  '7': def(7, 11, '7', '장7도'),
  '9': def(9, 14, '9', '장9도'),
  b9: def(9, 13, '♭9', '단9도'),
  '#9': def(9, 15, '♯9', '증9도'),
  '11': def(11, 17, '11', '완전11도'),
  '13': def(13, 21, '13', '장13도'),
  b13: def(13, 20, '♭13', '단13도'),
} as const satisfies Record<string, Interval>

export type IntervalId = keyof typeof INTERVALS

/** 음이름을 음정만큼 올린다. 글자는 도수로, 변화표는 반음 수로 정해진다. */
export function transpose(from: PitchName, interval: Interval): PitchName {
  const letter = LETTERS[(LETTERS.indexOf(from.letter) + interval.degree - 1) % 7]
  const target = (pitchClass(from) + interval.semitones) % 12
  const acc = ((target - letterPitchClass(letter) + 18) % 12) - 6
  return { letter, acc }
}

const GAP_KO: Record<number, string> = {
  1: '단2도', 2: '장2도', 3: '단3도', 4: '장3도', 5: '완전4도', 6: '증4도', 7: '완전5도',
  8: '단6도', 9: '장6도', 10: '단7도', 11: '장7도',
}

/** 이웃한 두 구성음 사이 간격의 이름 */
export function gapName(semitones: number): string {
  return GAP_KO[semitones] ?? `반음 ${semitones}개`
}
