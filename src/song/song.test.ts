import { describe, expect, it } from 'vitest'
import { chordName, parseChordSymbol, voiceSequence, type Chord } from '../theory'
import { parseChart } from './chart'
import { parseSongFile, serializeSongs } from './file'
import { pairLyrics } from './lyrics'
import { newLine, newSong } from './model'
import { PATTERNS, patternHits } from './patterns'
import { buildSource } from './source'
import { beatToVideoTime, buildTimeline, locate, nextChange, videoTimeToBeat } from './timeline'
import { parseYouTube } from './youtube'

const show = (text: string) =>
  parseChart(text).bars.map((b) => b.slots.map((s) => (s ? chordName(s) : '%')).join(' ')).join(' | ')

describe('코드 악보 읽기', () => {
  it('| 로 마디를 나눈다', () => {
    expect(show('C | G/B | Am7 | Fmaj7')).toBe('C | G/B | Am7 | Fmaj7')
    expect(parseChart('C | G | Am | F').bars).toHaveLength(4)
  })
  it('한 마디에 여러 코드', () => {
    expect(show('C G | Am F')).toBe('C G | Am F')
    expect(parseChart('C G Am F').bars).toHaveLength(1)
  })
  it('빈 마디와 % 는 앞 코드 유지', () => {
    expect(show('C | | Am | %')).toBe('C | % | Am | %')
    expect(show('C % | G')).toBe('C % | G')
  })
  it('맨 앞뒤의 | 는 무시', () => {
    expect(show('| C | G |')).toBe('C | G')
    expect(show('｜C｜G｜')).toBe('C | G')
  })
  it('빈 줄은 마디 0개', () => {
    expect(parseChart('   ').bars).toHaveLength(0)
  })
  it('읽지 못한 표기를 알려 준다', () => {
    const p = parseChart('C | Xyz | G')
    expect(p.invalid).toEqual(['Xyz'])
    expect(p.bars).toHaveLength(3)
  })
})

describe('박 위의 곡', () => {
  const lines = [{ chords: 'C | G' }, { chords: '' }, { chords: 'Am F | % | C' }]
  const tl = buildTimeline(lines, 4)

  it('마디와 구간을 펼친다', () => {
    expect(tl.bars).toHaveLength(5)
    expect(tl.totalBeats).toBe(20)
    expect(tl.lineStart).toEqual([0, -1, 2])
    expect(tl.segments.map((s) => `${s.start}+${s.beats}:${s.chord ? chordName(s.chord) : '-'}${s.held ? '~' : ''}`))
      .toEqual(['0+4:C', '4+4:G', '8+2:Am', '10+2:F', '12+4:F~', '16+4:C'])
  })

  it('3박자에서는 마디가 3박', () => {
    const waltz = buildTimeline([{ chords: 'C | G C' }], 3)
    expect(waltz.totalBeats).toBe(6)
    expect(waltz.segments.map((s) => s.start)).toEqual([0, 3, 4.5])
  })

  it('박 위치 찾기', () => {
    expect(locate(tl, 0)).toMatchObject({ bar: 0, beatInBar: 0, line: 0, segment: 0 })
    expect(locate(tl, 9.5)).toMatchObject({ bar: 2, beatInBar: 1, line: 2, segment: 2 })
    expect(locate(tl, 10)).toMatchObject({ bar: 2, beatInBar: 2, segment: 3 })
    expect(locate(tl, 13)!.barProgress).toBeCloseTo(0.25)
    expect(locate(tl, 999)).toMatchObject({ bar: 4, segment: 5 })
    expect(locate(tl, -5)).toMatchObject({ bar: 0, segment: 0 })
    expect(locate(buildTimeline([], 4), 0)).toBeNull()
  })

  it('다음에 바뀌는 코드', () => {
    const same = (a: Chord, b: Chord) => chordName(a) === chordName(b)
    expect(chordName(nextChange(tl, 0, same)!.chord!)).toBe('G')
    expect(chordName(nextChange(tl, 3, same)!.chord!)).toBe('C')      // F 유지 구간을 건너뛴다
    expect(nextChange(tl, 5, same)).toBeNull()
  })

  it('영상 시각과 박 사이를 오간다', () => {
    expect(videoTimeToBeat(12.4, 12.4, 96)).toBe(0)
    expect(videoTimeToBeat(12.4 + 2.5, 12.4, 96)).toBeCloseTo(4)       // 96 BPM 에서 4박 = 2.5초
    expect(beatToVideoTime(8, 12.4, 96)).toBeCloseTo(17.4)
    expect(videoTimeToBeat(beatToVideoTime(37.25, 3.2, 128), 3.2, 128)).toBeCloseTo(37.25)
  })
})

