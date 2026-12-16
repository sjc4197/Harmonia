import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Acc } from '../../components/Acc'
import { ChordName } from '../../components/panels'
import { Stage } from '../../components/Stage'
import { YouTubePlayer } from '../../components/YouTubePlayer'
import { flashChord, onNote, strum } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import { alignTaps } from '../../song/cells'
import { player, type VideoClock } from '../../song/player'
import { buildSource } from '../../song/source'
import { useImprov, type LoopMode } from '../../store/improv'
import { MAX_OCTAVE, MIN_OCTAVE, useLearn } from '../../store/learn'
import { shownChords, useProgression } from '../../store/progression'
import { useSongs } from '../../store/songs'
import {
  ROOTS, SCALE_TYPES, chordName, chordToken, connect, formatPitchName, guessKey, guideTones, noteRole, parseChordList, parsePitchName,
  pitchClass, pitchNameKey, roleMap, scaleTones, scaleType, solfege, transpose, type Chord, type RoleInfo, type ScaleId,
} from '../../theory'
import { stageMarks } from '../chordView'
import { Transport } from '../song/Transport'
import { usePosition } from '../song/usePosition'
import { explain, roleLabel, rungLabel, said } from './explain'

const MINOR_FAMILY: readonly ScaleId[] = ['naturalMinor', 'harmonicMinor', 'melodicMinor', 'minorPentatonic', 'blues']

interface Played { id: number; midi: number; info: RoleInfo; chord: Chord; next: Chord | null }

