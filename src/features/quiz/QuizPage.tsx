import { useMemo, useState, type CSSProperties } from 'react'
import { ChordFacts, ChordName, Lcd, NotesPanel, TypeGrid } from '../../components/panels'
import { Stage, type StageMark } from '../../components/Stage'
import { strum } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import { useQuiz } from '../../store/quiz'
import { chordName, chordTones, formatPitchName, fromChordData, pitchClass, solfege, voiceChord } from '../../theory'
import type { Strip } from '../chordView'

const BASE_OCTAVE = 3

export default function QuizPage() {
  const quiz = useQuiz()
  const [miss, setMiss] = useState<{ midi: number; n: number } | null>(null)
  const chord = fromChordData(quiz.question)!
  const tones = useMemo(() => chordTones(chord), [quiz.question]) // eslint-disable-line react-hooks/exhaustive-deps
  const clean = quiz.done && !quiz.revealed && quiz.mistakes === 0
  const animKey = `${quiz.solved}|${chordName(chord)}|${quiz.revealed}`

  // 찾은 음은 누른 건반에, 정답 보기를 누르면 전체를 기본 자리에 보여 준다
  const marks: StageMark[] = useMemo(() => {
    if (quiz.revealed) {
      return voiceChord(chord, { baseOctave: BASE_OCTAVE }).map((n, order) => ({
        midi: n.midi, en: formatPitchName(n.name), ko: solfege(n.name), kind: n.isRoot ? 'root' : 'tone', order,
      }))
    }
    return tones
      .filter((t) => pitchClass(t.name) in quiz.found)
      .map((t) => ({
        midi: quiz.found[pitchClass(t.name)], en: formatPitchName(t.name), ko: solfege(t.name),
        kind: t.index === 0 ? 'root' as const : 'tone' as const, order: 0,
      }))
      .sort((a, b) => a.midi - b.midi)
      .map((m, order) => ({ ...m, order }))
  }, [quiz.found, quiz.revealed, tones]) // eslint-disable-line react-hooks/exhaustive-deps

  const strips: Strip[] = tones.map((t) => {
    const pc = pitchClass(t.name)
    const shown = quiz.revealed || pc in quiz.found
    return {
      key: `t${t.index}`, deg: t.interval.label, en: formatPitchName(t.name), ko: solfege(t.name), iv: t.interval.ko,
      kind: t.index === 0 ? 'root' : 'tone', hidden: !shown,
      midi: marks.find((m) => ((m.midi % 12) + 12) % 12 === pc)?.midi,
    }
  })

  const onPress = (midi: number) => {
    const result = quiz.press(midi)
    if (result === 'miss') setMiss((m) => ({ midi, n: (m?.n ?? 0) + 1 }))
    else if (result === 'hit' && useQuiz.getState().done) {
      // 다 찾았으면 코드 전체를 한 번 울린다
      const all = Object.values(useQuiz.getState().found)
      setTimeout(() => strum(all), 260)
    }
  }
  const reveal = () => {
    quiz.reveal()
    strum(voiceChord(chord, { baseOctave: BASE_OCTAVE }).map((n) => n.midi))
  }
  useShortcuts({ enter: () => quiz.done && quiz.next(), space: () => quiz.done && quiz.next() })

  const left = tones.length - Object.keys(quiz.found).length
  const verdict = !quiz.done
    ? quiz.mistakes > 0
      ? { cls: 'no', text: `구성음이 아닌 건반입니다. 남은 음 ${left}개` }
      : { cls: '', text: `구성음 ${tones.length}개를 건반에서 모두 누르세요. 남은 음 ${left}개` }
    : clean
      ? { cls: 'ok', text: '정답입니다' }
      : quiz.revealed
        ? { cls: 'no', text: '정답을 확인했습니다' }
        : { cls: 'no', text: `다 찾았습니다. 틀린 건반 ${quiz.mistakes}번` }

  return (
    <>
      <main className="main">
        <section className="panel">
          <h2>출제할 코드 유형 <span className="side">{quiz.types.length}개 선택</span></h2>
          <TypeGrid selected={quiz.types} onPick={quiz.toggleType} />
        </section>

        <section className="panel">
          <Lcd key={miss?.n ?? 0} className={miss && !quiz.done ? 'wrong' : ''} aside={clean ? <Burst key={quiz.solved} /> : undefined}>
            <ChordName chord={chord} />
            <ChordFacts chord={chord} showFormula={quiz.done} />
            <div className={`verdict lcd-row ${verdict.cls}`} role="status">{verdict.text}</div>
          </Lcd>
          <div className="ctl">
            <button className="btn" type="button" disabled={quiz.done} onClick={reveal}>정답 보기</button>
            <button className={`btn push${quiz.done ? ' go' : ''}`} type="button" onClick={quiz.next}>
              {quiz.done ? '다음 문제' : '건너뛰기'}
            </button>
          </div>
        </section>

        <section className="panel">
          <h2>구성음</h2>
          <NotesPanel strips={strips} animKey={`${quiz.solved}|${chordName(chord)}`} />
        </section>
      </main>

      <section className="tray" aria-label="연습 진행 상황">
        <div className="stat"><b>{quiz.solved}</b>푼 문제</div>
        <div className="stat"><b>{quiz.correct}</b>정답</div>
        <div className={`stat${quiz.streak >= 3 ? ' hot' : ''}`}><b>{quiz.streak}</b>연속 정답</div>
        <div className="stat"><b>{quiz.best}</b>최고 연속</div>
        <div className="dots" aria-hidden="true">
          {quiz.history.map((ok, i) => <i key={i} className={ok ? '' : 'miss'} />)}
        </div>
      </section>

      <Stage baseOctave={BASE_OCTAVE} marks={marks} animKey={animKey} onPress={onPress} miss={miss} />
    </>
  )
}

/** 정답일 때 디스플레이에서 터지는 불빛 */
function Burst() {
  const bits = useMemo(
    () => Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2, r = 120 + Math.random() * 160
      return { '--bx': `${Math.cos(a) * r}px`, '--by': `${Math.sin(a) * r}px` } as CSSProperties
    }),
    [],
  )
  return <div className="burst" aria-hidden="true">{bits.map((style, i) => <i key={i} style={style} />)}</div>
}
