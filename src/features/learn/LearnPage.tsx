import { useMemo } from 'react'
import { ChordFacts, ChordName, Lcd, NotesPanel, RootPad, Spectrum, TypeGrid } from '../../components/panels'
import { Stage } from '../../components/Stage'
import { Tray, stepTarget } from '../../components/Tray'
import { strum } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import { MAX_OCTAVE, MIN_OCTAVE, currentChord, useLearn } from '../../store/learn'
import { useProgression, type ProgressionItem } from '../../store/progression'
import { chordName, fromChordData, inversionCount, voiceChord, type ChordTypeId } from '../../theory'
import { noteStrips, stageMarks } from '../chordView'

const INVERSIONS = ['기본 자리', '1전위', '2전위', '3전위']

/** 지금 상태의 코드를 재생한다 (상태를 바꾼 직후에 부른다) */
function playCurrent() {
  const { chord, inversion, baseOctave } = useLearn.getState()
  strum(voiceChord(currentChord(chord), { inversion, baseOctave }).map((n) => n.midi))
}

export default function LearnPage() {
  const learn = useLearn()
  const chord = currentChord(learn.chord)
  const { inversion, baseOctave } = learn
  const voiced = useMemo(() => voiceChord(chord, { inversion, baseOctave }), [learn.chord, inversion, baseOctave]) // eslint-disable-line react-hooks/exhaustive-deps
  const animKey = `${chordName(chord)}|${inversion}|${baseOctave}`

  const leaveTray = () => useProgression.getState().setIndex(-1)
  const pickRoot = (root: string) => { learn.setRoot(root); leaveTray(); playCurrent() }
  const pickType = (type: ChordTypeId) => { learn.setType(type); leaveTray(); playCurrent() }
  const pickInversion = (n: number) => { learn.setInversion(n); playCurrent() }
  const shiftOctave = (d: number) => { learn.shiftOctave(d); playCurrent() }
  const goTray = (index: number, item: ProgressionItem) => {
    learn.setChord(fromChordData(item)!)
    useProgression.getState().setIndex(index)
    playCurrent()
  }
  const step = (d: number) => { const t = stepTarget(d); if (t) goTray(t.index, t.item) }

  useShortcuts({ left: () => step(-1), right: () => step(1), space: playCurrent })

  return (
    <>
      <main className="main">
        <section className="panel">
          <h2>루트</h2>
          <RootPad value={learn.chord.root} onPick={pickRoot} />
          <h2>코드 유형</h2>
          <TypeGrid selected={[learn.chord.type]} onPick={pickType} />
        </section>

        <section className="panel">
          <Lcd aside={<Spectrum />}>
            <ChordName chord={chord} />
            <ChordFacts chord={chord} />
          </Lcd>
          <div className="ctl">
            <div className="seg" role="group" aria-label="전위">
              {INVERSIONS.slice(0, inversionCount(chord) + 1).map((name, i) => (
                <button key={name} type="button" aria-pressed={i === inversion} onClick={() => pickInversion(i)}>{name}</button>
              ))}
            </div>
            <button className="btn" type="button" onClick={() => useProgression.getState().add([chord])}>코드 진행에 담기</button>
            <button className="btn go push" type="button" onClick={playCurrent}>소리 듣기</button>
          </div>
        </section>

        <section className="panel">
          <h2>구성음</h2>
          <NotesPanel strips={noteStrips(chord, voiced)} animKey={animKey} />
        </section>
      </main>

      <Tray onGo={goTray} />

      <Stage
        baseOctave={baseOctave} marks={stageMarks(voiced)} animKey={animKey}
        onOctave={shiftOctave} canShift={[baseOctave > MIN_OCTAVE, baseOctave < MAX_OCTAVE]}
      />
    </>
  )
}
