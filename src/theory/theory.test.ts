import { describe, expect, it } from 'vitest'
import {
  CHORD_TYPES, ROOTS, chordName, chordTones, formatPitchName, fromChordData, inversionCount, isBlackKey,
  midiToFrequency, parseChordList, parseChordSymbol, parsePitchName, pitchClass, solfege, toChordData,
  voiceChord, INTERVALS, type Chord, type ChordTypeId,
} from './index'

const chord = (symbol: string): Chord => {
  const c = parseChordSymbol(symbol)
  if (!c) throw new Error(`읽을 수 없는 코드: ${symbol}`)
  return c
}
const spell = (symbol: string) => chordTones(chord(symbol)).map((t) => formatPitchName(t.name)).join(' ')
const midis = (symbol: string, inversion = 0, baseOctave = 3) =>
  voiceChord(chord(symbol), { inversion, baseOctave }).map((n) => n.midi)

describe('구성음 표기', () => {
  it.each([
    ['C', 'C E G'],
    ['Cm', 'C E♭ G'],
    ['Cdim', 'C E♭ G♭'],
    ['Caug', 'C E G♯'],
    ['C7', 'C E G B♭'],
    ['Cmaj7', 'C E G B'],
    ['Cm7', 'C E♭ G B♭'],
    ['Csus4', 'C F G'],
    ['Csus2', 'C D G'],
    ['C6', 'C E G A'],
    ['Cm6', 'C E♭ G A'],
    ['Cdim7', 'C E♭ G♭ B♭♭'],
    ['Cm7b5', 'C E♭ G♭ B♭'],
    ['CmM7', 'C E♭ G B'],
    ['Cadd9', 'C E G D'],
    ['C9', 'C E G B♭ D'],
    ['F#', 'F♯ A♯ C♯'],
    ['Gb', 'G♭ B♭ D♭'],
    ['C#', 'C♯ E♯ G♯'],
    ['Db', 'D♭ F A♭'],
    ['D#aug', 'D♯ F♯♯ A♯♯'],
    ['Dbdim7', 'D♭ F♭ A♭♭ C♭♭'],
    ['Bbmaj7', 'B♭ D F A'],
    ['F#m7', 'F♯ A C♯ E'],
    ['Abm', 'A♭ C♭ E♭'],
    ['B7', 'B D♯ F♯ A'],
    ['E9', 'E G♯ B D F♯'],
  ])('%s = %s', (symbol, notes) => {
    expect(spell(symbol)).toBe(notes)
  })

  it('이명동음은 같은 건반이지만 다른 이름으로 남는다', () => {
    expect(spell('C#m')).toBe('C♯ E G♯')
    expect(spell('Dbm')).toBe('D♭ F♭ A♭')
    const a = chordTones(chord('C#m')).map((t) => pitchClass(t.name))
    const b = chordTones(chord('Dbm')).map((t) => pitchClass(t.name))
    expect(a).toEqual(b)
  })

  it('모든 루트 × 모든 유형: 글자는 도수대로, 음높이는 반음 수대로', () => {
    for (const root of ROOTS) {
      for (const type of CHORD_TYPES) {
        const tones = chordTones({ root, type: type.id })
        expect(tones).toHaveLength(type.intervals.length)
        tones.forEach((tone, i) => {
          const iv = INTERVALS[type.intervals[i]]
          expect((pitchClass(tone.name) - pitchClass(root) + 12) % 12).toBe(iv.semitones % 12)
          expect((('CDEFGAB'.indexOf(tone.name.letter) - 'CDEFGAB'.indexOf(root.letter) + 7) % 7) + 1).toBe(((iv.degree - 1) % 7) + 1)
          expect(Math.abs(tone.name.acc)).toBeLessThanOrEqual(2)
        })
      }
    }
  })
})

describe('계이름', () => {
  it('C 를 도로 고정한다', () => {
    expect('C D E F G A B'.split(' ').map((n) => solfege(parsePitchName(n)!)).join(' ')).toBe('도 레 미 파 솔 라 시')
    expect(solfege(parsePitchName('C#')!)).toBe('도♯')
    expect(solfege(parsePitchName('Eb')!)).toBe('미♭')
  })
})

