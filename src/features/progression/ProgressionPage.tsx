import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Acc } from '../../components/Acc'
import { ChordFacts, ChordName, Lcd, NotesPanel } from '../../components/panels'
import { Stage } from '../../components/Stage'
import { Tray, stepTarget } from '../../components/Tray'
import { flashChord, strum } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import { player } from '../../song/player'
import { buildSource } from '../../song/source'
import { MAX_OCTAVE, MIN_OCTAVE, useLearn } from '../../store/learn'
import { shownChords, useActiveSet, useProgression, type ProgressionSet } from '../../store/progression'
import { useSongs } from '../../store/songs'
import {
  PROGRESSION_PRESETS, ROOTS, chordName, formatPitchName, parseChordList, parsePitchName, pitchNameKey, presetChords,
  transposeFromC, voiceSequence,
} from '../../theory'
import { noteStrips, stageMarks } from '../chordView'
import { Transport } from '../song/Transport'
import { usePosition } from '../song/usePosition'

const BEATS = 4
const INVERSIONS = ['기본 자리', '1전위', '2전위', '3전위', '4전위']

export default function ProgressionPage() {
  const set = useActiveSet()
  const index = useProgression((s) => s.index)
  const setIndex = useProgression((s) => s.setIndex)
  const baseOctave = useLearn((s) => s.baseOctave)
  const shiftOctave = useLearn((s) => s.shiftOctave)
  const options = useSongs((s) => s.options)
  const setOption = useSongs((s) => s.setOption)

  // 한 코드가 한 마디. 키를 옮긴 뒤의 코드로 재생하고 보여 준다
  const chords = useMemo(() => shownChords(set), [set])
  const source = useMemo(
    () => buildSource([{ chords: chords.map(chordName).join(' | ') }], options.bpm, BEATS, {
      baseOctave, smooth: options.smooth, leftHand: options.leftHand, pattern: options.pattern,
    }),
    [chords, options.bpm, options.smooth, options.leftHand, options.pattern, baseOctave],
  )
  const pos = usePosition(source.timeline)

  useEffect(() => { player.setVideo(null); player.setSource(source) }, [source])
  useEffect(() => { player.metronome = options.metronome; player.sound = options.sound }, [options.metronome, options.sound])
  useEffect(() => () => { player.pause(); player.setSource(null) }, [])
  // 다른 진행을 고르면 처음부터
  useEffect(() => { player.pause(); player.seek(0) }, [set.id])

  // 들어왔을 때 고른 코드가 없으면 첫 코드부터 보여 준다
  useEffect(() => {
    if (index < 0 && chords.length) setIndex(0)
  }, [index, chords.length, setIndex])

  // 재생 중에는 지금 마디의 코드를 따라간다
  useEffect(() => {
    if (!pos.playing) return
    if (pos.bar !== useProgression.getState().index) setIndex(pos.bar)
    flashChord()
  }, [pos.playing, pos.bar, setIndex])

  const chord = chords[index]
  const voicing = chord ? source.voicings[index] : undefined
  const next = chords.length > 1 && index >= 0 ? chords[(index + 1) % chords.length] : null
  const animKey = `${set.items[index]?.id ?? 'none'}|${baseOctave}|${set.transpose ?? 0}|${options.smooth}|${options.leftHand}`

  const sound = (i: number) => { const v = source.voicings[i]; if (v) strum(v.notes.map((n) => n.midi)) }
  const goTo = (i: number) => {
    setIndex(i)
    player.seek(i * BEATS)
    if (!player.isPlaying) sound(i)
  }
  const step = (d: number) => { const t = stepTarget(d); if (t) goTo(t.index) }
  useShortcuts({ left: () => step(-1), right: () => step(1), space: () => player.toggle() })

  return (
    <>
      <main className="main">
        <section className="panel">
          <SetList activeId={set.id} />
          <PresetRow />
          <ChordEntry />
        </section>

        <section className="panel">
          {chord ? (
            <Lcd aside={next && (
              <div className="next-up">
                {options.smooth && voicing && voicing.inversion > 0 && <span style={{ color: 'var(--color-amber)' }}>{INVERSIONS[voicing.inversion]}<br /></span>}
                다음 코드<b><Acc text={chordName(next)} /></b>
              </div>
            )}>
              <ChordName chord={chord} />
              <ChordFacts chord={chord} />
            </Lcd>
          ) : (
            <Lcd>
              <div className="lcd-name small">코드를 담아 보세요</div>
              <div className="lcd-desc">
                왼쪽 칸에 코드를 입력하거나, 코드 학습 화면에서 [코드 진행에 담기]를 누르면 여기에 차례로 놓입니다.
              </div>
            </Lcd>
          )}
          <div className="ctl">
            <button className="btn" type="button" disabled={!chords.length} onClick={() => step(-1)}>이전 코드</button>
            <button className="btn" type="button" disabled={!chords.length} onClick={() => step(1)}>다음 코드</button>
            <button className="btn go push" type="button" disabled={!chord} onClick={() => sound(index)}>소리 듣기</button>
          </div>
        </section>

        <section className="panel">
          <h2>구성음</h2>
          {chord && voicing
            ? <NotesPanel strips={noteStrips(chord, voicing.notes, options.leftHand && !chord.bass ? '왼손' : '베이스')} animKey={animKey} />
            : <div className="empty">코드를 고르면 구성음이 여기에 나옵니다.</div>}
        </section>
      </main>

      <div className="dock">
        <Tray onGo={goTo} editable />
        <Transport
          pos={pos} totalBars={chords.length} beatsPerBar={BEATS}
          bpm={options.bpm} onBpm={(bpm) => setOption('bpm', bpm)}
          transpose={set.transpose ?? 0} onTranspose={(n) => useProgression.getState().setTranspose(n)}
        />
      </div>

      <Stage
        baseOctave={baseOctave} marks={voicing ? stageMarks(voicing.notes) : []} animKey={animKey}
        onOctave={(d) => {
          shiftOctave(d)
          if (chord && !player.isPlaying) {
            const moved = voiceSequence(chords, { baseOctave: useLearn.getState().baseOctave, smooth: options.smooth, leftHand: options.leftHand })[index]
            setTimeout(() => strum(moved.notes.map((n) => n.midi)), 0)
          }
        }}
        canShift={[baseOctave > MIN_OCTAVE, baseOctave < MAX_OCTAVE]}
      />
    </>
  )
}

