import { describe, expect, it } from 'vitest'
import { CHORD_TYPES, ROOTS, chordName, identifyChord, pitchClass, voiceChord } from './index'

// C4 = 60
const names = (midis: number[]) => identifyChord(midis).map(chordName)

describe('identifyChord', () => {
  it('기본 자리 코드', () => {
    expect(names([60, 64, 67])[0]).toBe('C')
    expect(names([57, 60, 64])[0]).toBe('Am')
    expect(names([62, 65, 69, 72])[0]).toBe('Dm7')
    expect(names([67, 71, 74, 77])[0]).toBe('G7')
    expect(names([60, 64, 67, 71])[0]).toBe('Cmaj7')
  })

  it('옥타브와 겹친 음은 상관없다', () => {
    expect(names([48, 64, 67, 72, 76])[0]).toBe('C')
    expect(names([67, 60, 64])[0]).toBe('C')     // 누른 순서와 무관
  })

  it('가장 낮은 음이 근음이 아니면 슬래시 코드', () => {
    expect(names([64, 67, 72])[0]).toBe('C/E')
    expect(names([55, 60, 64])[0]).toBe('C/G')
    expect(names([59, 62, 65, 67])[0]).toBe('G7/B')
  })

  it('나머지가 코드이고 맨 아래 음이 코드에 없으면 베이스를 따로 둔 슬래시 코드', () => {
    expect(names([55, 65, 69, 72])[0]).toBe('F/G')
    expect(names([50, 60, 64, 67])[0]).toBe('C/D')
    expect(names([58, 68, 72, 75])[0]).toBe('A♭/B♭')
  })

  it('같은 음으로 된 다른 이름도 함께', () => {
    expect(names([60, 64, 67, 69])).toEqual(['C6', 'Am7/C'])
    expect(names([57, 60, 64, 67])).toEqual(['Am7', 'C/A', 'C6/A'])
    expect(names([60, 62, 67])).toEqual(['Csus2', 'Gsus4/C'])
  })

  it('변화표가 적은 쪽으로 읽는다', () => {
    expect(names([61, 65, 68])[0]).toBe('D♭')
    expect(names([61, 64, 68])[0]).toBe('C♯m')
    expect(names([63, 67, 70])[0]).toBe('E♭')
    expect(names([66, 70, 73, 76])[0]).toBe('F♯7')
    expect(names([60, 63, 66, 69])[0]).toBe('Cdim7')
    expect(names([60, 64, 68])).toEqual(['Caug', 'Eaug/C', 'A♭aug/C'])
  })

  it('텐션 코드', () => {
    expect(names([62, 65, 69, 72, 76])[0]).toBe('Dm9')
    expect(names([67, 71, 74, 77, 80])[0]).toBe('G7(♭9)')
    expect(names([67, 72, 74, 77])[0]).toBe('G7sus4')
  })

  it('맞는 코드가 없으면 빈 목록', () => {
    expect(names([60, 61, 62])).toEqual([])
    expect(names([60, 62, 64])).toEqual([])
    expect(names([60, 64, 66, 67])).toEqual([])   // C E F♯ G: 맨 아래 C 를 빼도 코드가 아님
    expect(names([60, 64, 70])).toEqual([])       // 5음이 빠진 C7 은 C7 로 보지 않는다
  })

  it('서로 다른 음이 3개 미만이면 빈 목록', () => {
    expect(names([60, 64])).toEqual([])
    expect(names([60, 72, 64])).toEqual([])
  })

  it('모든 근음·유형의 기본 자리를 그대로 알아본다', () => {
    for (const root of ROOTS) {
      for (const type of CHORD_TYPES) {
        const chord = { root, type: type.id }
        const midis = voiceChord(chord).map((n) => n.midi)
        const [first] = identifyChord(midis)
        expect(first && first.type === chord.type && pitchClass(first.root) === pitchClass(root) && !first.bass, chordName(chord)).toBe(true)
      }
    }
  })
})