describe('가사 짝짓기', () => {
  it('줄 순서대로 짝짓고 빈 줄은 건너뛴다', () => {
    const p = pairLyrics('一行目\n\n二行目\n三行目', '첫째 줄\n둘째 줄\n\n\n셋째 줄')
    expect(p.lines.map((l) => [l.text, l.textKo])).toEqual([['一行目', '첫째 줄'], ['二行目', '둘째 줄'], ['三行目', '셋째 줄']])
    expect(p.counts).toEqual([3, 3])
  })
  it('줄 수가 다르면 남는 줄은 짝 없이', () => {
    const p = pairLyrics('a\nb\nc', '가')
    expect(p.lines.map((l) => l.textKo)).toEqual(['가', '', ''])
    expect(p.counts).toEqual([3, 1])
  })
  it('한쪽만 붙여 넣어도 된다', () => {
    expect(pairLyrics('', '가\n나').lines.map((l) => [l.text, l.textKo])).toEqual([['', '가'], ['', '나']])
  })
})

describe('유튜브 주소', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', undefined],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'dQw4w9WgXcQ', undefined],
    ['https://youtu.be/dQw4w9WgXcQ?t=43', 'dQw4w9WgXcQ', 43],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1&t=1m5s', 'dQw4w9WgXcQ', 65],
    ['https://music.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', undefined],
    ['https://m.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ', undefined],
    ['youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ', undefined],
    ['dQw4w9WgXcQ', 'dQw4w9WgXcQ', undefined],
  ])('%s', (url, id, start) => {
    expect(parseYouTube(url)).toEqual(start === undefined ? { videoId: id } : { videoId: id, start })
  })
  it('유튜브가 아니면 null', () => {
    for (const bad of ['', 'hello', 'https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=short', 'https://youtube.com/']) {
      expect(parseYouTube(bad)).toBeNull()
    }
  })
})

describe('반주 패턴', () => {
  const notes = voiceSequence([parseChordSymbol('C')!], { leftHand: true })[0].notes      // 48 | 60 64 67
  const hits = (id: Parameters<typeof patternHits>[0], beats = 4, n = notes) =>
    patternHits(id, 8, beats, n).map((h) => `${h.beat}:${h.midis.join(',')}`)

  it('블록 코드: 처음에 한 번', () => {
    expect(hits('block')).toEqual(['8:48,60,64,67'])
  })
  it('4비트: 박마다 오른손, 1·3박에 왼손', () => {
    expect(hits('beat4')).toEqual(['8:48,60,64,67', '9:60,64,67', '10:48,60,64,67', '11:60,64,67'])
  })
  it('8비트: 반 박마다', () => {
    expect(hits('beat8')).toHaveLength(8)
    expect(hits('beat8')[1]).toBe('8.5:60,64,67')
  })
  it('아르페지오: 낮은 음부터 하나씩', () => {
    expect(hits('arpeggio').slice(0, 5)).toEqual(['8:48', '8.5:60', '9:64', '9.5:67', '10:48'])
  })
  it('왼손 – 오른손: 번갈아', () => {
    expect(hits('split')).toEqual(['8:48', '9:60,64,67', '10:48', '11:60,64,67'])
  })
  it('왼손 음이 없으면 가장 낮은 음이 대신한다', () => {
    const rightOnly = notes.filter((n) => !n.isBass)
    expect(hits('split', 4, rightOnly)).toEqual(['8:60', '9:64,67', '10:60', '11:64,67'])
  })
  it('반 마디 구간에서는 그 길이만큼만', () => {
    expect(hits('beat4', 2)).toHaveLength(2)
    expect(hits('block', 2)).toHaveLength(1)
  })
  it('모든 패턴이 구간 안에서만 친다', () => {
    for (const p of PATTERNS) for (const h of patternHits(p.id, 8, 3, notes)) {
      expect(h.beat).toBeGreaterThanOrEqual(8)
      expect(h.beat).toBeLessThan(11)
    }
  })
})

