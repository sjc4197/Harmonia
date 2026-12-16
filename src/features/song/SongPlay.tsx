import { useCallback, useEffect, useMemo, useState } from 'react'
import { Acc } from '../../components/Acc'
import { ChordName, NotesPanel } from '../../components/panels'
import { Stage } from '../../components/Stage'
import { YouTubePlayer } from '../../components/YouTubePlayer'
import { flashChord } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import type { Song } from '../../song/model'
import { player, type VideoClock } from '../../song/player'
import { buildSource } from '../../song/source'
import { nextChange } from '../../song/timeline'
import { MAX_OCTAVE, MIN_OCTAVE, useLearn } from '../../store/learn'
import { useSongs } from '../../store/songs'
import { chordName } from '../../theory'
import { noteStrips, stageMarks } from '../chordView'
import { Sheet } from './Sheet'
import { Transport } from './Transport'
import { usePosition } from './usePosition'

const INVERSIONS = ['기본 자리', '1전위', '2전위', '3전위', '4전위']

export const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60)
  return `${m}:${(seconds - m * 60).toFixed(2).padStart(5, '0')}`
}

export function SongPlay({ song, onEdit }: { song: Song; onEdit: () => void }) {
  const songs = useSongs((s) => s.songs)
  const options = useSongs((s) => s.options)
  const { selectSong, patchSong } = useSongs.getState()
  const baseOctave = useLearn((s) => s.baseOctave)
  const shiftOctave = useLearn((s) => s.shiftOctave)
  const [clock, setClock] = useState<VideoClock | null>(null)

  const source = useMemo(
    () => buildSource(song.lines, song.bpm, song.beatsPerBar, {
      baseOctave, smooth: options.smooth, leftHand: options.leftHand, pattern: options.pattern, transpose: song.transpose,
    }),
    [song.lines, song.bpm, song.beatsPerBar, song.transpose, baseOctave, options.smooth, options.leftHand, options.pattern],
  )
  const { timeline } = source
  const pos = usePosition(timeline)

  useEffect(() => { player.setSource(source) }, [source])
  useEffect(() => { player.metronome = options.metronome; player.sound = options.sound }, [options.metronome, options.sound])
  useEffect(() => { player.setVideo(song.video ? clock : null, song.video?.offset ?? 0) }, [clock, song.video])
  // 다른 곡이나 다른 화면으로 가면 멈춘다
  useEffect(() => () => { player.pause(); player.setVideo(null); player.setSource(null) }, [song.id])
  const onClock = useCallback((c: VideoClock | null) => setClock(c), [])

  const run = source.runOfSegment[pos.segment] ?? -1
  const voicing = run >= 0 ? source.voicings[run] : null
  const chord = run >= 0 ? source.runs[run].chord : null
  const upcoming = nextChange(timeline, pos.segment, (a, b) => chordName(a) === chordName(b))
  const animKey = `${song.id}:${run}:${baseOctave}:${options.smooth}:${options.leftHand}:${song.transpose ?? 0}`

  // 재생 중에 코드가 바뀌면 조명이 번쩍인다
  useEffect(() => { if (pos.playing && run >= 0) flashChord() }, [run, pos.playing])

  const seekBar = (bar: number) => player.seek(bar * timeline.beatsPerBar)
  useShortcuts({
    space: () => player.toggle(),
    left: () => seekBar(Math.max(0, pos.bar - 1)),
    right: () => seekBar(Math.min(timeline.bars.length - 1, pos.bar + 1)),
  })
  const nudge = (d: number) => song.video && patchSong(song.id, { video: { ...song.video, offset: Math.max(0, Math.round((song.video.offset + d) * 100) / 100) } })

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
            <select className="select" aria-label="곡 선택" value={song.id} onChange={(e) => selectSong(e.target.value)}>
              {songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <button className="btn sm" type="button" onClick={onEdit}>곡 편집</button>
          </div>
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
        </section>

        <section className="panel">
          {timeline.bars.length ? (
            <Sheet lines={song.lines} timeline={timeline} rows={options.rows} bar={pos.bar} onSeek={seekBar} />
          ) : (
            <div className="empty">아직 코드가 없습니다. [곡 편집]에서 줄마다 코드를 적어 주세요.</div>
          )}
        </section>

        <section className="panel">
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
        </section>
      </main>

      <Transport
        pos={pos} totalBars={timeline.bars.length} beatsPerBar={timeline.beatsPerBar} showRows
        transpose={song.transpose ?? 0} onTranspose={(n) => patchSong(song.id, { transpose: n })}
      />

      <Stage
        baseOctave={baseOctave} marks={voicing ? stageMarks(voicing.notes) : []} animKey={animKey}
        onOctave={shiftOctave} canShift={[baseOctave > MIN_OCTAVE, baseOctave < MAX_OCTAVE]}
      />
    </>
  )
}
