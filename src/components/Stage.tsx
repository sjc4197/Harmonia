import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { noteOn, onNote } from '../input/noteBus'
import { restartClass } from '../lib/useRestartClass'
import { useSettings } from '../store/settings'
import { isBlackKey, letterSolfege, midiOctave, whiteKeyLetter } from '../theory'
import { Acc } from './Acc'

export interface StageMark {
  midi: number
  en: string
  ko: string
  kind: 'tone' | 'root' | 'bass'
  /** 낮은 음부터 0, 1, 2 … (빛기둥이 차례로 솟는 순서) */
  order: number
}

interface Props {
  /** 건반이 시작하는 옥타브. 세 옥타브를 보여 준다. */
  baseOctave: number
  marks: StageMark[]
  /** 이 값이 바뀌면 빛기둥이 처음부터 다시 솟는다 */
  animKey: string
  onPress?: (midi: number) => void
  onOctave?: (delta: number) => void
  canShift?: [down: boolean, up: boolean]
  /** 틀린 건반을 잠깐 붉게 (연습용). n 이 바뀔 때마다 다시 깜빡인다. */
  miss?: { midi: number; n: number } | null
  /** 건반마다 덧붙일 클래스와 이름 (즉흥연주의 역할 색). 없으면 지금과 같다 */
  keyInfo?: ReadonlyMap<number, { cls: string; en?: string; ko?: string }>
  /** 무대 위에 겹쳐 놓을 것 (범례 등) */
  overlay?: ReactNode
}

const OCTAVES = 3
const WHITES = OCTAVES * 7

interface KeyInfo { midi: number; black: boolean; i: number; left: number; width: number }

function layout(low: number): KeyInfo[] {
  const keys: KeyInfo[] = []
  let w = 0
  for (let midi = low; midi < low + OCTAVES * 12; midi++) {
    const black = isBlackKey(midi)
    keys.push(black
      ? { midi, black, i: w - 1, left: ((w - 0.29) / WHITES) * 100, width: (0.58 / WHITES) * 100 }
      : { midi, black, i: w, left: (w / WHITES) * 100, width: 100 / WHITES })
    if (!black) w++
  }
  return keys
}

/** 무대 위의 3D 건반. 표시된 음의 건반이 빛나고 그 끝에서 빛기둥이 솟는다. */
export function Stage({ baseOctave, marks, animKey, onPress, onOctave, canShift, miss, keyInfo, overlay }: Props) {
  const low = 12 * (baseOctave + 1)
  const keys = useMemo(() => layout(low), [low])
  const keyLabels = useSettings((s) => s.keyLabels)
  const keyEls = useRef(new Map<number, HTMLButtonElement>())
  const beamEls = useRef(new Map<number, HTMLDivElement>())
  const byMidi = useMemo(() => new Map(marks.map((m) => [m.midi, m])), [marks])

  // 화면에서 눌렸든 앱이 재생했든 건반이 내려가고 빛기둥이 번쩍인다
  useEffect(() => onNote(({ midi }) => {
    const key = keyEls.current.get(midi)
    if (key) {
      key.classList.add('down')
      setTimeout(() => key.classList.remove('down'), 240)
    }
    restartClass(beamEls.current.get(midi), 'hit')
  }), [])

  useEffect(() => {
    if (miss) restartClass(keyEls.current.get(miss.midi), 'miss')
  }, [miss])

  return (
    <div className="stage">
      {overlay}
      {onOctave && (
        <div className="octave">
          <button type="button" aria-label="한 옥타브 아래로" disabled={!canShift?.[0]} onClick={() => onOctave(-1)}>
            <svg viewBox="0 0 12 12"><path d="M8 2 4 6l4 4" /></svg>
          </button>
          <b>C{baseOctave} – B{baseOctave + OCTAVES - 1}</b>
          <button type="button" aria-label="한 옥타브 위로" disabled={!canShift?.[1]} onClick={() => onOctave(1)}>
            <svg viewBox="0 0 12 12"><path d="m4 2 4 4-4 4" /></svg>
          </button>
          옥타브
        </div>
      )}
      <div className="rig">
        <div className="beams" aria-hidden="true" style={{ '--span': Math.max(1, marks.length - 1) } as CSSProperties}>
          {marks.map((m) => {
            const k = keys.find((x) => x.midi === m.midi)
            if (!k) return null
            return (
              <div
                key={`${animKey}:${m.midi}`} className={`beam ${m.kind}`}
                ref={(el) => { if (el) beamEls.current.set(m.midi, el); else beamEls.current.delete(m.midi) }}
                style={{ left: `${k.left}%`, width: `${k.width}%`, '--n': m.order } as CSSProperties}
              >
                <div className="ray" />
                <div className="tag"><b><Acc text={m.en} /></b><i><Acc text={m.ko} /></i></div>
              </div>
            )
          })}
        </div>
        <div className="piano" style={{ '--whites': WHITES } as CSSProperties}>
          {keys.map((k) => {
            const mark = byMidi.get(k.midi)
            const letter = whiteKeyLetter(k.midi)
            const info = keyInfo?.get(k.midi)
            const en = mark ? mark.en : info?.en ?? (keyLabels && letter ? letter + (letter === 'C' ? midiOctave(k.midi) : '') : '')
            const ko = mark ? mark.ko : info?.ko ?? (keyLabels && letter ? letterSolfege(letter) : '')
            return (
              <button
                key={k.midi} type="button" tabIndex={-1} data-midi={k.midi}
                className={`key ${k.black ? 'black' : 'white'}${info ? ` ${info.cls}` : ''}${mark ? ` on ${mark.kind}` : ''}`}
                style={{ '--i': k.i } as CSSProperties}
                aria-label={mark ? `${mark.en} ${mark.ko}` : en || undefined}
                ref={(el) => { if (el) keyEls.current.set(k.midi, el); else keyEls.current.delete(k.midi) }}
                onPointerDown={(e) => { e.preventDefault(); noteOn(k.midi, 'pointer'); onPress?.(k.midi) }}
              >
                <span className="key-lbl"><b><Acc text={en} /></b><i className="not-italic"><Acc text={ko} /></i></span>
              </button>
            )
          })}
        </div>
        <div className="floor" aria-hidden="true" />
      </div>
    </div>
  )
}
