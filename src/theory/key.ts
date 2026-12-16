import type { Chord, ChordTypeId } from './chord'
import { parseChordList } from './parse'
import { transpose, type Interval } from './interval'
import { LETTERS, letterPitchClass, parsePitchName, pitchClass, pitchNameKey, type PitchName } from './note'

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

/** 장조의 조표 수 */
const KEY_SIGNATURE: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: 1, Bb: 2, Eb: 3, Ab: 4, Db: 5, Gb: 6, Cb: 7 }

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
  const home = chords.length ? guessKey(chords) : null
  const options = [...new Set(SPELLINGS[n])].map((degree) => {
    const interval: Interval = { degree, semitones: n, label: '', ko: '' }
    return { chords: chords.map((c) => transposeChord(c, interval)), key: home ? transpose(home, interval) : null }
  })
  // 표기 수가 같으면 조표가 적은 조(D♭ 조 > C♯ 조), 그것도 같으면 올릴 때는 샵 쪽, 내릴 때는 플랫 쪽
  const sig = (o: (typeof options)[number]) => (o.key ? KEY_SIGNATURE[pitchNameKey(o.key)] ?? 9 : 0)
  const lean = (o: (typeof options)[number]) => o.chords.reduce((sum, c) => sum + c.root.acc, 0) * (semitones > 0 ? -1 : 1)
  const best = options.reduce((a, o) => {
    const d = spellingCost(o.chords) - spellingCost(a.chords) || sig(o) - sig(a) || lean(o) - lean(a)
    return d < 0 ? o : a
  }).chords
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

/* ---------- 곡의 조 짐작과 그 조의 코드들 ---------- */

type Quality = 'maj' | 'min' | 'dim' | 'any'

const QUALITY: Record<ChordTypeId, Quality> = {
  M: 'maj', m: 'min', dim: 'dim', aug: 'any', '7': 'maj', maj7: 'maj', m7: 'min', sus4: 'any', sus2: 'any',
  '6': 'maj', m6: 'min', dim7: 'dim', m7b5: 'dim', mM7: 'min', add9: 'maj', '9': 'maj',
  '7sus4': 'any', madd9: 'min', '69': 'maj', m9: 'min', maj9: 'maj', m7add11: 'min', m11: 'min', '11': 'maj',
  '7b9': 'maj', '7s9': 'maj', '7add13': 'maj', '13': 'maj', '7b13': 'maj', aug7: 'any',
}

/** 장조의 1~7도 코드: [근음까지 반음 수, 성격] */
const DEGREES: [number, Quality][] = [[0, 'maj'], [2, 'min'], [4, 'min'], [5, 'maj'], [7, 'maj'], [9, 'min'], [11, 'dim']]

const MAJOR_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'].map((k) => parsePitchName(k)!)

/**
 * 코드들이 가장 많이 들어맞는 장조를 고른다. 첫 코드와 끝 코드가 으뜸화음이면 조금 더 쳐 준다.
 * (나란한조인 단조는 같은 코드를 쓰므로 장조 이름으로 돌려준다)
 */
export function guessKey(chords: Chord[]): PitchName {
  let best = MAJOR_KEYS[0], bestScore = -1
  for (const key of MAJOR_KEYS) {
    const k = pitchClass(key)
    let score = 0
    chords.forEach((c, i) => {
      const degree = (pitchClass(c.root) - k + 12) % 12
      const quality = QUALITY[c.type]
      const fit = DEGREES.find(([d]) => d === degree)
      if (fit && (quality === 'any' || quality === fit[1])) score += 1
      if ((i === 0 || i === chords.length - 1) && ((degree === 0 && quality === 'maj') || (degree === 9 && quality === 'min'))) score += 0.5
    })
    if (score > bestScore) { best = key; bestScore = score }
  }
  return best
}

/** 그 조에서 자주 쓰는 코드: 1~7도 화음과 5도 세븐 */
export function diatonicChords(key: PitchName): Chord[] {
  return transposeBySemitones(parseChordList('C Dm Em F G Am Bm7b5 G7').chords, pitchClass(key))
}
