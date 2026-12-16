import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { describe, formula, type Strip } from '../features/chordView'
import { onChord, onNote } from '../input/noteBus'
import { restartClass } from '../lib/useRestartClass'
import {
  CHORD_TYPES, LETTERS, ROOTS, chordName, chordType, formatPitchName, pitchNameKey, type Chord, type ChordTypeId,
} from '../theory'
import { Acc } from './Acc'

/* ---------- 루트: 건반과 같은 자리에 놓인 키패드 ---------- */

const ALT_COLUMN: Record<string, number> = { 'C#': 2, Db: 3, 'D#': 4, Eb: 5, 'F#': 8, Gb: 9, 'G#': 10, Ab: 11, 'A#': 12, Bb: 13 }

export function RootPad({ value, onPick }: { value: string; onPick: (root: string) => void }) {
  return (
    <div className="rootpad">
      {ROOTS.map((root) => {
        const key = pitchNameKey(root)
        const nat = root.acc === 0
        return (
          <button
            key={key} type="button" className={`root-btn ${nat ? 'nat' : 'alt'}`} aria-pressed={key === value}
            style={{ gridColumn: nat ? `${LETTERS.indexOf(root.letter) * 2 + 1} / span 2` : ALT_COLUMN[key] }}
            onClick={() => onPick(key)}
          >
            <Acc text={formatPitchName(root)} />
          </button>
        )
      })}
    </div>
  )
}

/* ---------- 코드 유형 ---------- */

export function TypeGrid({ selected, onPick }: { selected: readonly ChordTypeId[]; onPick: (type: ChordTypeId) => void }) {
  return (
    <div className="types">
      {CHORD_TYPES.map((t) => (
        <button key={t.id} type="button" className="type-btn" aria-pressed={selected.includes(t.id)} onClick={() => onPick(t.id)}>
          <span className="t-sym"><Acc text={t.label} /></span>
          <span className="t-ko">{t.ko}</span>
        </button>
      ))}
    </div>
  )
}

/* ---------- 디스플레이 ---------- */

/** 코드 이름. 코드가 바뀌면 글자가 다시 켜진다. */
export function ChordName({ chord, small }: { chord: Chord; small?: boolean }) {
  const symbol = chordType(chord.type).symbol
  return (
    <div className={`lcd-name${small ? ' small' : ''}`} key={chordName(chord)} aria-label={chordName(chord)}>
      <span>{chord.root.letter}</span>
      {chord.root.acc !== 0 && <span className="nm-a acc">{chord.root.acc > 0 ? '♯' : '♭'}</span>}
      {symbol && <span className="nm-s"><Acc text={symbol} /></span>}
      {chord.bass && <span className="nm-b">/<Acc text={formatPitchName(chord.bass)} /></span>}
    </div>
  )
}

/** 유형 이름, 음정 구성, 설명 */
export function ChordFacts({ chord, showFormula = true }: { chord: Chord; showFormula?: boolean }) {
  const { ko, desc } = describe(chord)
  return (
    <>
      <div className="lcd-row"><span className="lcd-tn">{ko}</span></div>
      {showFormula && (
        <div className="fx-row">
          {formula(chord).map((p, i) => (
            <span key={i} className="contents">
              {p.gap && <span className="fx-gap">{p.gap}</span>}
              <span className="fx"><Acc text={p.label} /></span>
            </span>
          ))}
          {chord.bass && <span className="fx bass">베이스 <Acc text={formatPitchName(chord.bass)} /></span>}
        </div>
      )}
      {showFormula && <div className="lcd-desc">{desc}</div>}
    </>
  )
}

/** 코드가 울릴 때 튀어 오르는 막대들 */
export function Spectrum() {
  const ref = useRef<HTMLDivElement>(null)
  const bars = useMemo(
    () => Array.from({ length: 22 }, () => ({ '--d': `${(Math.random() * 180) | 0}ms`, '--hh': `${(25 + Math.random() * 75) | 0}%` }) as CSSProperties),
    [],
  )
  useEffect(() => onChord(() => restartClass(ref.current, 'playing')), [])
  return <div className="spectrum" ref={ref} aria-hidden="true">{bars.map((style, i) => <i key={i} style={style} />)}</div>
}

export function Lcd({ children, aside, className = '' }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={`lcd ${className}`}>
      <div className="min-w-0">{children}</div>
      {aside}
    </div>
  )
}

/* ---------- 구성음 채널 ---------- */

export function NotesPanel({ strips, animKey }: { strips: Strip[]; animKey: string }) {
  const els = useRef(new Map<number, HTMLDivElement>())
  useEffect(() => onNote(({ midi }) => restartClass(els.current.get(midi), 'hit')), [])
  return (
    <div className="notes">
      {strips.map((s, i) => (
        <div
          key={`${animKey}:${s.key}`} className={`note ${s.kind}${s.hidden ? ' hidden-tone' : ''}`}
          style={{ '--n': i } as CSSProperties}
          ref={(el) => {
            if (s.midi === undefined) return
            if (el) els.current.set(s.midi, el); else els.current.delete(s.midi)
          }}
        >
          <span className="note-deg">{s.hidden ? '' : <Acc text={s.deg} />}</span>
          <span className="note-en">{s.hidden ? '?' : <Acc text={s.en} />}</span>
          <span className="note-ko">{s.hidden ? '?' : <Acc text={s.ko} />}</span>
          <span className="note-iv">{s.hidden ? '' : s.iv}</span>
        </div>
      ))}
    </div>
  )
}
