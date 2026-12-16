import { describe, expect, it } from 'vitest'
import { sampleMap } from './samples'
import { parsePitchName, pitchClass } from '../theory'

describe('피아노 샘플', () => {
  it('파일 이름의 음이 배정된 MIDI 번호와 일치한다', () => {
    for (const [midi, file] of Object.entries(sampleMap())) {
      const m = /^([A-G]s?)(\d)\.mp3$/.exec(file)!
      const name = parsePitchName(m[1].replace('s', '#'))!
      expect(Number(midi)).toBe(12 * (Number(m[2]) + 1) + pitchClass(name))
    }
  })

  it('건반 범위(C2~B6)의 모든 음이 샘플에서 반음 1개 이내', () => {
    const midis = Object.keys(sampleMap()).map(Number)
    for (let midi = 36; midi <= 95; midi++) {
      expect(Math.min(...midis.map((s) => Math.abs(s - midi)))).toBeLessThanOrEqual(1)
    }
  })
})
