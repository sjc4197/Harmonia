import { useEffect, useRef, type CSSProperties } from 'react'
import { Acc } from '../../components/Acc'
import { ChordName } from '../../components/panels'
import { onNote } from '../../input/noteBus'
import { restartClass } from '../../lib/useRestartClass'
import { chordType, type Chord, type SequenceVoicing } from '../../theory'
import { formula, noteStrips, type Strip } from '../chordView'

const INVERSIONS = ['기본 자리', '1전위', '2전위', '3전위', '4전위']

interface Props {
  chords: Chord[]
  voicings: SequenceVoicing[]
  index: number
  /** 왼손 음 칩의 이름 */
  leftHand: boolean
  /** 가까운 자리로 이을 때 몇 전위인지 보여 준다 */
  smooth: boolean
}

type Kind = 'now' | 'next' | 'later'

/** 코드 진행 화면 가운데: 지금 → 다음 → 다다음 코드와 그 구성음 */
export function NowNext({ chords, voicings, index, leftHand, smooth }: Props) {
  const n = chords.length
  const at = (d: number) => (index + d) % n
  const cols: { kind: Kind; i: number }[] = [{ kind: 'now', i: index }]
  if (n > 1) cols.push({ kind: 'next', i: at(1) })
  if (n > 2) cols.push({ kind: 'later', i: at(2) })

  return (
    <div className={`nn cols-${cols.length}`}>
      {cols.map((c, k) => (
        <Column
          key={c.kind} kind={c.kind} chord={chords[c.i]} voicing={voicings[c.i]} leftHand={leftHand} smooth={smooth}
          wrapped={c.kind !== 'now' && c.i <= index} arrow={k > 0}
        />
      ))}
    </div>
  )
}

const TAG: Record<Kind, string> = { now: '지금', next: '다음', later: '다다음' }

function Column({ kind, chord, voicing, leftHand, smooth, wrapped, arrow }: {
  kind: Kind; chord: Chord; voicing: SequenceVoicing | undefined; leftHand: boolean; smooth: boolean; wrapped: boolean; arrow: boolean
}) {
  const strips = voicing ? noteStrips(chord, voicing.notes, leftHand && !chord.bass ? '왼손' : '베이스') : []
  const els = useRef(new Map<number, HTMLElement>())
  // 지금 코드의 건반이 울리면 그 음 칩이 번쩍인다
  useEffect(() => (kind === 'now' ? onNote(({ midi }) => restartClass(els.current.get(midi), 'hit')) : undefined), [kind])
  const parts = formula(chord)
  return (
    <>
      {arrow && <div className="nn-arrow" aria-hidden="true">→</div>}
      <div className={`nn-col ${kind}`}>
        <div className="nn-title">
          <ChordName chord={chord} />
          <div className="nn-meta">
            <span className={`nn-tag ${kind}`}>{TAG[kind]}{wrapped && ' · 처음으로'}</span>
            <span className="nn-type">{chordType(chord.type).ko}</span>
            {smooth && kind !== 'later' && voicing && voicing.inversion > 0 && <span className="nn-inv">{INVERSIONS[voicing.inversion]}</span>}
          </div>
        </div>
        <div className="nn-notes">
          {strips.map((s: Strip, i) => (
            <span
              key={`${chord.root.letter}${chord.type}:${s.key}`} className={`nn-note ${s.kind}`} style={{ '--i': i } as CSSProperties}
              ref={(el) => { if (s.midi === undefined) return; if (el) els.current.set(s.midi, el); else els.current.delete(s.midi) }}
            >
              <b><Acc text={s.en} /></b>
              <i><Acc text={s.ko} /></i>
              {kind !== 'later' && <small>{s.kind === 'bass' ? s.iv : <Acc text={s.deg} />}</small>}
            </span>
          ))}
        </div>
        {kind === 'now' && (
          <div className={`fx-row${parts.length > 4 ? ' tight' : ''}`}>
            {parts.map((p, i) => (
              <span key={i} className="contents">
                {p.gap && <span className="fx-gap">{p.gap}</span>}
                <span className="fx"><Acc text={p.label} /></span>
              </span>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