/** 즉흥연주: 조와 스케일 위에서, 코드가 바뀔 때마다 각 음의 역할을 보며 멜로디를 만든다 */
export default function ImprovPage() {
  const im = useImprov()
  const songs = useSongs((x) => x.songs)
  const options = useSongs((x) => x.options)
  const setOption = useSongs((x) => x.setOption)
  const sets = useProgression((x) => x.sets)
  const baseOctave = useLearn((x) => x.baseOctave)
  const shiftOctave = useLearn((x) => x.shiftOctave)
  const [clock, setClock] = useState<VideoClock | null>(null)
  const onClock = useCallback((c: VideoClock | null) => setClock(c), [])

  /* ---------- 코드 진행 가져오기 ---------- */
  const song = im.mode === 'song' ? songs.find((x) => x.id === im.songId) ?? songs[0] ?? null : null
  const taps = song?.timing === 'taps'
  const freeChords = useMemo(() => {
    if (im.source === 'input') return parseChordList(im.input).chords
    const set = sets.find((x) => x.id === im.source)
    return set ? shownChords(set) : []
  }, [im.source, im.input, sets])
  const source = useMemo(() => {
    const opts = { baseOctave, smooth: options.smooth, leftHand: options.leftHand, pattern: options.pattern }
    if (song) {
      return buildSource(song.lines, song.bpm, song.beatsPerBar, {
        ...opts, transpose: song.transpose, taps: taps ? { taps: alignTaps(song.lines, song.taps), end: song.end } : undefined,
      })
    }
    // 자유 연습: 코드 하나가 한 마디
    return buildSource([{ chords: freeChords.map(chordToken).join(' | ') }], options.bpm, 4, opts)
  }, [song, taps, freeChords, options.bpm, options.smooth, options.leftHand, options.pattern, baseOctave])
  const { timeline, runs, voicings } = source

  /* ---------- 재생 ---------- */
  useEffect(() => { player.setSource(source) }, [source])
  useEffect(() => { player.metronome = options.metronome; player.sound = options.sound }, [options.metronome, options.sound])
  useEffect(() => { player.setVideo(song?.video ? clock : null, taps ? 0 : song?.video?.offset ?? 0) }, [clock, song, taps])
  useEffect(() => { player.pause(); player.seek(0) }, [im.mode, song?.id])
  useEffect(() => () => { player.setLoop(null); player.pause(); player.setVideo(null); player.setSource(null) }, [])

  const pos = usePosition(timeline)
  const run = Math.max(0, source.runOfSegment[pos.segment] ?? 0)
  const loopOn = im.loop !== 'off'
  const after = (i: number) => (i + 1 < runs.length ? i + 1 : loopOn && runs.length > 1 ? 0 : -1)
  const cur = runs[run]?.chord ?? null
  const nextIdx = runs.length ? after(run) : -1
  const laterIdx = nextIdx >= 0 && runs.length > 2 ? after(nextIdx) : -1
  const next = nextIdx >= 0 ? runs[nextIdx].chord : null
  const later = laterIdx >= 0 ? runs[laterIdx].chord : null
  const voicing = voicings[run]

  // 반복: 전체 / 지금 코드(자유) · 지금 줄(노래)
  const [here, setHere] = useState<{ start: number; end: number } | null>(null)
  useEffect(() => {
    if (im.loop === 'all') player.setLoop({ start: 0, end: timeline.totalBeats })
    else if (im.loop === 'here' && here) player.setLoop(here)
    else player.setLoop(null)
  }, [im.loop, here, timeline.totalBeats])
  useEffect(() => { if (im.loop === 'here' && !here) im.set({ loop: 'all' }) }, [im, here])
  const chooseLoop = (id: string) => {
    if (id === 'here') {
      if (song) {
        const line = timeline.bars[pos.bar]?.line
        const bars = timeline.bars.filter((b) => b.line === line)
        if (bars.length) setHere({ start: bars[0].start, end: bars[bars.length - 1].start + bars[bars.length - 1].length })
      } else if (runs[run]) setHere({ start: runs[run].start, end: runs[run].start + runs[run].beats })
    }
    im.set({ loop: id as LoopMode })
  }

  useEffect(() => { if (pos.playing) flashChord() }, [run, pos.playing])
  const seekRun = (i: number) => { const r = runs[(i + runs.length) % runs.length]; if (r) player.seek(r.start) }
  const sound = () => { if (voicing) strum(voicing.notes.map((n) => n.midi)) }
  useShortcuts({ space: () => player.toggle(), left: () => seekRun(run - 1), right: () => seekRun(run + 1) })

  /* ---------- 조·스케일과 역할 ---------- */
  const key = parsePitchName(im.key) ?? parsePitchName('C')!
  const scale = useMemo(() => scaleTones(key, im.scale), [im.key, im.scale]) // eslint-disable-line react-hooks/exhaustive-deps
  const roles = useMemo(() => (cur ? roleMap(cur, scale, im.scale) : null), [cur, scale, im.scale])
  const guide = useMemo(() => (next ? guideTones(next) : []), [next])
  const guidePc = new Map(guide.map((t) => [pitchClass(t.name), t]))
  const moves = next && voicing ? connect(voicing.notes.filter((n) => !n.isBass).map((n) => n.midi), next) : []

  const keyInfo = useMemo(() => {
    if (!roles) return undefined
    const map = new Map<number, { cls: string; en?: string; ko?: string }>()
    const low = 12 * (baseOctave + 1)
    for (let midi = low; midi < low + 36; midi++) {
      const r = roles[midi % 12]
      const cls = (r.role === 'root' ? 'r-chord r-root' : `r-${r.role}`) + (guidePc.has(r.pc) ? ' r-target' : '')
      map.set(midi, r.role === 'outside' ? { cls } : { cls, en: formatPitchName(r.name), ko: solfege(r.name) })
    }
    return map
  }, [roles, baseOctave, guide]) // eslint-disable-line react-hooks/exhaustive-deps

  const guess = () => {
    const chords = runs.map((r) => r.chord)
    if (!chords.length) return
    const major = guessKey(chords)
    const k = MINOR_FAMILY.includes(im.scale) ? transpose(major, { degree: 6, semitones: 9, label: '', ko: '' }) : major
    im.set({ key: pitchNameKey(k) })
  }

  /* ---------- 방금 친 음 ---------- */
  const [played, setPlayed] = useState<Played[]>([])
  const ctx = useRef({ cur, next, scale, scaleId: im.scale })
  ctx.current = { cur, next, scale, scaleId: im.scale }
  useEffect(() => onNote(({ midi, source: from }) => {
    const c = ctx.current
    if (from !== 'pointer' || !c.cur) return
    const info = noteRole(midi % 12, c.cur, c.scale, c.scaleId)
    setPlayed((h) => [{ id: performance.now(), midi, info, chord: c.cur!, next: c.next }, ...h].slice(0, 8))
  }), [])

  const lineNow = song ? song.lines[timeline.bars[pos.bar]?.line ?? -1] : undefined

  return (
    <>
      <main className="main merged">
        <section className="panel setup">
          <h2>
            연습 설정
            <span className="seg side" role="group" aria-label="연습 방식">
              <button type="button" aria-pressed={im.mode === 'free'} onClick={() => im.set({ mode: 'free' })}>자유 연습</button>
              <button type="button" aria-pressed={im.mode === 'song'} onClick={() => im.set({ mode: 'song' })}>노래 기반</button>
            </span>
          </h2>
          <div className="two">
            <label>Key<select className="select" aria-label="Key" value={im.key} onChange={(e) => im.set({ key: e.target.value })}>
              {ROOTS.map((r) => <option key={pitchNameKey(r)} value={pitchNameKey(r)}>{formatPitchName(r)}</option>)}
            </select></label>
            <label>Scale<span className="row">
              <select className="select" aria-label="Scale" value={im.scale} onChange={(e) => im.set({ scale: e.target.value as ScaleId })}>
                {SCALE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.ko}</option>)}
              </select>
              <button type="button" className="guess" disabled={!runs.length} onClick={guess}>진행에서 추정</button>
            </span></label>
          </div>
          {im.mode === 'free' ? <FreeSource /> : (
            <label>노래
              {songs.length ? (
                <select className="select" aria-label="노래" value={song?.id} onChange={(e) => im.set({ songId: e.target.value })}>
                  {songs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                </select>
              ) : <span className="note-line">노래 화면에서 곡을 먼저 만들어 주세요.</span>}
            </label>
          )}
          <Feedback played={played} />
        </section>

        <section className="panel">
          <div className={`im${song ? ' with-video' : ''}`}>
            {song && (
              <div className="im-video">
                {song.video
                  ? <YouTubePlayer videoId={song.video.videoId} onClock={onClock} />
                  : <div className="video"><div className="video-empty">이 곡에는 유튜브 주소가 없습니다. 코드만 재생됩니다.</div></div>}
              </div>
            )}
            {cur && roles ? (
              <div className="im-body">
                <div className="hdr">
                  <ChordName chord={cur} />
                  <span className="tg now">지금</span>
                  {next && <><span className="arr">→</span><span className="nx"><Acc text={chordName(next)} /></span><span className="tg next">다음</span></>}
                  {later && <><span className="arr">→</span><span className="lt"><Acc text={chordName(later)} /></span><span className="tg later">다다음</span></>}
                  <span className="sc">{formatPitchName(key)} {scaleType(im.scale).ko} · 지금 코드 위에서 각 음의 역할</span>
                </div>
                <div className="ladder" style={{ '--n': scale.length } as CSSProperties}>
                  {scale.map((t) => {
                    const r = roles[t.pc]
                    const l = rungLabel(r)
                    const g = guidePc.get(t.pc)
                    return (
                      <div key={t.degree} className={`rung ${r.role === 'root' ? 'chord root' : r.role}`}>
                        {g && <span className="tgt">다음 {g.interval.label}</span>}
                        <b><Acc text={formatPitchName(t.name)} /></b>
                        <i><Acc text={solfege(t.name)} /></i>
                        <small><Acc text={t.degree} /></small>
                        {l.text && <span className="role">{l.text}{l.small && <em><Acc text={l.small} /></em>}</span>}
                      </div>
                    )
                  })}
                </div>
                {next ? (
                  <div className="im-go">
                    <span className="go-t">다음 코드<br /><b><Acc text={chordName(next)} /></b>로 갈 때</span>
                    {moves.map((m, i) => (
                      <span key={i} className={`mvc${m.step === 0 ? ' stay' : ''}`}>
                        <span className="n"><b><Acc text={formatPitchName(voicing!.notes.find((n) => n.midi === m.from)!.name)} /></b><i><Acc text={solfege(voicing!.notes.find((n) => n.midi === m.from)!.name)} /></i></span>
                        <span className="ar">{m.step === 0 ? '━' : m.step > 0 ? '↗' : '↘'}</span>
                        <span className="n to"><b><Acc text={formatPitchName(m.to.name)} /></b><i><Acc text={solfege(m.to.name)} /></i></span>
                        <span className="how">{m.step === 0 ? '그대로' : `${Math.abs(m.step) === 1 ? '반음' : Math.abs(m.step) === 2 ? '온음' : `반음 ${Math.abs(m.step)}개`} ${m.step > 0 ? '위' : '아래'}`}</span>
                      </span>
                    ))}
                  </div>
                ) : <div className="note-line">마지막 코드입니다. 반복을 켜면 처음 코드로 이어집니다.</div>}
              </div>
            ) : (
              <div className="empty">
                {im.mode === 'free' ? '코드 진행을 입력하거나 저장한 진행을 고르면 여기에 각 음의 역할이 나옵니다.' : '노래를 고르면 곡의 코드에 맞춰 각 음의 역할이 나옵니다.'}
              </div>
            )}
          </div>
          <div className="ctl">
            <button className="btn" type="button" disabled={!runs.length} onClick={() => seekRun(run - 1)}>이전 코드</button>
            <button className="btn" type="button" disabled={!runs.length} onClick={() => seekRun(run + 1)}>다음 코드</button>
            <button className="btn go push" type="button" disabled={!voicing} onClick={sound}>소리 듣기</button>
          </div>
        </section>
      </main>

      <div className="dock">
        <section className="tray">
          {song ? (
            <div className="im-lyric">
              <h2>가사</h2>
              {lineNow?.text || lineNow?.textKo
                ? <span className="ly"><b className="ja">{lineNow.text}</b>{lineNow.textKo && <i>{lineNow.textKo}</i>}</span>
                : <span className="tray-empty">이 부분에는 가사가 없습니다.</span>}
            </div>
          ) : (
            <>
              <h2>코드 진행</h2>
              {runs.length ? (
                <ul className="chips">
                  {runs.map((r, i) => (
                    <li key={i}><button type="button" className="chip" aria-current={i === run} onClick={() => seekRun(i)}>
                      <span className="chip-n">{i + 1}</span><Acc text={chordName(r.chord)} />
                    </button></li>
                  ))}
                </ul>
              ) : <span className="tray-empty">코드 진행이 없습니다.</span>}
            </>
          )}
        </section>
        <Transport
          pos={pos} totalBars={timeline.bars.length} beatsPerBar={timeline.beatsPerBar} kind={timeline.kind}
          bpm={song ? undefined : options.bpm} onBpm={song ? undefined : (bpm) => setOption('bpm', bpm)}
          loop={{
            value: im.loop,
            options: [{ id: 'off', label: '끄기' }, { id: 'all', label: '전체' }, { id: 'here', label: song ? '지금 줄' : '지금 코드' }],
            onChange: chooseLoop,
          }}
        />
      </div>

      <Stage
        baseOctave={baseOctave} marks={voicing ? stageMarks(voicing.notes) : []} animKey={`${run}:${baseOctave}:${options.leftHand}:${options.smooth}`}
        keyInfo={keyInfo} overlay={<Legend />}
        onOctave={shiftOctave} canShift={[baseOctave > MIN_OCTAVE, baseOctave < MAX_OCTAVE]}
      />
    </>
  )
}

