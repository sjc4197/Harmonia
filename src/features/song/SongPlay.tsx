import { useCallback, useEffect, useMemo, useState } from 'react'
import { Acc } from '../../components/Acc'
import { ChordName, NotesPanel } from '../../components/panels'
import { Stage } from '../../components/Stage'
import { YouTubePlayer } from '../../components/YouTubePlayer'
import { flashChord, strum } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import { alignTaps, refAt, setTap, tokenAt } from '../../song/cells'
import type { Song } from '../../song/model'
import { player, type VideoClock } from '../../song/player'
import { buildSource, transposer } from '../../song/source'
import { nextChange } from '../../song/timeline'
import { MAX_OCTAVE, MIN_OCTAVE, useLearn } from '../../store/learn'
import { useSongs } from '../../store/songs'
import { chordName, parseChordSymbol, voiceChord } from '../../theory'
import { noteStrips, stageMarks } from '../chordView'
import { EditPanel } from './EditPanel'
import { formatTime } from './format'
import { RecordPanel } from './RecordPanel'
import { Sheet, sheetView, type SheetCell, type SheetSlot } from './Sheet'
import { Transport } from './Transport'
import { usePosition } from './usePosition'

const INVERSIONS = ['기본 자리', '1전위', '2전위', '3전위', '4전위']

type Mode = 'play' | 'edit' | 'record'

