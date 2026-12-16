import { useEffect, useRef, type CSSProperties } from 'react'
import { Acc } from '../../components/Acc'
import { tokenize, type CellRef } from '../../song/cells'
import type { SongLine } from '../../song/model'
import { player } from '../../song/player'
import { locate, type Timeline } from '../../song/timeline'
import { chordName, parseChordSymbol, type Chord } from '../../theory'

export interface SheetSlot { chord: Chord | null; ref: CellRef; flat: number }
/** 악보의 한 칸: 마디 방식에서는 마디 하나, 직접 찍기에서는 코드 하나 */
export interface SheetCell { key: string; bar: number; slots: SheetSlot[] }
export interface SheetLineView { line: SongLine; index: number; cells: SheetCell[] }

/** 줄들을 악보 칸으로 나눈다. bar 는 시간 위의 마디 번호 (아직 시각이 없으면 -1) */
export function sheetView(lines: readonly SongLine[], timeline: Timeline, display: (c: Chord) => Chord): SheetLineView[] {
  const barOfCell = new Map(timeline.bars.map((b) => [b.cell, b.index]))
  let flat = 0
  let barCount = 0
  return lines.map((line, index) => {
    const cells: SheetCell[] = []
    tokenize(line.chords).forEach((tokens, bar) => {
      const slots = tokens.map((token, slot) => {
        const chord = parseChordSymbol(token)
        return { chord: chord ? display(chord) : null, ref: { line: index, bar, slot }, flat: flat + slot }
      })
      if (timeline.kind === 'bars') cells.push({ key: `b${barCount}`, bar: barCount++, slots })
      else slots.forEach((s) => cells.push({ key: `c${s.flat}`, bar: barOfCell.get(s.flat) ?? -1, slots: [s] }))
      flat += tokens.length
    })
    return { line, index, cells }
  }).filter((l) => l.cells.length)
}

interface Props {
  view: SheetLineView[]
  timeline: Timeline
  /** 한 번에 보이는 줄 수 (1~4) */
  rows: number
  /** 지금 마디 */
  bar: number
  onCell: (cell: SheetCell) => void
  /** 고치기: 코드 하나씩 고른다 */
  editing?: boolean
  selected?: number | null
  onSlot?: (slot: SheetSlot) => void
  /** 타이밍 찍기: 다음에 찍을 칸 */
  next?: number | null
}

/** 가사 악보. 줄마다 칸별 코드, 원어 가사, 한글 가사가 놓이고 지금 줄이 맨 위로 올라온다. */
export function Sheet({ view, timeline, rows, bar, onCell, editing, selected, onSlot, next }: Props) {
  const fills = useRef(new Map<number, HTMLElement>())

  const focusFlat = next ?? selected ?? null
  const focusLine = focusFlat !== null
    ? view.find((l) => l.cells.some((c) => c.slots.some((s) => s.flat === focusFlat)))?.index ?? -1
    : timeline.bars[bar]?.line ?? -1
  const currentLine = timeline.bars[bar]?.line ?? -1
  const at = Math.max(0, Math.min(view.findIndex((l) => l.index === focusLine), view.length - rows))

  // 지금 칸이 차오르는 모습은 매 프레임 직접 그린다
  useEffect(() => {
    let last: HTMLElement | undefined
    return player.onFrame((beat) => {
      const p = locate(timeline, beat)
      const el = p ? fills.current.get(p.bar) : undefined
      if (last && last !== el) last.style.width = '0'
      if (el && p) el.style.width = `${Math.max(0, Math.min(1, p.barProgress)) * 100}%`
      last = el
    })
  }, [timeline])

  const label = (s: SheetSlot, alone: boolean) => (s.chord ? <Acc text={chordName(s.chord)} /> : alone ? '%' : '')

  return (
    <div className={`sheet${editing ? ' editing' : ''}`} data-rows={rows} style={{ '--rows': rows, '--at': at } as CSSProperties}>
      <div className="sheet-list">
        {view.map(({ line, index, cells }) => (
          <div key={line.id} className={`ln${index === currentLine && next == null ? ' cur' : index < currentLine && next == null ? ' past' : ''}${index === focusLine && next != null ? ' cur' : ''}`}>
            <div className="bars">
              {cells.map((cell) => {
                const cls = [
                  'bar',
                  cell.bar < 0 ? 'untapped' : cell.bar < bar ? 'done' : cell.bar === bar ? 'now' : '',
                  next != null && cell.slots.some((s) => s.flat === next) ? 'next' : '',
                ].filter(Boolean).join(' ')
                const fill = <i className="fill" ref={(el) => { if (cell.bar < 0) return; if (el) fills.current.set(cell.bar, el); else fills.current.delete(cell.bar) }} />
                if (editing) {
                  return (
                    <div key={cell.key} className={cls} data-slots={Math.min(cell.slots.length, 4)}>
                      {cell.slots.map((s) => (
                        <button
                          key={s.flat} type="button" className={`slot${s.chord ? '' : ' rest'}${s.flat === selected ? ' sel' : ''}`}
                          aria-label={`${index + 1}째 줄 ${s.chord ? chordName(s.chord) : '이어 가기'} 고치기`} aria-pressed={s.flat === selected}
                          onClick={() => onSlot?.(s)}
                        >{label(s, true)}</button>
                      ))}
                      {fill}
                    </div>
                  )
                }
                return (
                  <button
                    key={cell.key} type="button" className={cls} data-slots={Math.min(cell.slots.length, 4)}
                    aria-label={cell.bar >= 0 ? `${cell.bar + 1}번째 ${timeline.kind === 'bars' ? '마디' : '칸'}로 이동` : '아직 시각이 없는 칸'}
                    onClick={() => onCell(cell)}
                  >
                    {cell.slots.map((s) => <span key={s.flat} className={`slot${s.chord ? '' : ' rest'}`}>{label(s, cell.slots.length === 1)}</span>)}
                    {fill}
                  </button>
                )
              })}
            </div>
            {line.text && <p className="ly ja">{line.text}</p>}
            {line.textKo && <p className="ko">{line.textKo}</p>}
          </div>
        ))}
      </div>
    </div>
  )
}
