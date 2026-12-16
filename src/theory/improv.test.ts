import { describe, expect, it } from 'vitest'
import {
  ROOTS, SCALE_TYPES, chordName, commonTones, connect, formatPitchName, guideTones, noteRole, parseChordSymbol, parsePitchName,
  pitchClass, roleMap, scaleTones, voiceChord, type Chord, type ScaleId,
} from './index'

const key = (s: string) => parsePitchName(s)!
const chord = (s: string): Chord => parseChordSymbol(s)!
const spell = (k: string, id: ScaleId) => scaleTones(key(k), id).map((t) => formatPitchName(t.name)).join(' ')

describe('스케일', () => {
  it.each<[string, ScaleId, string]>([
    ['C', 'major', 'C D E F G A B'],
    ['E♭', 'major', 'E♭ F G A♭ B♭ C D'],
    ['F♯', 'major', 'F♯ G♯ A♯ B C♯ D♯ E♯'],
    ['A', 'naturalMinor', 'A B C D E F G'],
    ['A', 'harmonicMinor', 'A B C D E F G♯'],
    ['A', 'melodicMinor', 'A B C D E F♯ G♯'],
    ['F♯', 'harmonicMinor', 'F♯ G♯ A B C♯ D E♯'],
    ['C', 'majorPentatonic', 'C D E G A'],
    ['A', 'minorPentatonic', 'A C D E G'],
    ['C', 'blues', 'C E♭ F G♭ G B♭'],
    ['E', 'blues', 'E G A B♭ B D'],
  ])('%s %s = %s', (k, id, notes) => {
    expect(spell(k, id)).toBe(notes)
  })

  it('모든 키 × 모든 스케일: 음높이가 정확하고 글자가 겹치지 않는다 (블루스의 ♭5 만 예외)', () => {
    for (const root of ROOTS) for (const s of SCALE_TYPES) {
      const tones = scaleTones(root, s.id)
      tones.forEach((t, i) => {
        expect((t.pc - pitchClass(root) + 12) % 12).toBe(s.steps[i][1])
        expect(Math.abs(t.name.acc)).toBeLessThanOrEqual(2)
      })
      const letters = tones.map((t) => t.name.letter)
      expect(new Set(letters).size).toBe(s.id === 'blues' ? letters.length - 1 : letters.length)
    }
  })
})

describe('음의 역할', () => {
  const C = scaleTones(key('C'), 'major')
  const role = (pc: number, c: string, scale = C, id: ScaleId = 'major') => noteRole(pc, chord(c), scale, id)

  it('Cmaj7 위 C 메이저: 코드톤, 텐션, 피할 음, 스케일 밖', () => {
    expect(role(0, 'Cmaj7')).toMatchObject({ role: 'root', chordDegree: '1' })
    expect(role(4, 'Cmaj7')).toMatchObject({ role: 'chord', chordDegree: '3' })
    expect(role(2, 'Cmaj7')).toMatchObject({ role: 'tension', tension: '9', scaleDegree: '2' })
    expect(role(9, 'Cmaj7')).toMatchObject({ role: 'tension', tension: '13' })
    expect(role(5, 'Cmaj7')).toMatchObject({ role: 'avoid', tension: '11' })      // 코드톤 E 반음 위
    expect(role(1, 'Cmaj7')).toMatchObject({ role: 'outside' })
    expect(formatPitchName(role(1, 'Cmaj7').name)).toBe('C♯')
  })

  it('G7 위에서는 C 가 피할 음, Dm7 위에서는 피할 음이 없다', () => {
    expect(role(0, 'G7').role).toBe('avoid')
    expect(roleMap(chord('Dm7'), C, 'major').filter((r) => r.role === 'avoid')).toHaveLength(0)
  })

  it('Am7 위 A 내추럴 마이너: F(♭13)는 피할 음', () => {
    const Am = scaleTones(key('A'), 'naturalMinor')
    expect(role(5, 'Am7', Am, 'naturalMinor')).toMatchObject({ role: 'avoid', tension: '♭13' })
    expect(role(11, 'Am7', Am, 'naturalMinor')).toMatchObject({ role: 'tension', tension: '9' })
  })

  it('블루스의 ♭5 는 블루 노트', () => {
    const blues = scaleTones(key('C'), 'blues')
    const r = noteRole(6, chord('C7'), blues, 'blues')
    expect(r.role).toBe('blue')
    expect(formatPitchName(r.name)).toBe('G♭')
  })

  it('가장 가까운 코드톤을 위아래로 알려 준다', () => {
    const r = role(1, 'C')                                // C♯: 아래 C(반음), 위 E(3반음)
    expect([formatPitchName(r.below.name), r.down, formatPitchName(r.above.name), r.up]).toEqual(['C', 1, 'E', 3])
  })

  it('플랫 키에서 스케일 밖 음은 플랫으로', () => {
    const F = scaleTones(key('F'), 'major')
    expect(formatPitchName(noteRole(6, chord('F'), F, 'major').name)).toBe('G♭')
  })

  it('열두 음 모두 역할이 하나씩', () => {
    for (const root of ROOTS) for (const id of ['major', 'blues', 'harmonicMinor'] as ScaleId[]) {
      const map = roleMap({ root, type: '7' }, scaleTones(root, id), id)
      expect(map).toHaveLength(12)
      expect(map.filter((r) => r.role === 'root')).toHaveLength(1)
    }
  })
})

describe('연결 안내', () => {
  it('공통음과 가이드톤', () => {
    expect(commonTones(chord('Dm7'), chord('G7')).map((t) => formatPitchName(t.name))).toEqual(['D', 'F'])
    expect(guideTones(chord('G7')).map((t) => formatPitchName(t.name))).toEqual(['B', 'F'])
    expect(guideTones(chord('Csus4')).map((t) => formatPitchName(t.name))).toEqual(['F'])
  })

  it('Dm7 → G7: D·F 는 그대로, A 는 G 로, C 는 B 로', () => {
    const from = voiceChord(chord('Dm7')).map((n) => n.midi)            // 62 65 69 72
    const moves = connect(from, chord('G7'))
    expect(moves.map((m) => `${formatPitchName(m.to.name)}${m.step >= 0 ? '+' : ''}${m.step}`)).toEqual(['D+0', 'F+0', 'G-2', 'B-1'])
  })

  it('C → F: 다음 코드의 음을 빠짐없이 맡는다', () => {
    const moves = connect(voiceChord(chord('C')).map((n) => n.midi), chord('F'))
    expect(new Set(moves.map((m) => chordName({ root: m.to.name, type: 'M' }))).size).toBe(3)
    expect(moves.reduce((s, m) => s + Math.abs(m.step), 0)).toBe(3)    // C 그대로, E→F +1, G→A +2
  })

  it('음 수가 달라도 동작한다', () => {
    expect(connect(voiceChord(chord('C')).map((n) => n.midi), chord('G7'))).toHaveLength(3)
    expect(connect(voiceChord(chord('C9')).map((n) => n.midi), chord('F'))).toHaveLength(5)
    expect(connect([], chord('F'))).toEqual([])
  })
})
