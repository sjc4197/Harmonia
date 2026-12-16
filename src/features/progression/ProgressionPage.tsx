import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Acc } from '../../components/Acc'
import { ChordFacts, ChordName, Lcd, NotesPanel } from '../../components/panels'
import { Stage } from '../../components/Stage'
import { Tray, stepTarget } from '../../components/Tray'
import { strum } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import { MAX_OCTAVE, MIN_OCTAVE, useLearn } from '../../store/learn'
import { useActiveSet, useProgression, type ProgressionItem, type ProgressionSet } from '../../store/progression'
import { chordName, fromChordData, parseChordList, voiceChord, type Chord } from '../../theory'
import { noteStrips, stageMarks } from '../chordView'

const play = (chord: Chord) =>
  strum(voiceChord(chord, { baseOctave: useLearn.getState().baseOctave }).map((n) => n.midi))

export default function ProgressionPage() {
  const set = useActiveSet()
  const index = useProgression((s) => s.index)
  const setIndex = useProgression((s) => s.setIndex)
  const baseOctave = useLearn((s) => s.baseOctave)
  const shiftOctave = useLearn((s) => s.shiftOctave)
  const { items } = set

  // 들어왔을 때 고른 코드가 없으면 첫 코드부터 보여 준다
  useEffect(() => {
    if (index < 0 && items.length) setIndex(0)
  }, [index, items.length, setIndex])

  const item = items[index] as ProgressionItem | undefined
  const chord = item ? fromChordData(item) : null
  const next = items.length > 1 && index >= 0 ? fromChordData(items[(index + 1) % items.length]) : null
  const voiced = useMemo(() => (chord ? voiceChord(chord, { baseOctave }) : []), [item, baseOctave]) // eslint-disable-line react-hooks/exhaustive-deps
  const animKey = `${item?.id ?? 'none'}|${baseOctave}`

  const goTo = (i: number, it: ProgressionItem) => { setIndex(i); play(fromChordData(it)!) }
  const step = (d: number) => { const t = stepTarget(d); if (t) goTo(t.index, t.item) }
  useShortcuts({ left: () => step(-1), right: () => step(1), space: () => chord && play(chord) })

  return (
    <>
      <main className="main">
        <section className="panel">
          <SetList activeId={set.id} />
          <ChordEntry />
        </section>

        <section className="panel">
          {chord ? (
            <Lcd aside={next && <div className="next-up">다음 코드<b><Acc text={chordName(next)} /></b></div>}>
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
            <button className="btn" type="button" disabled={!items.length} onClick={() => step(-1)}>이전 코드</button>
            <button className="btn" type="button" disabled={!items.length} onClick={() => step(1)}>다음 코드</button>
            <button className="btn go push" type="button" disabled={!chord} onClick={() => chord && play(chord)}>소리 듣기</button>
          </div>
        </section>

        <section className="panel">
          <h2>구성음</h2>
          {chord ? <NotesPanel strips={noteStrips(chord, voiced)} animKey={animKey} /> : <div className="empty">코드를 고르면 구성음이 여기에 나옵니다.</div>}
        </section>
      </main>

      <Tray onGo={goTo} editable />

      <Stage
        baseOctave={baseOctave} marks={stageMarks(voiced)} animKey={animKey}
        onOctave={(d) => { shiftOctave(d); if (chord) setTimeout(() => play(chord), 0) }}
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

/** 코드 이름을 적어 한 번에 담는 칸 */
function ChordEntry() {
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState<string[]>([])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = parseChordList(text)
    if (parsed.chords.length) {
      useProgression.getState().add(parsed.chords)
      play(parsed.chords[parsed.chords.length - 1])
    }
    setInvalid(parsed.invalid)
    setText(parsed.invalid.join(' '))
  }
  return (
    <>
      <form className="entry" onSubmit={submit}>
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
