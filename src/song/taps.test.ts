import { describe, expect, it } from 'vitest'
import { chordName, diatonicChords, guessKey, parseChordLenient, parseChordList, parseChordSymbol, chordToken, CHORD_TYPES, ROOTS } from '../theory'
import {
  alignTaps, cellCount, flatIndex, insertToken, realignTaps, refAt, removeToken, replaceToken, serialize, setTap, shiftTaps, tokenize,
} from './cells'
import { parseSongFile, serializeSongs } from './file'
import { newLine, newSong } from './model'
import { attachKorean, parseChordSheet } from './sheetPaste'
import { buildSource } from './source'
import { buildTapTimeline, locate } from './timeline'

describe('너그러운 코드 읽기', () => {
  it('일본식 on 표기와 전각 문자', () => {
    expect(chordName(parseChordSymbol('ConE')!)).toBe('C/E')
    expect(chordName(parseChordSymbol('Am7onG')!)).toBe('Am7/G')
    expect(chordName(parseChordSymbol('Ｆ＃ｍ７')!)).toBe('F♯m7')
    expect(chordName(parseChordSymbol('Ｃ／Ｅ')!)).toBe('C/E')
  })
  it('괄호 표기', () => {
    expect(parseChordLenient('Bm7(♭5)')).toMatchObject({ simplified: false })
    expect(chordName(parseChordLenient('Bm7(-5)')!.chord)).toBe('Bm7♭5')
    expect(parseChordLenient('Cmaj7(#11)')).toMatchObject({ simplified: true })
    expect(chordName(parseChordLenient('Cmaj7(#11)')!.chord)).toBe('Cmaj7')
    expect(chordName(parseChordLenient('G7(b9,13)')!.chord)).toBe('G7')
    expect(parseChordLenient('C7(9)')).toMatchObject({ simplified: false })
    expect(parseChordLenient('Cm(maj7)')).toMatchObject({ simplified: false })
    expect(parseChordLenient('Hello')).toBeNull()
  })
  it('저장용 표기는 다시 읽으면 같은 코드', () => {
    for (const root of ROOTS) for (const t of CHORD_TYPES) {
      const c = { root, type: t.id }
      expect(parseChordSymbol(chordToken(c))).toEqual(c)
      expect(chordToken(c)).toMatch(/^[A-G][#b]?[A-Za-z0-9#()]*$/)
    }
    expect(chordToken(parseChordSymbol('F#m7b5/C#')!)).toBe('F#m7b5/C#')
  })
})

describe('조 짐작', () => {
  it.each([
    ['C G Am F', 'C'], ['D A Bm G', 'D'], ['Eb Bb Cm Ab', 'E♭'], ['F#m D A E', 'A'],
    ['Dm7 G7 Cmaj7', 'C'], ['Am F C G', 'C'], ['Bb F Gm Eb', 'B♭'],
  ])('%s → %s', (text, key) => {
    const k = guessKey(parseChordList(text).chords)
    expect(k.letter + (k.acc > 0 ? '♯' : k.acc < 0 ? '♭' : '')).toBe(key)
  })
  it('그 조의 코드', () => {
    expect(diatonicChords(parseChordSymbol('G')!.root).map(chordName).join(' ')).toBe('G Am Bm C D Em F♯m7♭5 D7')
    expect(diatonicChords(parseChordSymbol('Eb')!.root).map(chordName).join(' ')).toBe('E♭ Fm Gm A♭ B♭ Cm Dm7♭5 B♭7')
  })
})

describe('코드 악보 붙여 넣기', () => {
  it('코드 줄 아래 가사 줄', () => {
    const s = parseChordSheet(`
C        G
窓の外に朝が来る
Am       F       G
眠い目をこすりながら
`)
    expect(s.lines).toEqual([{ chords: 'C G', text: '窓の外に朝が来る' }, { chords: 'Am F G', text: '眠い目をこすりながら' }])
    expect(s.chordCount).toBe(5)
    expect(s.hasBars).toBe(false)
  })
  it('가사 속 [코드]', () => {
    const s = parseChordSheet('[C]窓の外に[G]朝が来る\n[Am7]眠い目を[ConE]こすり[F#m7(-5)]ながら')
    expect(s.lines).toEqual([
      { chords: 'C G', text: '窓の外に朝が来る' },
      { chords: 'Am7 C/E F#m7b5', text: '眠い目をこすりながら' },
    ])
  })
  it('전주(코드만 있는 줄), 구간 이름, 제목, 코드 없는 가사 줄', () => {
    const s = parseChordSheet(`{title: 예시 곡}
[Intro]
| C | G | Am | F |
Aメロ
C  G
一行目
二行目
サビ
F G Em Am
三行目`)
    expect(s.title).toBe('예시 곡')
    expect(s.hasBars).toBe(true)
    expect(s.lines).toEqual([
      { chords: '| C | G | Am | F |', text: '' },
      { chords: 'C G', text: '一行目' },
      { chords: '%', text: '二行目' },
      { chords: 'F G Em Am', text: '三行目' },
    ])
  })
  it('영어 가사를 코드로 착각하지 않는다', () => {
    const s = parseChordSheet('C  G\nA Day in the Life\nAm\nI am a song')
    expect(s.lines.map((l) => l.text)).toEqual(['A Day in the Life', 'I am a song'])
    expect(s.lines.map((l) => l.chords)).toEqual(['C G', 'Am'])
  })
  it('텐션은 빼고 읽고, 모르는 표기는 알려 준다', () => {
    const s = parseChordSheet('Cmaj7(#11)  Am7(11)  G7sus4  Cmaj13\n가사')
    expect(s.simplified).toEqual(['Cmaj7(#11)'])
    expect(s.unknown).toEqual(['Cmaj13'])
    expect(s.lines[0].chords).toBe('Cmaj7 Am7(11) G7sus4 Cmaj13')
  })
  it('코드가 하나도 없으면 가사만', () => {
    const s = parseChordSheet('一行目\n\n二行目')
    expect(s.lines).toEqual([{ chords: '', text: '一行目' }, { chords: '', text: '二行目' }])
  })
  it('한글 가사는 가사 있는 줄에만 차례로', () => {
    const s = parseChordSheet('C G Am F\nC\n一行目\nG\n二行目')
    const { lines, counts } = attachKorean(s.lines, '첫째 줄\n\n둘째 줄')
    expect(lines.map((l) => l.textKo)).toEqual(['', '첫째 줄', '둘째 줄'])
    expect(counts).toEqual([2, 2])
  })
})

const L = (chords: string) => newLine({ chords })

describe('칸 다루기', () => {
  const lines = [L('C G | Am | | F'), L(''), L('Dm7 G7')]

  it('나누기와 되돌리기', () => {
    expect(tokenize('C G | Am | | F')).toEqual([['C', 'G'], ['Am'], ['%'], ['F']])
    expect(tokenize('| C |')).toEqual([['C']])
    expect(serialize(tokenize('C G | Am | | F'))).toBe('C G | Am | % | F')
    expect(cellCount(lines)).toBe(7)
  })
  it('곡 전체 칸 번호', () => {
    expect(flatIndex(lines, { line: 0, bar: 1, slot: 0 })).toBe(2)
    expect(flatIndex(lines, { line: 2, bar: 0, slot: 1 })).toBe(6)
    expect(refAt(lines, 6)).toEqual({ line: 2, bar: 0, slot: 1 })
    expect(refAt(lines, 3)).toEqual({ line: 0, bar: 2, slot: 0 })
    expect(refAt(lines, 7)).toBeNull()
  })
  it('바꾸기', () => {
    const c = replaceToken({ lines, taps: [] }, { line: 0, bar: 0, slot: 1 }, 'Em')
    expect(c.lines[0].chords).toBe('C Em | Am | % | F')
  })
  it('넣기: 앞뒤 시각의 가운데', () => {
    const taps = [0, 1, 2, 3, 4, 5, 6]
    const r = insertToken({ lines, taps }, { line: 0, bar: 0, slot: 0 }, 'after', 'Em')
    expect(r.content.lines[0].chords).toBe('C Em G | Am | % | F')
    expect(r.ref).toEqual({ line: 0, bar: 0, slot: 1 })
    expect(r.content.taps).toEqual([0, 0.5, 1, 2, 3, 4, 5, 6])
    const b = insertToken({ lines, taps }, { line: 0, bar: 1, slot: 0 }, 'after', 'E7', true)
    expect(b.content.lines[0].chords).toBe('C G | Am | E7 | % | F')
    expect(b.content.taps).toEqual([0, 1, 2, 2.5, 3, 4, 5, 6])
    const e = insertToken({ lines, taps: [] }, { line: 1, bar: 0, slot: 0 }, 'after', 'C')
    expect(e.content.lines[1].chords).toBe('C')
    expect(e.content.taps).toEqual([null, null, null, null, null, null, null, null])
  })
  it('빼기: 빈 마디는 없애고 다음 칸을 고른다', () => {
    const r = removeToken({ lines, taps: [0, 1, 2, 3, 4, 5, 6] }, { line: 0, bar: 1, slot: 0 })
    expect(r.content.lines[0].chords).toBe('C G | % | F')
    expect(r.content.taps).toEqual([0, 1, 3, 4, 5, 6])
    expect(r.ref).toEqual({ line: 0, bar: 1, slot: 0 })
    const last = removeToken({ lines: [L('C')], taps: [0] }, { line: 0, bar: 0, slot: 0 })
    expect(last.ref).toBeNull()
  })
  it('시각 정하기: 순서가 어긋나는 시각은 지운다', () => {
    expect(setTap([1, 2, 3, 4], 1, 2.5)).toEqual([1, 2.5, 3, 4])
    expect(setTap([1, 2, 3, 4], 1, 3.5)).toEqual([1, 3.5, null, 4])
    expect(setTap([1, 2, 3, 4], 2, 0.5)).toEqual([null, null, 0.5, 4])
    expect(shiftTaps([1, null, 3], -0.05)).toEqual([0.95, null, 2.95])
    expect(shiftTaps([0.02], -0.05)).toEqual([0])
  })
  it('줄이 바뀌면 시각이 줄을 따라간다', () => {
    const a = L('C G'), b = L('Am F'), c = L('Dm')
    const taps = [0, 1, 2, 3, 4]
    // 가운데 줄 지우기
    expect(realignTaps([a, b, c], [a, c], taps)).toEqual([0, 1, 4])
    // 줄에 코드 하나 더 적기
    expect(realignTaps([a, b, c], [a, { ...b, chords: 'Am F G' }, c], taps)).toEqual([0, 1, 2, 3, null, 4])
    // 새 줄 붙이기
    expect(realignTaps([a, b], [a, b, c], [0, 1, 2, 3])).toEqual([0, 1, 2, 3, null])
    expect(alignTaps([a, b], [0])).toEqual([0, null, null, null])
  })
})

describe('직접 찍은 시각으로 펼치기', () => {
  const lines = [{ chords: 'C G' }, { chords: '%' }, { chords: 'Am F' }]

  it('찍은 칸만, 다음 칸까지가 길이', () => {
    const t = buildTapTimeline(lines, [1.5, 3, 4.2, 6, null], 9)
    expect(t.kind).toBe('taps')
    expect(t.bars.map((b) => [b.cell, b.start, +b.length.toFixed(2)])).toEqual([[0, 1.5, 1.5], [1, 3, 1.2], [2, 4.2, 1.8], [3, 6, 3]])
    expect(t.segments.map((s) => `${s.chord ? chordName(s.chord) : '-'}${s.held ? '~' : ''}`)).toEqual(['C', 'G', 'G~', 'Am'])
    expect(t.totalBeats).toBe(9)
    expect(t.lineStart).toEqual([0, 2, 3])
  })
  it('끝 시각이 없으면 마지막 칸은 4초', () => {
    expect(buildTapTimeline(lines, [0, 1]).totalBeats).toBe(5)
  })
  it('순서가 어긋난 시각은 건너뛴다', () => {
    expect(buildTapTimeline(lines, [2, 1, 3]).bars.map((b) => b.cell)).toEqual([0, 2])
  })
  it('위치 찾기: 칸 길이가 제각각이어도', () => {
    const t = buildTapTimeline(lines, [1.5, 3, 4.2, 6], 9)
    expect(locate(t, 0)).toMatchObject({ bar: 0 })            // 첫 칸 전에는 첫 칸
    expect(locate(t, 3.5)).toMatchObject({ bar: 1, segment: 1 })
    expect(locate(t, 4.2)).toMatchObject({ bar: 2, line: 1 })
    expect(locate(t, 7.5)!.barProgress).toBeCloseTo(0.5)
  })
  it('재생 소리: 코드가 바뀌는 때 한 번, 1박 = 1초', () => {
    const s = buildSource(lines, 120, 4, { baseOctave: 3, smooth: false, leftHand: false, pattern: 'beat8', taps: { taps: [1.5, 3, 4.2, 6], end: 9 } })
    expect(s.bpm).toBe(60)
    expect(s.hits.map((h) => [h.beat, +h.beats.toFixed(2)])).toEqual([[1.5, 1.5], [3, 3], [6, 3]])
  })
})

describe('곡 파일: 직접 찍기', () => {
  it('찍은 시각도 함께 저장한다', () => {
    const song = { ...newSong('곡'), timing: 'taps' as const, taps: [0.5, null, 2.25], end: 10 }
    song.lines = [newLine({ chords: 'C G Am' })]
    expect(parseSongFile(serializeSongs([song]))![0]).toMatchObject({ timing: 'taps', taps: [0.5, null, 2.25], end: 10 })
  })
  it('이상한 시각은 버린다', () => {
    const back = parseSongFile(JSON.stringify({ app: 'harmonia', songs: [{ lines: [], timing: 'taps', taps: [1, 'x', -2, 1e9], end: -1 }] }))!
    expect(back[0].taps).toEqual([1, null, null, null])
    expect(back[0].end).toBeUndefined()
  })
})

