import { describe, expect, it } from 'vitest'
import {
  CHORD_TYPES, PROGRESSION_PRESETS, ROOTS, chordName, parseChordList, parsePitchName, pitchClass, presetChords,
  transposeFromC, voiceSequence, type Chord,
} from './index'

const chords = (text: string) => parseChordList(text).chords
const names = (list: Chord[]) => list.map(chordName).join(' ')
const right = (v: { notes: { midi: number; isBass: boolean }[] }) => v.notes.filter((n) => !n.isBass).map((n) => n.midi)

describe('조 옮기기', () => {
  it('C 조의 진행을 다른 조로 옮기면 표기도 그 조에 맞는다', () => {
    const base = chords('C G Am F')
    expect(names(transposeFromC(base, parsePitchName('G')!))).toBe('G D Em C')
    expect(names(transposeFromC(base, parsePitchName('Eb')!))).toBe('E♭ B♭ Cm A♭')
    expect(names(transposeFromC(base, parsePitchName('F#')!))).toBe('F♯ C♯ D♯m B')
    expect(names(transposeFromC(chords('C/E Dm7 G7'), parsePitchName('A')!))).toBe('A/C♯ Bm7 E7')
  })

  it('모든 조에서 음높이 간격이 유지된다', () => {
    const base = chords('C G Am Em F C F G')
    for (const key of ROOTS) {
      transposeFromC(base, key).forEach((c, i) => {
        expect((pitchClass(c.root) - pitchClass(key) + 12) % 12).toBe(pitchClass(base[i].root))
      })
    }
  })

  it('대표 진행은 모두 읽을 수 있는 코드로 되어 있다', () => {
    for (const preset of PROGRESSION_PRESETS) {
      expect(presetChords(preset).length).toBe(preset.inC.split(' ').length)
    }
    expect(names(presetChords(PROGRESSION_PRESETS.find((p) => p.id === 'oudou')!))).toBe('F G Em Am')
  })
})

describe('이어지는 코드의 자리', () => {
  it('옵션이 없으면 모두 기본 자리', () => {
    const v = voiceSequence(chords('C G Am F'))
    expect(v.map((x) => x.inversion)).toEqual([0, 0, 0, 0])
    expect(v.map(right)).toEqual([[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]])
  })

  it('가까운 자리: 손이 덜 움직이는 전위를 고른다', () => {
    const plain = voiceSequence(chords('C G Am F'))
    const smooth = voiceSequence(chords('C G Am F'), { smooth: true })
    const travel = (v: typeof plain) => v.slice(1).reduce((sum, x, i) => sum + Math.abs(right(x)[0] - right(v[i])[0]), 0)
    expect(right(smooth[0])).toEqual([60, 64, 67])
    expect(right(smooth[1])).toEqual([59, 62, 67])        // G 1전위: 솔을 그대로 두고 두 음만 반음·온음 이동
    expect(smooth[1].inversion).toBe(1)
    expect(right(smooth[2])).toEqual([60, 64, 69])        // Am 1전위
    expect(right(smooth[3])).toEqual([60, 65, 69])        // F 2전위
    expect(travel(smooth)).toBeLessThan(travel(plain))
  })

  it('왼손 근음: 오른손 아래에 근음 하나, 슬래시 코드는 베이스음', () => {
    const v = voiceSequence(chords('C G/B Am F'), { leftHand: true })
    v.forEach((x) => {
      const bass = x.notes.filter((n) => n.isBass)
      expect(bass).toHaveLength(1)
      expect(bass[0].midi).toBeLessThan(Math.min(...right(x)))
    })
    expect(v[0].notes[0].midi).toBe(48)
    expect(pitchClass(v[1].notes[0].name)).toBe(11)
  })

  it('모든 코드가 두 옵션을 켠 채로 건반 범위 안에 놓인다', () => {
    for (const baseOctave of [2, 3, 4]) {
      const low = 12 * (baseOctave + 1)
      const all: Chord[] = ROOTS.flatMap((root) => CHORD_TYPES.map((t) => ({ root, type: t.id })))
      const voiced = voiceSequence(all, { baseOctave, smooth: true, leftHand: true })
      voiced.forEach((v, i) => {
        const ms = v.notes.map((n) => n.midi)
        expect(Math.min(...ms)).toBeGreaterThanOrEqual(low)
        expect(Math.max(...ms)).toBeLessThanOrEqual(low + 35)
        expect(new Set(ms).size).toBe(ms.length)
        expect(v.notes.filter((n) => n.isBass)).toHaveLength(1)
        v.notes.forEach((n) => expect(((n.midi % 12) + 12) % 12).toBe(pitchClass(n.name)))
        expect(v.notes.filter((n) => !n.isBass)).toHaveLength(CHORD_TYPES.find((t) => t.id === all[i].type)!.intervals.length)
      })
    }
  })
})