describe('건반 배치', () => {
  it('근음: C~E 는 4옥타브, F~B 는 3옥타브', () => {
    expect(midis('C')).toEqual([60, 64, 67])
    expect(midis('E')).toEqual([64, 68, 71])
    expect(midis('F')).toEqual([53, 57, 60])
    expect(midis('B')).toEqual([59, 63, 66])
  })

  it('전위는 아래 음을 한 옥타브 올린다', () => {
    expect(midis('C', 1)).toEqual([64, 67, 72])
    expect(midis('C', 2)).toEqual([67, 72, 76])
    expect(midis('Cmaj7', 3)).toEqual([71, 72, 76, 79])
    expect(inversionCount(chord('C'))).toBe(2)
    expect(inversionCount(chord('C9'))).toBe(3)
  })

  it('옥타브를 옮기면 12씩 움직인다', () => {
    expect(midis('C', 0, 2)).toEqual([48, 52, 55])
    expect(midis('C', 0, 4)).toEqual([72, 76, 79])
  })

  it('모든 코드·전위·옥타브가 보이는 세 옥타브 안에 들어오고 겹치지 않는다', () => {
    for (const baseOctave of [2, 3, 4]) {
      const low = 12 * (baseOctave + 1)
      for (const root of ROOTS) {
        for (const type of CHORD_TYPES) {
          const c: Chord = { root, type: type.id }
          for (let inv = 0; inv <= inversionCount(c); inv++) {
            const notes = voiceChord(c, { inversion: inv, baseOctave })
            const ms = notes.map((n) => n.midi)
            expect(Math.min(...ms)).toBeGreaterThanOrEqual(low)
            expect(Math.max(...ms)).toBeLessThanOrEqual(low + 35)
            expect(new Set(ms).size).toBe(ms.length)
            expect(ms).toEqual([...ms].sort((a, b) => a - b))
            notes.forEach((n) => expect(((n.midi % 12) + 12) % 12).toBe(pitchClass(n.name)))
          }
        }
      }
    }
  })

  it('슬래시 코드는 베이스음을 구성음 아래에 둔다', () => {
    const notes = voiceChord(chord('C/E'))
    expect(notes.map((n) => n.midi)).toEqual([52, 60, 64, 67])
    expect(notes[0].isBass).toBe(true)
    expect(formatPitchName(notes[0].name)).toBe('E')
    expect(voiceChord(chord('D/F#')).map((n) => n.midi)).toEqual([54, 62, 66, 69])
    expect(voiceChord(chord('F/G')).map((n) => n.midi)).toEqual([55, 65, 69, 72])
  })

  it('검은 건반과 주파수', () => {
    expect([60, 61, 62, 63, 64, 65, 66].map(isBlackKey)).toEqual([false, true, false, true, false, false, true])
    expect(midiToFrequency(69)).toBe(440)
    expect(midiToFrequency(60)).toBeCloseTo(261.626, 2)
  })
})

