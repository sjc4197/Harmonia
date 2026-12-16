import { Acc } from '../../components/Acc'
import type { Chord } from '../../theory'
import { chordName } from '../../theory'

interface Props {
  /** 다음에 찍을 칸 번호와 전체 칸 수 */
  next: number
  total: number
  /** 다음 칸의 코드 (이어 가기 칸이면 null) */
  chord: Chord | null | undefined
  onTap: () => void
  onUndo: () => void
  onStop: () => void
}

/** 타이밍 찍기: 노래를 들으며 코드가 바뀔 때마다 누른다 */
export function RecordPanel({ next, total, chord, onTap, onUndo, onStop }: Props) {
  const done = next >= total
  return (
    <div className="rec-panel">
      <h2><span className="rec-dot" />타이밍 찍는 중 <span className="side">{Math.min(next + 1, total)} / {total}</span></h2>
      <div className="rec-next">
        <span>{done ? '마지막 코드가 끝나는 때' : '다음 코드'}</span>
        <b>{done ? '끝' : chord ? <Acc text={chordName(chord)} /> : '이어 가기'}</b>
      </div>
      <button
        type="button" className="tap-btn"
        onPointerDown={(e) => { e.preventDefault(); onTap() }}
        onKeyDown={(e) => { if (e.key === 'Enter') onTap() }}
      >
        {done ? '노래 끝' : '여기서 바뀜'}<small>스페이스바</small>
      </button>
      <div className="edit-row">
        <button className="btn sm" type="button" disabled={next === 0} onClick={onUndo}>하나 취소 <small>⌫</small></button>
        <button className="btn sm" type="button" onClick={onStop}>그만 <small>Esc</small></button>
      </div>
      <p className="note-line">영상 화면을 누르면 키보드가 영상으로 넘어갑니다. 찍는 동안에는 영상 바깥을 눌러 주세요.</p>
    </div>
  )
}