describe('곡 파일', () => {
  it('내보낸 것을 다시 읽으면 같은 내용 (id 는 새로 붙는다)', () => {
    const song = { ...newSong('테스트 곡'), bpm: 128, beatsPerBar: 3, video: { videoId: 'dQw4w9WgXcQ', offset: 12.4 } }
    song.lines = [newLine({ chords: 'C | G', text: '一行目', textKo: '첫째 줄' }), newLine({ chords: 'Am | F' })]
    const back = parseSongFile(serializeSongs([song]))!
    expect(back).toHaveLength(1)
    expect(back[0]).toMatchObject({ title: '테스트 곡', bpm: 128, beatsPerBar: 3, video: { videoId: 'dQw4w9WgXcQ', offset: 12.4 } })
    expect(back[0].lines.map((l) => [l.chords, l.text, l.textKo])).toEqual([['C | G', '一行目', '첫째 줄'], ['Am | F', '', '']])
    expect(back[0].id).not.toBe(song.id)
  })
  it('엉뚱한 파일은 받지 않는다', () => {
    for (const bad of ['', 'not json', '[]', '{"app":"other","songs":[]}', '{"app":"harmonia","songs":[]}', '{"app":"harmonia","songs":[{"title":"x"}]}']) {
      expect(parseSongFile(bad)).toBeNull()
    }
  })
  it('이상한 값은 안전한 값으로 바꾼다', () => {
    const back = parseSongFile(JSON.stringify({ app: 'harmonia', version: 1, songs: [{ title: 5, bpm: 99999, beatsPerBar: 7, lines: [{ chords: 3 }, null], video: { videoId: '<script>', offset: 'x' } }] }))!
    expect(back[0]).toMatchObject({ title: '제목 없는 곡', bpm: 300, beatsPerBar: 4 })
    expect(back[0].lines).toHaveLength(1)
    expect(back[0].lines[0].chords).toBe('')
    expect(back[0].video).toBeUndefined()
  })
})

describe('재생용으로 펼치기', () => {
  const opts = { baseOctave: 3, smooth: false, leftHand: false, pattern: 'block' as const }
  const lines = [{ chords: 'C | % | G . . Am' }, { chords: 'F | F' }]

  it('코드가 적힌 곳마다 새 구간, 유지 표시는 앞 구간에 붙는다', () => {
    const s = buildSource(lines, 120, 4, opts)
    expect(s.runs.map((r) => `${chordName(r.chord)}@${r.start}+${r.beats}`)).toEqual(['C@0+8', 'G@8+3', 'Am@11+1', 'F@12+4', 'F@16+4'])
    expect(s.runOfSegment).toEqual([0, 0, 1, 1, 1, 2, 3, 4])
    expect(s.hits.map((h) => h.beat)).toEqual([0, 8, 11, 12, 16])
    expect(s.hits[0].beats).toBe(8)
  })

  it('키를 옮기면 악보와 소리가 함께 옮겨진다', () => {
    const plain = buildSource(lines, 120, 4, opts)
    const up = buildSource(lines, 120, 4, { ...opts, transpose: 2 })
    expect(up.runs.map((r) => chordName(r.chord))).toEqual(['D', 'A', 'Bm', 'G', 'G'])
    expect(up.timeline.bars[2].slots.map((c) => (c ? chordName(c) : '%'))).toEqual(['A', '%', '%', 'Bm'])
    const pcs = (s: typeof plain) => s.hits.map((h) => h.midis.map((m) => m % 12).sort((a, b) => a - b).join())
    expect(pcs(up)).toEqual(pcs(plain).map((x) => x.split(',').map((p) => (Number(p) + 2) % 12).sort((a, b) => a - b).join()))
  })

  it('패턴에 따라 소리 수가 달라진다', () => {
    expect(buildSource([{ chords: 'C' }], 120, 4, { ...opts, pattern: 'beat4' }).hits).toHaveLength(4)
    expect(buildSource([{ chords: 'C' }], 120, 4, { ...opts, pattern: 'beat8' }).hits).toHaveLength(8)
    expect(buildSource([{ chords: 'C' }], 120, 3, { ...opts, pattern: 'beat4' }).hits).toHaveLength(3)
  })
})