/** 저장해 둔 코드 진행들 */
function SetList({ activeId }: { activeId: string }) {
  const sets = useProgression((s) => s.sets)
  const { newSet, selectSet, renameSet, deleteSet } = useProgression.getState()
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <>
      <h2>
        코드 진행 목록
        <button className="btn sm side" type="button" onClick={newSet}>새 진행</button>
      </h2>
      <div className="sets">
        {sets.map((s) => (
          <div key={s.id} className="set" aria-current={s.id === activeId}>
            {editing === s.id ? (
              <RenameInput set={s} onDone={(name) => { if (name) renameSet(s.id, name); setEditing(null) }} />
            ) : (
              <button type="button" className="pick" onClick={() => selectSet(s.id)}>{s.name}</button>
            )}
            <small>코드 {s.items.length}개</small>
            <button type="button" className="icon" aria-label={`${s.name} 이름 바꾸기`} onClick={() => setEditing(s.id)}>
              <svg viewBox="0 0 16 16"><path d="M11 2.5 13.5 5 5.5 13H3v-2.5z" /></svg>
            </button>
            <button
              type="button" className="icon danger" aria-label={`${s.name} 삭제`}
              onClick={() => { if (s.items.length === 0 || confirm(`"${s.name}"을(를) 삭제할까요? 담긴 코드 ${s.items.length}개도 함께 지워집니다.`)) deleteSet(s.id) }}
            >
              <svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" /></svg>
            </button>
          </div>
        ))}
      </div>
    </>
  )
}

function RenameInput({ set, onDone }: { set: ProgressionSet; onDone: (name: string | null) => void }) {
  const [name, setName] = useState(set.name)
  return (
    <input
      autoFocus value={name} aria-label="진행 이름" maxLength={30}
      onChange={(e) => setName(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => onDone(name.trim() || null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onDone(name.trim() || null)
        if (e.key === 'Escape') onDone(null)
      }}
    />
  )
}

/** 자주 쓰이는 진행을 원하는 조로 담는다 */
function PresetRow() {
  const [presetId, setPresetId] = useState(PROGRESSION_PRESETS[0].id)
  const [key, setKey] = useState('C')
  const add = () => {
    const preset = PROGRESSION_PRESETS.find((p) => p.id === presetId)!
    useProgression.getState().add(transposeFromC(presetChords(preset), parsePitchName(key)!))
  }
  return (
    <div className="preset">
      <select className="select" aria-label="대표 코드 진행" value={presetId} onChange={(e) => setPresetId(e.target.value)}>
        {PROGRESSION_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.degrees})</option>)}
      </select>
      <select className="select" aria-label="조" value={key} onChange={(e) => setKey(e.target.value)}>
        {ROOTS.map((r) => <option key={pitchNameKey(r)} value={pitchNameKey(r)}>{formatPitchName(r)} 조</option>)}
      </select>
      <button className="btn sm" type="button" onClick={add}>담기</button>
    </div>
  )
}

/** 코드 이름을 적어 한 번에 담는 칸 */
function ChordEntry() {
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState<string[]>([])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = parseChordList(text)
    if (parsed.chords.length) useProgression.getState().add(parsed.chords)
    setInvalid(parsed.invalid)
    setText(parsed.invalid.join(' '))
  }
  return (
    <>
      <form className="entry" style={{ marginTop: 6 }} onSubmit={submit}>
        <input
          value={text} placeholder="C G Am F" aria-label="담을 코드" spellCheck={false} autoComplete="off"
          onChange={(e) => { setText(e.target.value); setInvalid([]) }}
        />
        <button className="btn" type="submit" disabled={!text.trim()}>담기</button>
      </form>
      <p className={`hint${invalid.length ? ' bad' : ''}`} role={invalid.length ? 'alert' : undefined}>
        {invalid.length ? `읽지 못한 코드: ${invalid.join(', ')}` : '여러 코드는 띄어 써서 한 번에 담을 수 있습니다.'}
      </p>
    </>
  )
}
