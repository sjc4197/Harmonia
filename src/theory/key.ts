import type { Chord } from './chord'
import { transpose, type Interval } from './interval'
import { LETTERS, pitchClass, type PitchName } from './note'

/** C 에서 key 까지의 음정. 조를 옮길 때 쓴다. */
export function intervalFromC(key: PitchName): Interval {
  return { degree: LETTERS.indexOf(key.letter) + 1, semitones: pitchClass(key), label: '', ko: '' }
}

/** 코드를 음정만큼 옮긴다 (근음과 베이스음의 표기를 함께 옮긴다). */
export function transposeChord(chord: Chord, interval: Interval): Chord {
  const moved: Chord = { root: transpose(chord.root, interval), type: chord.type }
  if (chord.bass) moved.bass = transpose(chord.bass, interval)
  return moved
}

/** C 조로 적은 코드들을 key 조로 옮긴다. */
export function transposeFromC(chords: Chord[], key: PitchName): Chord[] {
  const interval = intervalFromC(key)
  return chords.map((c) => transposeChord(c, interval))
}
