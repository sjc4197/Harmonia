import { accidentalText, type Letter, type PitchName } from './note'

const SOLFEGE: Record<Letter, string> = { C: '도', D: '레', E: '미', F: '파', G: '솔', A: '라', B: '시' }

/** 한글 계이름. C 를 '도'로 고정한다: C♯ → 도♯, E♭ → 미♭ */
export function solfege(p: PitchName): string {
  return SOLFEGE[p.letter] + accidentalText(p.acc)
}

export function letterSolfege(letter: Letter): string {
  return SOLFEGE[letter]
}
