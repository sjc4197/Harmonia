import { useCallback, useEffect, useRef, useState } from 'react'
import { YouTubePlayer } from '../../components/YouTubePlayer'
import { parseChart } from '../../song/chart'
import { parseSongFile, serializeSongs } from '../../song/file'
import { alignTaps, tokenCount } from '../../song/cells'
import { BEATS_PER_BAR, MAX_BPM, MIN_BPM, newLine, type Song, type Timing } from '../../song/model'
import { attachKorean, parseChordSheet } from '../../song/sheetPaste'
import type { VideoClock } from '../../song/player'
import { parseYouTube } from '../../song/youtube'
import { useSongs } from '../../store/songs'

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 곡 편집: 곡 정보, 유튜브, 가사 붙여 넣기, 줄마다 코드 */
export function SongEditor({ song, onDone }: { song: Song; onDone: () => void }) {
  const store = useSongs.getState()
  const [fileMsg, setFileMsg] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  const importFile = async (file: File | undefined) => {
    if (!file) return
    const songs = parseSongFile(await file.text())
    if (songs) { store.addSongs(songs); setFileMsg(`곡 ${songs.length}개를 불러왔습니다.`) }
    else setFileMsg('Harmonia 에서 내보낸 곡 파일이 아닙니다.')
    if (picker.current) picker.current.value = ''
  }

  return (
    <main className="editor">
      <section className="panel">
        <h2>곡 정보</h2>
        <div className="form-row">
          <label className="grow">
            제목
            <input className="input" value={song.title} maxLength={80} onChange={(e) => store.patchSong(song.id, { title: e.target.value })} />
          </label>
          <label>
            코드가 바뀌는 때
            <select
              className="select" style={{ height: 36 }} value={song.timing ?? 'bars'}
              onChange={(e) => store.patchSong(song.id, { timing: e.target.value as Timing })}
            >
              <option value="taps">노래 들으며 직접 찍기</option>
              <option value="bars">마디와 빠르기</option>
            </select>
          </label>
          {(song.timing ?? 'bars') === 'bars' && (
            <>
              <label>
                빠르기 (BPM)
                <NumberField width={110} min={MIN_BPM} max={MAX_BPM} step={0.1} value={song.bpm} onCommit={(bpm) => store.patchSong(song.id, { bpm })} />
              </label>
              <label>
                박자
                <select className="select" style={{ height: 36 }} value={song.beatsPerBar} onChange={(e) => store.patchSong(song.id, { beatsPerBar: Number(e.target.value) })}>
                  {BEATS_PER_BAR.map((n) => <option key={n} value={n}>{n === 6 ? '6 / 8' : `${n} / 4`}</option>)}
                </select>
              </label>
            </>
          )}
          <button className="btn go" type="button" onClick={onDone}>연주 화면으로</button>
        </div>
        <div className="form-row" style={{ marginTop: 12 }}>
          <button className="btn sm" type="button" onClick={() => store.createSong()}>새 곡</button>
          <button className="btn sm" type="button" onClick={() => download(`${song.title || '곡'}.harmonia.json`, serializeSongs([song]))}>파일로 내보내기</button>
          <button className="btn sm" type="button" onClick={() => picker.current?.click()}>파일 불러오기</button>
          <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(e) => void importFile(e.target.files?.[0])} />
          <button
            className="btn sm" type="button"
            onClick={() => { if (confirm(`"${song.title}"을(를) 삭제할까요? 가사와 코드가 모두 지워집니다.`)) store.deleteSong(song.id) }}
          >곡 삭제</button>
          {fileMsg && <span className="note-line" style={{ margin: 0 }} role="status">{fileMsg}</span>}
        </div>
      </section>

      <SheetPaste song={song} />
      <VideoSetup song={song} />
      <LineRows song={song} />
    </main>
  )
}

/**
 * 숫자 입력 칸. 적는 동안에는 지웠다 다시 쓰는 중간 상태를 그대로 두고,
 * 범위 안의 값이 될 때만 저장한다. 칸을 떠나면 저장된 값으로 돌아간다.
 */
function NumberField({ value, min, max, step, width, onCommit }: {
  value: number; min: number; max: number; step: number; width: number; onCommit: (v: number) => void
}) {
  const [text, setText] = useState(String(value))
  const [focused, setFocused] = useState(false)
  useEffect(() => { if (!focused) setText(String(value)) }, [value, focused])
  const valid = (t: string) => t.trim() !== '' && Number.isFinite(Number(t)) && Number(t) >= min && Number(t) <= max
  return (
    <input
      className={`input${valid(text) ? '' : ' bad'}`} style={{ width }} type="number" inputMode="decimal"
      min={min} max={max} step={step} value={text}
      onFocus={() => setFocused(true)}
      onBlur={() => { setFocused(false); setText(String(value)) }}
      onChange={(e) => { setText(e.target.value); if (valid(e.target.value)) onCommit(Number(e.target.value)) }}
    />
  )
}

