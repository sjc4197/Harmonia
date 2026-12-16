import { describe, expect, it } from 'vitest'
import { noteRole, parseChordSymbol, parsePitchName, scaleTones, type ScaleId } from '../../theory'
import { explain, roleLabel, rungLabel } from './explain'

const C = scaleTones(parsePitchName('C')!, 'major')
const info = (pc: number, chord: string, scale = C, id: ScaleId = 'major') => noteRole(pc, parseChordSymbol(chord)!, scale, id)
const ch = (s: string) => parseChordSymbol(s)!

describe('누른 음 설명', () => {
  it('코드톤: 근음, 3음, 7음은 각자 다르게', () => {
    expect(explain(info(2, 'Dm7'), ch('Dm7'))).toBe('Dm7의 근음. 가장 안정적이라 멜로디를 끝맺기 좋습니다.')
    expect(explain(info(5, 'Dm7'), ch('Dm7'))).toContain('♭3음. 코드가 밝은지 어두운지')
    expect(explain(info(0, 'Dm7'), ch('Dm7'))).toContain('♭7음. 다음 코드로 이끄는')
    expect(explain(info(9, 'Dm7'), ch('Dm7'))).toContain('5음. 코드와 잘 어울리는')
  })
  it('텐션: 가까운 안정적인 음을 알려 준다', () => {
    expect(explain(info(4, 'Dm7'), ch('Dm7'))).toBe('색을 더하는 음(9). 길게 머물러도 되고, 가까운 안정적인 음 D(레)나 F(파)로 이어 가면 풀립니다.')
  })
  it('피할 음: 부딪히는 음과 풀어 가는 방향', () => {
    expect(explain(info(5, 'Cmaj7'), ch('Cmaj7'))).toBe('안정적인 음 E(미)와 반음으로 부딪혀 길게 끌면 어색합니다(11). 짧게 지나가거나 E(미)로 내려가세요.')
  })
  it('스케일 밖: 반음 옆 코드톤으로', () => {
    expect(explain(info(1, 'Dm7'), ch('Dm7'))).toBe('스케일 밖의 음. 반음 위 D(레)로 바로 가면 꾸밈음이 됩니다.')
    expect(explain(info(8, 'G7'), ch('G7'))).toBe('스케일 밖의 음. 반음 아래 G(솔)로 바로 가면 꾸밈음이 됩니다.')
    expect(explain(info(3, 'C'), ch('C'))).toContain('반음 위 E(미)로')
  })
  it('블루 노트', () => {
    const blues = scaleTones(parsePitchName('C')!, 'blues')
    expect(explain(info(6, 'C7', blues, 'blues'), ch('C7'))).toContain('블루 노트')
  })
  it('다음 코드에서의 역할을 덧붙인다', () => {
    expect(explain(info(0, 'Dm7'), ch('Dm7'), ch('G7'))).not.toContain('다음 코드 G7')     // C 는 G7 의 구성음이 아니다
    expect(explain(info(5, 'Dm7'), ch('Dm7'), ch('G7'))).toContain('다음 코드 G7에서는 ♭7음이 됩니다.')
    expect(explain(info(7, 'Dm7'), ch('Dm7'), ch('G7'))).toContain('다음 코드 G7에서는 근음이 됩니다.')
  })
  it('짧은 이름', () => {
    expect(roleLabel(info(2, 'Dm7'))).toBe('근음 · 안정')
    expect(roleLabel(info(5, 'Dm7'))).toBe('안정 · ♭3')
    expect(roleLabel(info(4, 'Dm7'))).toBe('색 · 9')
    expect(roleLabel(info(5, 'Cmaj7'))).toBe('짧게만')
    expect(rungLabel(info(5, 'Cmaj7'))).toEqual({ text: '짧게만', small: '11' })
    expect(rungLabel(info(1, 'Cmaj7'))).toEqual({ text: '' })
  })
})
