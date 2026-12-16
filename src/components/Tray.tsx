import { Reorder } from 'motion/react'
import { useRef } from 'react'
import { useActiveSet, useProgression, type ProgressionItem } from '../store/progression'
import { chordName, fromChordData } from '../theory'
import { Acc } from './Acc'

interface Props {
  /** 코드를 골랐을 때 (칩을 누르거나 이전·다음) */
  onGo: (index: number, item: ProgressionItem) => void
  /** 순서 바꾸기·빼기 허용 */
  editable?: boolean
}

const label = (item: ProgressionItem) => chordName(fromChordData(item)!)

/** 담아 둔 코드들이 차례로 놓이는 줄 */
export function Tray({ onGo, editable }: Props) {
  const set = useActiveSet()
  const index = useProgression((s) => s.index)
  const reorder = useProgression((s) => s.reorder)
  const removeItem = useProgression((s) => s.removeItem)
  const dragging = useRef(false)
  const { items } = set
  const step = (d: number) => {
    if (!items.length) return
    const next = index < 0 ? (d > 0 ? 0 : items.length - 1) : (index + d + items.length) % items.length
    onGo(next, items[next])
  }

  return (
    <section className="tray" aria-label="코드 진행">
      <h2>{set.name}</h2>
      {items.length === 0 ? (
        <span className="tray-empty">아직 담은 코드가 없습니다.</span>
      ) : editable ? (
        <Reorder.Group as="ul" axis="x" className="chips" values={items} onReorder={reorder}>
          {items.map((item, i) => (
            <Reorder.Item
              key={item.id} value={item} as="li" className="chip" aria-current={i === index}
              onDragStart={() => { dragging.current = true }}
              onDragEnd={() => { setTimeout(() => { dragging.current = false }, 0) }}
              onClick={() => { if (!dragging.current) onGo(i, item) }}
              whileDrag={{ scale: 1.08, zIndex: 5 }}
            >
              <span className="chip-n">{i + 1}</span>
              <Acc text={label(item)} />
              <button
                type="button" className="del" aria-label={`${label(item)} 빼기`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); removeItem(item.id) }}
              >×</button>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      ) : (
        <ul className="chips">
          {items.map((item, i) => (
            <li key={item.id}>
              <button type="button" className="chip" aria-current={i === index} onClick={() => onGo(i, item)}>
                <span className="chip-n">{i + 1}</span>
                <Acc text={label(item)} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button className="btn sm" type="button" disabled={!items.length} onClick={() => step(-1)}>이전</button>
      <span className="cnt">{index < 0 ? '–' : index + 1} / {items.length}</span>
      <button className="btn sm" type="button" disabled={!items.length} onClick={() => step(1)}>다음</button>
    </section>
  )
}

/** 이전·다음 단축키용: 지금 진행에서 d 만큼 옮긴 자리 */
export function stepTarget(d: number): { index: number; item: ProgressionItem } | null {
  const s = useProgression.getState()
  const items = (s.sets.find((x) => x.id === s.activeId) ?? s.sets[0]).items
  if (!items.length) return null
  const index = s.index < 0 ? (d > 0 ? 0 : items.length - 1) : (s.index + d + items.length) % items.length
  return { index, item: items[index] }
}