/** 유튜브 주소와 첫 마디 시작 시각 */
function VideoSetup({ song }: { song: Song }) {
  const { patchSong } = useSongs.getState()
  const [url, setUrl] = useState(song.video ? `https://youtu.be/${song.video.videoId}` : '')
  const [bad, setBad] = useState(false)
  const [clock, setClock] = useState<VideoClock | null>(null)
  const onClock = useCallback((c: VideoClock | null) => setClock(c), [])

  const change = (text: string) => {
    setUrl(text)
    if (!text.trim()) { setBad(false); patchSong(song.id, { video: undefined }); return }
    const link = parseYouTube(text)
    setBad(!link)
    if (!link) return
    if (link.videoId !== song.video?.videoId) patchSong(song.id, { video: { videoId: link.videoId, offset: link.start ?? 0 } })
    // 주소에 시작 시각(t=)이 붙어 있고 아직 첫 마디를 맞추지 않았으면 그 시각을 쓴다
    else if (link.start !== undefined && song.video.offset === 0) patchSong(song.id, { video: { ...song.video, offset: link.start } })
  }
  const setOffset = (offset: number) => song.video && patchSong(song.id, { video: { ...song.video, offset: Math.max(0, Math.round(offset * 100) / 100) } })

  return (
    <section className="panel">
      <h2>유튜브</h2>
      <div className="form-row">
        <label className="grow">
          영상 주소
          <input
            className={`input${bad ? ' bad' : ''}`} value={url} placeholder="https://youtu.be/…" spellCheck={false}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      </div>
      {bad && <p className="note-line bad" role="alert">유튜브 주소로 읽을 수 없습니다.</p>}
      {song.video && song.timing === 'taps' && (
        <div className="video-setup">
          <YouTubePlayer videoId={song.video.videoId} onClock={onClock} />
          <ol className="steps">
            <li>연주 화면에서 [타이밍 찍기]를 누르면 영상이 처음부터 재생됩니다.</li>
            <li>코드가 바뀌는 순간마다 스페이스바를 누릅니다. 노래가 끝나면 한 번 더 누릅니다.</li>
            <li>어긋난 곳은 [고치기]에서 그 칸만 다듬거나, 그 칸부터 다시 찍습니다.</li>
          </ol>
        </div>
      )}
      {song.video && song.timing !== 'taps' && (
        <div className="video-setup">
          <YouTubePlayer videoId={song.video.videoId} onClock={onClock} />
          <div>
            <ol className="steps">
              <li>영상을 재생합니다.</li>
              <li>첫 마디의 첫 박이 나오는 순간에 아래 버튼을 누릅니다.</li>
              <li>연주 화면에서 메트로놈을 켜고 노래와 맞는지 들어 보며 조금씩 고칩니다.</li>
            </ol>
            <div className="form-row" style={{ marginTop: 10 }}>
              <button className="btn" type="button" disabled={!clock} onClick={() => clock && setOffset(clock.time())}>지금이 첫 마디</button>
              <label>
                첫 마디 시작 (초)
                <NumberField width={120} min={0} max={36000} step={0.05} value={song.video.offset} onCommit={setOffset} />
              </label>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/** 코드 악보(또는 가사만)를 통째로 붙여 넣어 줄로 나눈다 */
function SheetPaste({ song }: { song: Song }) {
  const [sheet, setSheet] = useState('')
  const [korean, setKorean] = useState('')
  const [msg, setMsg] = useState<{ text: string; bad?: boolean }[]>([])
  const add = () => {
    const parsed = parseChordSheet(sheet)
    const { lines, counts } = attachKorean(parsed.lines, korean)
    if (!lines.length && !korean.trim()) return
    const store = useSongs.getState()
    const empty = !song.lines.some((l) => l.chords.trim() || l.text.trim() || l.textKo.trim())
    // 한글 가사만 붙여 넣으면 줄마다 한 줄씩
    const added = lines.length ? lines.map((l) => newLine(l)) : korean.split(/\r?\n/).map((t) => t.trim()).filter(Boolean).map((t) => newLine({ textKo: t }))
    store.appendLines(song.id, added)
    if (empty) {
      // 빈 곡에 마디 구분(|)이 있는 악보를 넣으면 마디 방식으로 바꾼다
      store.patchSong(song.id, {
        ...(parsed.hasBars ? { timing: 'bars' as const } : {}),
        ...(parsed.title && (song.title === '새 곡' || !song.title) ? { title: parsed.title } : {}),
      })
    }
    const out: { text: string; bad?: boolean }[] = [{ text: `${added.length}줄, 코드 ${parsed.chordCount}개를 넣었습니다.` }]
    if (parsed.simplified.length) out.push({ text: `괄호 안 텐션은 빼고 읽었습니다: ${parsed.simplified.join(', ')}` })
    if (parsed.unknown.length) out.push({ text: `읽지 못한 코드가 있습니다: ${parsed.unknown.join(', ')}. 아래 줄에서 고쳐 주세요.`, bad: true })
    if (korean.trim() && counts[0] !== counts[1]) out.push({ text: `가사 ${counts[0]}줄, 한글 가사 ${counts[1]}줄로 줄 수가 다릅니다. 아래에서 확인해 주세요.`, bad: true })
    setMsg(out)
    setSheet(''); setKorean('')
  }
  return (
    <section className="panel">
      <h2>코드 악보 붙여 넣기</h2>
      <div className="paste">
        <label>
          코드 악보 (코드와 가사)
          <textarea
            className="input ja mono" value={sheet} onChange={(e) => setSheet(e.target.value)} spellCheck={false}
            placeholder={'코드 사이트의 악보를 통째로 붙여 넣으세요.\n\n[C]歌詞の[G]途中に   또는   C      G\n                               歌詞の途中に'}
          />
        </label>
        <label>
          한글 가사 (없어도 됩니다)
          <textarea className="input" value={korean} onChange={(e) => setKorean(e.target.value)} placeholder="가사가 있는 줄 순서대로 붙여 넣으세요" />
        </label>
      </div>
      <div className="form-row" style={{ marginTop: 10 }}>
        <button className="btn" type="button" disabled={!sheet.trim() && !korean.trim()} onClick={add}>악보 넣기</button>
        <div className="msgs" role="status">
          {msg.map((m, i) => <span key={i} className={`note-line${m.bad ? ' bad' : ''}`}>{m.text}</span>)}
        </div>
      </div>
    </section>
  )
}

/** 줄마다 코드와 가사를 고친다 */
function LineRows({ song }: { song: Song }) {
  const { patchLine, addLine, removeLine } = useSongs.getState()
  const box = useRef<HTMLDivElement>(null)
  const focusChords = (index: number) => box.current?.querySelectorAll<HTMLInputElement>('.chords')[index]?.focus()
  const taps = song.timing === 'taps'
  const tapList = alignTaps(song.lines, song.taps)
  let at = 0
  return (
    <section className="panel">
      <h2>줄마다 코드</h2>
      {taps ? (
        <p className="note-line" style={{ margin: '0 0 10px' }}>
          코드를 띄어 씁니다. 코드 하나가 타이밍을 찍는 칸 하나이고, <code>%</code> 는 앞 코드를 이어 가는 칸입니다. 예: <code>C G/B Am7 F</code>
        </p>
      ) : (
        <p className="note-line" style={{ margin: '0 0 10px' }}>
          <code>|</code> 로 마디를 나눕니다. 한 마디에 코드를 여러 개 적으면 마디를 똑같이 나눠 가지고, <code>.</code> 은 앞 코드를 이어 갑니다.
          예: <code>C | G/B | Am7 F | C . . G</code>
        </p>
      )}
      <div className="rows" ref={box}>
        <div className="row head"><span /><span>코드</span><span>원어 가사</span><span>한글 가사</span><span /><span /></div>
        {song.lines.map((line, i) => {
          const chart = parseChart(line.chords)
          const lyric = line.text.trim() || line.textKo.trim()
          const n = tokenCount(line.chords)
          const done = tapList.slice(at, at + n).filter((t) => t !== null).length
          at += n
          const count = taps ? (n ? `${n}칸${done < n ? ` · ${done}찍음` : ''}` : '') : chart.bars.length ? `${chart.bars.length}마디` : ''
          return (
            <div key={line.id} className="contents">
              <div className="row">
                <span className="no">{i + 1}</span>
                <input
                  className={`input chords${chart.invalid.length ? ' bad' : ''}`} value={line.chords} placeholder={taps ? "C G Am F" : "C | G | Am | F"}
                  aria-label={`${i + 1}째 줄 코드`} spellCheck={false} autoComplete="off"
                  onChange={(e) => patchLine(song.id, line.id, { chords: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); focusChords(i + 1) } }}
                />
                <input className="input ja ly-in" value={line.text} aria-label={`${i + 1}째 줄 원어 가사`} onChange={(e) => patchLine(song.id, line.id, { text: e.target.value })} />
                <input className="input ko-in" value={line.textKo} aria-label={`${i + 1}째 줄 한글 가사`} onChange={(e) => patchLine(song.id, line.id, { textKo: e.target.value })} />
                <span className={`count${!count && lyric ? ' none' : ''}`}>{count || (lyric ? '코드 없음' : '')}</span>
                <span className="tools">
                  <button type="button" className="icon" aria-label={`${i + 1}째 줄 아래에 줄 추가`} onClick={() => addLine(song.id, line.id)}>
                    <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
                  </button>
                  <button type="button" className="icon danger" aria-label={`${i + 1}째 줄 삭제`} onClick={() => removeLine(song.id, line.id)}>
                    <svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" /></svg>
                  </button>
                </span>
              </div>
              {chart.invalid.length > 0 && <div className="row"><span /><span className="row-msg" role="alert">읽지 못한 코드: {chart.invalid.join(', ')}</span></div>}
            </div>
          )
        })}
      </div>
      <div className="form-row" style={{ marginTop: 10 }}>
        <button className="btn sm" type="button" onClick={() => addLine(song.id)}>줄 추가</button>
      </div>
    </section>
  )
}
