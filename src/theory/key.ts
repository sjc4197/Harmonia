import type { Chord } from './chord'
import { transpose, type Interval } from './interval'
import { LETTERS, letterPitchClass, pitchClass, type PitchName } from './note'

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

/* ---------- 키 올리기·내리기 (반음 단위) ---------- */

/** 반음 수마다 쓸 수 있는 두 가지 음정 표기 (예: 반음 1개 = 단2도 또는 증1도) */
const SPELLINGS: Record<number, [number, number]> = {
  0: [1, 1], 1: [2, 1], 2: [2, 3], 3: [3, 2], 4: [3, 4], 5: [4, 3],
  6: [5, 4], 7: [5, 6], 8: [6, 5], 9: [6, 7], 10: [7, 6], 11: [7, 1],
}

const spellingCost = (chords: Chord[]) =>
  chords.reduce((sum, c) => {
    const accs = [c.root.acc, c.bass?.acc ?? 0]
    return sum + accs.reduce((s, a) => s + Math.abs(a) + (Math.abs(a) > 1 ? 10 : 0), 0)
  }, 0)

/**
 * 코드들을 반음 단위로 옮긴다. 같은 음높이라도 표기가 두 가지 있을 수 있으므로
 * (D♭ 조 / C♯ 조) 곡 전체에서 변화표가 더 적게 나오는 쪽을 고른다.
 */
export function transposeBySemitones(chords: Chord[], semitones: number): Chord[] {
  const n = ((semitones % 12) + 12) % 12
  if (n === 0) return chords
  const options = [...new Set(SPELLINGS[n])].map((degree) => {
    const interval: Interval = { degree, semitones: n, label: '', ko: '' }
    return chords.map((c) => transposeChord(c, interval))
  })
  const best = options.reduce((a, o) => (spellingCost(o) < spellingCost(a) ? o : a))
  // 샵 코드와 플랫 코드가 섞인 곡은 한 가지 표기로 다 맞출 수 없다. 겹변화표가 남은 음만 쉬운 이름으로 바꾼다
  return best.map((c) => ({ ...c, root: simplify(c.root), ...(c.bass ? { bass: simplify(c.bass) } : {}) }))
}

/** 겹올림·겹내림표가 붙은 음이름을 같은 건반의 쉬운 이름으로 바꾼다 (F♯♯ → G, B♭♭ → A) */
function simplify(p: PitchName): PitchName {
  if (Math.abs(p.acc) < 2) return p
  const pc = pitchClass(p)
  const natural = LETTERS.find((l) => letterPitchClass(l) === pc)
  if (natural) return { letter: natural, acc: 0 }
  return p.acc > 0
    ? { letter: LETTERS.find((l) => letterPitchClass(l) === (pc + 11) % 12)!, acc: 1 }
    : { letter: LETTERS.find((l) => letterPitchClass(l) === (pc + 1) % 12)!, acc: -1 }
}