/** 자유 연습: 직접 입력하거나 저장한 코드 진행을 고른다 */
function FreeSource() {
  const im = useImprov()
  const sets = useProgression((x) => x.sets)
  const [text, setText] = useState(im.input)
  const [bad, setBad] = useState<string[]>([])
  const apply = (e: FormEvent) => {
    e.preventDefault()
    const parsed = parseChordList(text)
    setBad(parsed.invalid)
    if (parsed.chords.length) im.set({ input: text, source: 'input' })
  }
  return (
    <form className="src-row" onSubmit={apply}>
      <label>코드 진행
        <span className="row">
          <select className="select" aria-label="코드 진행 가져오기" value={im.source} onChange={(e) => im.set({ source: e.target.value })}>
            <option value="input">직접 입력</option>
            {sets.map((s) => <option key={s.id} value={s.id}>저장: {s.name}</option>)}
          </select>
          {im.source === 'input' && <>
            <input className={`input${bad.length ? ' bad' : ''}`} value={text} aria-label="코드 진행 입력" spellCheck={false} placeholder="Cmaj7 Am7 Dm7 G7"
              onChange={(e) => { setText(e.target.value); setBad([]) }} />
            <button className="btn sm" type="submit" disabled={!text.trim()}>적용</button>
          </>}
        </span>
      </label>
      {bad.length > 0 && <span className="note-line bad" role="alert">읽지 못한 코드: {bad.join(', ')}</span>}
    </form>
  )
}

