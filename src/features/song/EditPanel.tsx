import { useMemo, useState, type FormEvent } from 'react'
import { Acc } from '../../components/Acc'
import {
  alignTaps, cellCount, flatIndex, insertToken, refAt, removeToken, replaceToken, setTap, shiftTaps, tokenAt, tokenize, type Content,
} from '../../song/cells'
import type { Song } from '../../song/model'
import { player } from '../../song/player'
import { useSongs } from '../../store/songs'
import {
  chordName, chordToken, diatonicChords, guessKey, parseChordLenient, parseChordSymbol, transposeBySemitones, type Chord,
} from '../../theory'
import { formatTime } from './format'

interface Props {
  song: Song
  /** 고른 칸 (곡 전체 칸 번호) */
  selected: number | null
  onSelect: (flat: number | null) => void
  /** 화면에 보이는 키로 바꾸는 함수 */
  display: (c: Chord) => Chord
  /** 이 칸부터 타이밍을 다시 찍는다 */
  onRetap: (flat: number) => void
}

const STEP = 0.05

/** 고치기: 고른 칸의 코드를 바꾸고, 칸을 넣고 빼고, 찍은 시각을 다듬는다 */
export function EditPanel({ song, selected, onSelect, display, onRetap }: Props) {
  const setContent = useSongs((s) => s.setContent)
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  const taps = song.timing === 'taps'
  const shift = song.transpose ?? 0

  // 자주 쓸 코드: 이 곡의 조에서 쓰는 코드 + 이 곡에 나온 코드
  const palette = useMemo(() => {
    const used: Chord[] = []
    for (const line of song.lines) for (const bar of tokenize(line.chords)) for (const t of bar) {
      const c = parseChordSymbol(t)
      if (c) used.push(display(c))
    }
    const seen = new Set<string>()
    return [...diatonicChords(guessKey(used)), ...used].filter((c) => !seen.has(chordName(c)) && !!seen.add(chordName(c))).slice(0, 12)
  }, [song.lines, display])

  const ref = selected === null ? null : refAt(song.lines, selected)
  if (selected === null || !ref) {
    return (
      <div className="edit-panel">
        <h2>고치기</h2>
        <p className="note-line">악보에서 고칠 코드를 누르세요.{taps ? ' 고른 칸의 시각도 여기서 다듬습니다.' : ''}</p>
        {taps && <GlobalShift song={song} />}
      </div>
    )
  }

  const token = tokenAt(song.lines, ref) ?? ''
  const parsed = parseChordSymbol(token)
  const content: Content = { lines: song.lines, taps: alignTaps(song.lines, song.taps) }
  const commit = (c: Content, flat: number | null = selected) => {
    setContent(song.id, c.lines, taps ? c.taps : undefined)
    onSelect(flat)
  }
  // 화면에 보이는 키의 코드를 원래 키로 되돌려 적는다
  const store = (c: Chord) => chordToken(shift ? transposeBySemitones([c], -shift)[0] : c)
  const apply = (c: Chord) => commit(replaceToken(content, ref, store(c)))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const p = parseChordLenient(text)
    if (!p) { setBad(true); return }
    apply(p.chord)
    setText('')
  }
  const insert = (side: 'before' | 'after', newBar = false) => {
    const r = insertToken(content, ref, side, token, newBar)
    commit(r.content, flatIndex(r.content.lines, r.ref))
  }
  const remove = () => {
    const r = removeToken(content, ref)
    commit(r.content, r.ref ? Math.min(selected, cellCount(r.content.lines) - 1) : null)
  }
  const time = content.taps[selected]
  const setTime = (t: number) => {
    commit({ ...content, taps: setTap(content.taps, selected, t) })
    player.seek(Math.max(0, t))
  }

  return (
    <div className="edit-panel">
      <h2>
        {ref.line + 1}째 줄 · {parsed ? <Acc text={chordName(display(parsed))} /> : token === '%' || token === '.' ? '이어 가기' : token}
        <button className="btn sm side" type="button" onClick={() => onSelect(null)}>선택 해제</button>
      </h2>
      <div className="palette">
        {palette.map((c) => (
          <button key={chordName(c)} type="button" className="pal" aria-pressed={!!parsed && chordName(display(parsed)) === chordName(c)} onClick={() => apply(c)}>
            <Acc text={chordName(c)} />
          </button>
        ))}
        <button type="button" className="pal hold" onClick={() => commit(replaceToken(content, ref, '%'))}>이어 가기</button>
      </div>
      <form className="entry" onSubmit={submit}>
        <input
          className={bad ? 'bad' : ''} value={text} placeholder="직접 입력: F#m7, C/E" aria-label="코드 직접 입력" spellCheck={false}
          onChange={(e) => { setText(e.target.value); setBad(false) }}
        />
        <button className="btn sm" type="submit" disabled={!text.trim()}>바꾸기</button>
      </form>
      <div className="edit-row">
        <button className="btn sm" type="button" onClick={() => insert('before')}>앞에 넣기</button>
        <button className="btn sm" type="button" onClick={() => insert('after')}>뒤에 넣기</button>
        {!taps && <button className="btn sm" type="button" onClick={() => insert('after', true)}>뒤에 마디</button>}
        <button className="btn sm danger" type="button" onClick={remove}>빼기</button>
      </div>
      {taps && (
        <>
          <div className="edit-row time">
            <span className="stepper">
              <button type="button" aria-label="0.05초 앞으로" disabled={time === null} onClick={() => time !== null && setTime(time - STEP)}>−</button>
              <b>{time === null ? '안 찍음' : formatTime(time)}</b>
              <button type="button" aria-label="0.05초 뒤로" disabled={time === null} onClick={() => time !== null && setTime(time + STEP)}>+</button>
            </span>
            <button className="btn sm" type="button" onClick={() => setTime(player.currentBeat())}>지금 시각으로</button>
          </div>
          <div className="edit-row">
            <button className="btn sm" type="button" onClick={() => onRetap(selected)}>여기서부터 다시 찍기</button>
            <GlobalShift song={song} compact />
          </div>
        </>
      )}
    </div>
  )
}

/** 모든 칸의 시각을 함께 옮긴다 (찍을 때 조금씩 늦게 누르는 버릇을 한 번에 고친다) */
function GlobalShift({ song: s, compact }: { song: Song; compact?: boolean }) {
    const patchSong = useSongs((st) => st.patchSong)
    const move = (d: number) => patchSong(s.id, {
      taps: shiftTaps(alignTaps(s.lines, s.taps), d),
      ...(s.end !== undefined ? { end: Math.max(0, Math.round((s.end + d) * 1000) / 1000) } : {}),
    })
    return (
      <span className="field" title="모든 칸의 시각을 함께 옮깁니다">
        {compact ? '전체' : '모든 칸의 시각'}
        <span className="stepper">
          <button type="button" aria-label="모든 시각을 0.05초 앞으로" onClick={() => move(-STEP)}>−</button>
          <b style={{ minWidth: 0 }} />
          <button type="button" aria-label="모든 시각을 0.05초 뒤로" onClick={() => move(STEP)}>+</button>
        </span>
      </span>
    )
}