describe('코드 기호 읽기', () => {
  it.each<[string, string, ChordTypeId]>([
    ['C', 'C', 'M'], ['CM', 'C', 'M'], ['Cmaj', 'C', 'M'],
    ['Am', 'A', 'm'], ['A-', 'A', 'm'], ['Amin', 'A', 'm'],
    ['G7', 'G', '7'], ['CM7', 'C', 'maj7'], ['Cmaj7', 'C', 'maj7'], ['CMaj7', 'C', 'maj7'], ['CΔ7', 'C', 'maj7'],
    ['Cm7', 'C', 'm7'], ['C-7', 'C', 'm7'],
    ['F#m7b5', 'F♯', 'm7b5'], ['F♯m7♭5', 'F♯', 'm7b5'], ['Bø', 'B', 'm7b5'],
    ['Bbsus4', 'B♭', 'sus4'], ['Dsus', 'D', 'sus4'], ['Esus2', 'E', 'sus2'],
    ['C°', 'C', 'dim'], ['Cdim7', 'C', 'dim7'], ['C+', 'C', 'aug'],
    ['CmM7', 'C', 'mM7'], ['Cadd9', 'C', 'add9'], ['C9', 'C', '9'], ['C6', 'C', '6'], ['Cm6', 'C', 'm6'],
    ['am', 'A', 'm'], ['SUS4'.replace(/^/, 'D'), 'D', 'sus4'],
  ])('%s', (text, root, type) => {
    const c = parseChordSymbol(text)!
    expect(c).not.toBeNull()
    expect(formatPitchName(c.root)).toBe(root)
    expect(c.type).toBe(type)
  })

  it('슬래시 코드', () => {
    expect(chordName(chord('C/E'))).toBe('C/E')
    expect(chordName(chord('Am7/G'))).toBe('Am7/G')
    expect(chordName(chord('D/F#'))).toBe('D/F♯')
  })

  it('읽을 수 없는 표기는 null', () => {
    for (const bad of ['', 'H', 'Cxyz', 'C/', '7', 'C/H']) expect(parseChordSymbol(bad)).toBeNull()
  })

  it('이어 쓴 코드', () => {
    const names = (t: string) => parseChordList(t).chords.map(chordName).join(' ')
    expect(names('C G Am F')).toBe('C G Am F')
    expect(names('C-G-Am-F')).toBe('C G Am F')
    expect(names('C - G - Am - F')).toBe('C G Am F')
    expect(names('C | G/B | Am7, Fmaj7')).toBe('C G/B Am7 Fmaj7')
    expect(names('A- D-7 G7')).toBe('Am Dm7 G7')
    expect(parseChordList('C Xyz G').invalid).toEqual(['Xyz'])
  })

  it('모든 코드 이름은 다시 읽으면 같은 코드', () => {
    for (const root of ROOTS) {
      for (const type of CHORD_TYPES) {
        const c: Chord = { root, type: type.id }
        expect(parseChordSymbol(chordName(c))).toEqual(c)
        expect(fromChordData(toChordData(c))).toEqual(c)
      }
    }
  })
})

describe('텐션 코드', () => {
  it.each([
    ['G7sus4', 'G C D F'],
    ['Amadd9', 'A C E B'],
    ['C6(9)', 'C E G A D'],
    ['Cm9', 'C E♭ G B♭ D'],
    ['Cmaj9', 'C E G B D'],
    ['Am7(11)', 'A C E G D'],
    ['Am11', 'A C E G B D'],
    ['C11', 'C E G B♭ D F'],
    ['G7(♭9)', 'G B D F A♭'],
    ['G7(♯9)', 'G B D F A♯'],
    ['C7(13)', 'C E G B♭ A'],
    ['C13', 'C E G B♭ D A'],
    ['C7(♭13)', 'C E G B♭ A♭'],
    ['Caug7', 'C E G♯ B♭'],
    ['E♭7(♭9)', 'E♭ G B♭ D♭ F♭'],
  ])('%s = %s', (symbol, notes) => {
    expect(spell(symbol)).toBe(notes)
  })

  it.each([
    ['G7sus4', '7sus4'], ['G7sus', '7sus4'],
    ['Am(add9)', 'madd9'], ['Am(9)', 'madd9'],
    ['C6/9', '69'], ['C69', '69'], ['C6(9)', '69'],
    ['Cm7(9)', 'm9'], ['CM7(9)', 'maj9'], ['Cmaj7(9)', 'maj9'], ['CM9', 'maj9'],
    ['Am7(11)', 'm7add11'], ['Am7(9,11)', 'm11'],
    ['G7(9)', '9'], ['G7(b9)', '7b9'], ['G7(-9)', '7b9'], ['G7(#9)', '7s9'], ['G7(+9)', '7s9'],
    ['C7(13)', '7add13'], ['C7(9,13)', '13'], ['C7(b13)', '7b13'],
    ['C7(#5)', 'aug7'], ['C+7', 'aug7'], ['C(9)', 'add9'],
  ])('%s', (text, type) => {
    expect(parseChordSymbol(text)?.type).toBe(type)
  })

  it('6/9 는 슬래시 코드로 읽지 않는다', () => {
    expect(parseChordSymbol('C6/9')?.bass).toBeUndefined()
    expect(chordName(parseChordSymbol('C6/9')!)).toBe('C6(9)')
  })

  it('텐션 코드도 다시 읽으면 같은 코드', () => {
    for (const root of ROOTS) for (const t of CHORD_TYPES) {
      const c: Chord = { root, type: t.id }
      expect(parseChordSymbol(chordName(c))).toEqual(c)
    }
  })
})
