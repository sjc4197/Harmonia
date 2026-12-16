import type { ReactNode } from 'react'
import { player } from '../../song/player'
import { MAX_BPM, MAX_TRANSPOSE, MIN_BPM } from '../../song/model'
import { PATTERNS, type PatternId } from '../../song/patterns'
import { useSongs } from '../../store/songs'
import type { PlayPosition } from './usePosition'

interface Props {
  pos: PlayPosition
  totalBars: number
  beatsPerBar: number
  /** 직접 찍기 방식이면 박·메트로놈·반주 패턴이 없다 */
  kind?: 'bars' | 'taps'
  /** 재생 버튼 옆에 둘 버튼들 */
  actions?: ReactNode
  /** 키 올리기·내리기 (없으면 그 조절은 숨긴다) */
  transpose?: number
  onTranspose?: (n: number) => void
  /** 줄 수 선택을 보일지 (가사 악보가 있는 화면에서만) */
  showRows?: boolean
  /** 빠르기 조절 (코드 진행 화면에서만. 곡은 곡 편집에서 정한다) */
  bpm?: number
  onBpm?: (bpm: number) => void
  /** 재생을 막는다 (타이밍을 찍는 동안) */
  locked?: boolean
  /** 반복 재생 선택 (즉흥연주) */
  loop?: { value: string; options: readonly { id: string; label: string }[]; onChange: (id: string) => void }
}

/** 재생, 위치, 메트로놈·반주·보이싱 설정이 모인 줄 */
export function Transport({ pos, totalBars, beatsPerBar, kind = 'bars', actions, transpose, onTranspose, showRows, bpm, onBpm, locked, loop }: Props) {
  const options = useSongs((s) => s.options)
  const setOption = useSongs((s) => s.setOption)
  const empty = totalBars === 0
  const bars = kind === 'bars'
  return (
    <section className="transport" aria-label="재생">
      {!locked && (
        <>
          <button className="btn go playbtn" type="button" disabled={empty} onClick={() => player.toggle()}>
            {pos.playing ? '일시정지' : '재생'}
          </button>
          <button className="btn" type="button" disabled={empty} onClick={() => player.seek(0)}>처음으로</button>
        </>
      )}
      {actions}
      <span className="sep" />
      <span className="pos">{bars ? '마디' : '칸'} <b>{empty ? '–' : pos.bar + 1}</b> / {totalBars}</span>
      {bars && (
        <span className="beatdots" aria-hidden="true">
          {Array.from({ length: beatsPerBar }, (_, i) => <i key={i} className={pos.playing && i === pos.beatInBar ? 'on' : ''} />)}
        </span>
      )}
      {onBpm && bpm !== undefined && (
        <span className="field">
          빠르기
          <span className="stepper">
            <button type="button" aria-label="느리게" disabled={bpm <= MIN_BPM} onClick={() => onBpm(Math.max(MIN_BPM, bpm - 5))}>−</button>
            <b style={{ minWidth: 38 }}>{bpm}</b>
            <button type="button" aria-label="빠르게" disabled={bpm >= MAX_BPM} onClick={() => onBpm(Math.min(MAX_BPM, bpm + 5))}>+</button>
          </span>
        </span>
      )}
      {loop && (
        <label className="field">
          반복
          <select className="select" value={loop.value} onChange={(e) => loop.onChange(e.target.value)}>
            {loop.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
      )}
      <span className="sep" />
      {bars && <button className="tog" type="button" aria-pressed={options.metronome} onClick={() => setOption('metronome', !options.metronome)}>메트로놈</button>}
      <button className="tog" type="button" aria-pressed={options.sound} onClick={() => setOption('sound', !options.sound)}>코드 소리</button>
      {bars && (
        <label className="field">
          반주
          <select className="select" value={options.pattern} onChange={(e) => setOption('pattern', e.target.value as PatternId)}>
            {PATTERNS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <span className="sep" />
      <button className="tog" type="button" aria-pressed={options.leftHand} onClick={() => setOption('leftHand', !options.leftHand)}>왼손 근음</button>
      <button className="tog" type="button" aria-pressed={options.smooth} onClick={() => setOption('smooth', !options.smooth)}>가까운 자리로</button>
      {onTranspose && (
        <span className="field">
          키
          <span className="stepper">
            <button type="button" aria-label="키 내리기" disabled={(transpose ?? 0) <= -MAX_TRANSPOSE} onClick={() => onTranspose((transpose ?? 0) - 1)}>−</button>
            <b className={transpose ? 'moved' : ''}>{transpose ? (transpose > 0 ? `+${transpose}` : transpose) : '0'}</b>
            <button type="button" aria-label="키 올리기" disabled={(transpose ?? 0) >= MAX_TRANSPOSE} onClick={() => onTranspose((transpose ?? 0) + 1)}>+</button>
          </span>
        </span>
      )}
      {showRows && (
        <span className="field">
          줄 수
          <span className="seg" role="group" aria-label="한 번에 보이는 줄 수">
            {[1, 2, 3, 4].map((n) => (
              <button key={n} type="button" aria-pressed={options.rows === n} onClick={() => setOption('rows', n)}>{n}</button>
            ))}
          </span>
        </span>
      )}
    </section>
  )
}