function Feedback({ played }: { played: Played[] }) {
  const last = played[0]
  return (
    <div className="fb" aria-live="polite">
      <div className="head">
        <span className="lbl">방금 친 음</span>
        {last && <><b><Acc text={formatPitchName(last.info.name)} /></b><span className={`role ${last.info.role}`}><Acc text={roleLabel(last.info)} /></span></>}
      </div>
      <p><Acc text={last ? explain(last.info, last.chord, last.next) : '건반을 눌러 보세요. 지금 코드 위에서 그 음이 어떤 역할인지 알려 줍니다.'} /></p>
      {played.length > 1 && (
        <div className="hist" aria-label="최근에 친 음">
          {played.slice(1).map((p) => <span key={p.id} className={p.info.role} title={said(p.info.name)}><Acc text={formatPitchName(p.info.name)} /></span>)}
        </div>
      )}
    </div>
  )
}

function Legend() {
  return (
    <div className="im-legend" aria-label="건반 색">
      <span><i className="sw sound" />지금 울리는 코드</span>
      <span><i className="sw chord" />안정적인 음 (코드톤)</span>
      <span><i className="sw root" />근음</span>
      <span><i className="sw tension" />색을 더하는 음</span>
      <span><i className="sw avoid" />짧게만</span>
      <span><i className="sw blue" />블루 노트</span>
      <span><i className="sw outside" />스케일 밖</span>
      <span><i className="sw target" />다음 코드의 핵심음</span>
    </div>
  )
}