export function SongPlay({ song, onEdit }: { song: Song; onEdit: () => void }) {
  const songs = useSongs((s) => s.songs)
  const options = useSongs((s) => s.options)
  const { selectSong, patchSong } = useSongs.getState()
  const baseOctave = useLearn((s) => s.baseOctave)
  const shiftOctave = useLearn((s) => s.shiftOctave)
  const [clock, setClock] = useState<VideoClock | null>(null)
  const [mode, setMode] = useState<Mode>('play')
  const [selected, setSelected] = useState<number | null>(null)
  const [next, setNext] = useState(0)

  const taps = song.timing === 'taps'
  const tapList = useMemo(() => (taps ? alignTaps(song.lines, song.taps) : []), [taps, song.lines, song.taps])
  const source = useMemo(
    () => buildSource(song.lines, song.bpm, song.beatsPerBar, {
      baseOctave, smooth: options.smooth, leftHand: options.leftHand, pattern: options.pattern, transpose: song.transpose,
      taps: taps ? { taps: tapList, end: song.end } : undefined,
    }),
    [song.lines, song.bpm, song.beatsPerBar, song.transpose, song.end, taps, tapList, baseOctave, options.smooth, options.leftHand, options.pattern],
  )
  const { timeline } = source
  const display = useMemo(() => transposer(song.lines, song.transpose ?? 0), [song.lines, song.transpose])
  const view = useMemo(() => sheetView(song.lines, timeline, display), [song.lines, timeline, display])
  const pos = usePosition(timeline)

  useEffect(() => { player.setSource(source) }, [source])
  useEffect(() => {
    player.metronome = options.metronome
    player.sound = options.sound && mode !== 'record'
  }, [options.metronome, options.sound, mode])
  useEffect(() => { player.setVideo(song.video ? clock : null, taps ? 0 : song.video?.offset ?? 0) }, [clock, song.video, taps])
  // 다른 곡이나 다른 화면으로 가면 멈춘다
  useEffect(() => () => { player.freeRun = false; player.pause(); player.setVideo(null); player.setSource(null) }, [song.id])
  const onClock = useCallback((c: VideoClock | null) => setClock(c), [])

  const run = source.runOfSegment[pos.segment] ?? -1
  const voicing = run >= 0 ? source.voicings[run] : null
  const chord = run >= 0 ? source.runs[run].chord : null
  const upcoming = nextChange(timeline, pos.segment, (a, b) => chordName(a) === chordName(b))
  const animKey = `${song.id}:${run}:${baseOctave}:${options.smooth}:${options.leftHand}:${song.transpose ?? 0}`

  // 재생 중에 코드가 바뀌면 조명이 번쩍인다
  useEffect(() => { if (pos.playing && run >= 0 && mode !== 'record') flashChord() }, [run, pos.playing, mode])

  const seekBar = (bar: number) => { const b = timeline.bars[bar]; if (b) player.seek(b.start) }

  /* ---------- 타이밍 찍기 ---------- */
  const latestTaps = () => {
    const s = useSongs.getState().songs.find((x) => x.id === song.id)!
    return alignTaps(s.lines, s.taps)
  }
  const startRecord = (from: number) => {
    const list = latestTaps()
    let prev: number | null = null
    for (let i = from - 1; i >= 0 && prev === null; i--) prev = list[i]
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    setSelected(null)
    setNext(from)
    setMode('record')
    player.freeRun = true
    player.sound = false
    player.seek(prev !== null ? Math.max(0, prev - 2) : 0)
    player.play()
  }
  const stopRecord = () => {
    player.pause()
    player.freeRun = false
    setMode('play')
  }
  const tap = () => {
    const t = player.currentBeat()
    const list = latestTaps()
    if (next >= list.length) {
      patchSong(song.id, { end: Math.round(t * 1000) / 1000 })
      stopRecord()
      return
    }
    patchSong(song.id, { taps: setTap(list, next, t) })
    setNext(next + 1)
  }
  const undo = () => {
    if (next <= 0) return
    const list = latestTaps()
    list[next - 1] = null
    patchSong(song.id, { taps: list })
    setNext(next - 1)
  }

  /* ---------- 고치기 ---------- */
  const pickSlot = (s: SheetSlot) => {
    setSelected(s.flat)
    const bar = timeline.bars.find((b) => (timeline.kind === 'bars' ? b.index === refBar(s) : b.cell === s.flat))
    if (bar && !player.isPlaying) player.seek(bar.start)
    if (s.chord) strum(voiceChord(s.chord, { baseOctave }).map((n) => n.midi))
  }
  // 마디 방식에서 칸이 속한 마디 번호
  const refBar = (s: SheetSlot) => view.flatMap((l) => l.cells).find((c) => c.slots.includes(s))?.bar ?? -1
  const onCell = (cell: SheetCell) => { if (cell.bar >= 0) seekBar(cell.bar) }

  useShortcuts(mode === 'record'
    ? { space: tap, backspace: undo, escape: stopRecord }
    : {
        space: () => player.toggle(),
        left: () => seekBar(Math.max(0, pos.bar - 1)),
        right: () => seekBar(Math.min(timeline.bars.length - 1, pos.bar + 1)),
        escape: mode === 'edit' ? () => { setMode('play'); setSelected(null) } : undefined,
      })

  const nudge = (d: number) => song.video && patchSong(song.id, { video: { ...song.video, offset: Math.max(0, Math.round((song.video.offset + d) * 100) / 100) } })
  const total = taps ? tapList.length : timeline.bars.length
  const tapped = tapList.filter((t) => t !== null).length
  const nextRef = mode === 'record' ? refAt(song.lines, next) : null
  const nextToken = nextRef ? tokenAt(song.lines, nextRef) : undefined
  const nextChord = nextToken ? parseChordSymbol(nextToken) : null

  const actions = mode === 'record' ? null : (
    <>
      {taps && <button className="btn" type="button" disabled={!tapList.length} onClick={() => startRecord(0)}>타이밍 찍기</button>}
      <button
        className={`btn${mode === 'edit' ? ' on' : ''}`} type="button" aria-pressed={mode === 'edit'}
        onClick={() => { setMode(mode === 'edit' ? 'play' : 'edit'); setSelected(null) }}
      >고치기</button>
    </>
  )

  return (
    <>
      <main className="main song">
        <section className="panel">
          {song.video ? (
            <YouTubePlayer videoId={song.video.videoId} onClock={onClock} />
          ) : (
            <div className="video"><div className="video-empty">곡 편집에서 유튜브 주소를 넣으면 여기에서 노래가 함께 재생됩니다.</div></div>
          )}
          <div className="song-pick">
            <select className="select" aria-label="곡 선택" value={song.id} disabled={mode === 'record'} onChange={(e) => selectSong(e.target.value)}>
              {songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <button className="btn sm" type="button" disabled={mode === 'record'} onClick={onEdit}>곡 편집</button>
          </div>
          {taps ? (
            <div className="meta">
              <span>타이밍<b>직접 찍기</b></span>
              <span>찍은 칸<b>{tapped} / {tapList.length}</b></span>
              <span>끝<b>{song.end !== undefined ? formatTime(song.end) : '–'}</b></span>
            </div>
          ) : (
            <div className="meta">
              <span>빠르기<b>{song.bpm} BPM</b></span>
              <span>박자<b>{song.beatsPerBar === 6 ? '6 / 8' : `${song.beatsPerBar} / 4`}</b></span>
              <span>
                첫 마디
                {song.video ? (
                  <span className="nudge">
                    <button type="button" aria-label="첫 마디를 0.05초 앞으로" onClick={() => nudge(-0.05)}>−</button>
                    <b>{formatTime(song.video.offset)}</b>
                    <button type="button" aria-label="첫 마디를 0.05초 뒤로" onClick={() => nudge(0.05)}>+</button>
                  </span>
                ) : <b>–</b>}
              </span>
            </div>
          )}
        </section>

        <section className="panel">
          {view.length ? (
            <Sheet
              view={view} timeline={timeline} rows={options.rows} bar={pos.bar} onCell={onCell}
              editing={mode === 'edit'} selected={selected} onSlot={pickSlot} next={mode === 'record' ? next : null}
            />
          ) : (
            <div className="empty">아직 코드가 없습니다. [곡 편집]에서 코드 악보를 붙여 넣어 주세요.</div>
          )}
          {taps && tapped === 0 && view.length > 0 && mode === 'play' && (
            <p className="note-line sheet-hint">아직 타이밍이 없습니다. [타이밍 찍기]를 누르고 노래를 들으며 코드가 바뀔 때마다 스페이스바를 누르세요.</p>
          )}
        </section>

        <section className="panel">
          {mode === 'record' ? (
            <RecordPanel next={next} total={tapList.length} chord={nextChord ? display(nextChord) : nextChord} onTap={tap} onUndo={undo} onStop={stopRecord} />
          ) : mode === 'edit' ? (
            <EditPanel song={song} selected={selected} onSelect={setSelected} display={display} onRetap={startRecord} />
          ) : (
            <>
              <div className="now-lcd">
                {chord ? <ChordName chord={chord} /> : <div className="lcd-name">–</div>}
                <div className="nextc">
                  다음 코드<b>{upcoming?.chord ? <Acc text={chordName(upcoming.chord)} /> : '–'}</b>
                  {options.smooth && voicing && voicing.inversion > 0 && <small>{INVERSIONS[voicing.inversion]}</small>}
                </div>
              </div>
              {chord && voicing
                ? <NotesPanel strips={noteStrips(chord, voicing.notes, options.leftHand && !chord.bass ? '왼손' : '베이스')} animKey={animKey} />
                : <div className="empty">재생하면 지금 코드의 구성음이 나옵니다.</div>}
            </>
          )}
        </section>
      </main>

      <Transport
        pos={pos} totalBars={total} beatsPerBar={timeline.beatsPerBar} kind={timeline.kind} showRows
        actions={actions} locked={mode === 'record'}
        transpose={song.transpose ?? 0} onTranspose={(n) => patchSong(song.id, { transpose: n })}
      />

      <Stage
        baseOctave={baseOctave} marks={voicing && mode !== 'record' ? stageMarks(voicing.notes) : []} animKey={animKey}
        onOctave={shiftOctave} canShift={[baseOctave > MIN_OCTAVE, baseOctave < MAX_OCTAVE]}
      />
    </>
  )
}
