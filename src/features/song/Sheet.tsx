import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { Acc } from '../../components/Acc'
import { player } from '../../song/player'
import type { SongLine } from '../../song/model'
import type { Timeline } from '../../song/timeline'
import { chordName } from '../../theory'

interface Props {
  lines: SongLine[]
  timeline: Timeline
  /** 한 번에 보이는 줄 수 (1~4) */
  rows: number
  bar: number
  onSeek: (bar: number) => void
}

/** 가사 악보. 줄마다 마디별 코드, 원어 가사, 한글 가사가 놓이고 지금 줄이 맨 위로 올라온다. */
export function Sheet({ lines, timeline, rows, bar, onSeek }: Props) {
  const fills = useRef(new Map<number, HTMLElement>())
  // 코드가 적힌 줄만 흐른다
  const shown = useMemo(
    () => lines.map((line, index) => ({ line, index, bars: timeline.bars.filter((b) => b.line === index) })).filter((x) => x.bars.length),
    [lines, timeline],
  )
  const currentLine = timeline.bars[bar]?.line ?? -1
  // 지금 줄을 맨 위에 두되, 곡 끝에서는 마지막 줄들이 화면을 채우도록 더 올리지 않는다
  const at = Math.max(0, Math.min(shown.findIndex((x) => x.index === currentLine), shown.length - rows))

  // 지금 마디가 차오르는 모습은 매 프레임 직접 그린다
  useEffect(() => {
    let last: HTMLElement | undefined
    return player.onFrame((beat) => {
      const index = Math.floor(Math.max(0, beat) / timeline.beatsPerBar)
      const el = fills.current.get(index)
      if (last && last !== el) last.style.width = '0'
      if (el) el.style.width = `${Math.max(0, Math.min(1, beat / timeline.beatsPerBar - index)) * 100}%`
      last = el
    })
  }, [timeline])

  return (
    <div className="sheet" data-rows={rows} style={{ '--rows': rows, '--at': at } as CSSProperties}>
      <div className="sheet-list">
        {shown.map(({ line, index, bars }) => (
          <div key={line.id} className={`ln${index === currentLine ? ' cur' : index < currentLine ? ' past' : ''}`}>
            <div className="bars">
              {bars.map((b) => (
                <button
                  key={b.index} type="button" className={`bar${b.index < bar ? ' done' : b.index === bar ? ' now' : ''}`}
                  data-slots={Math.min(b.slots.length, 4)} aria-label={`${b.index + 1}마디로 이동`} onClick={() => onSeek(b.index)}
                >
                  {b.slots.map((slot, i) => (
                    <span key={i} className={`slot${slot ? '' : ' rest'}`}>
                      {slot ? <Acc text={chordName(slot)} /> : b.slots.length === 1 ? '%' : ''}
                    </span>
                  ))}
                  <i className="fill" ref={(el) => { if (el) fills.current.set(b.index, el); else fills.current.delete(b.index) }} />
                </button>
              ))}
            </div>
            {line.text && <p className="ly ja">{line.text}</p>}
            {line.textKo && <p className="ko">{line.textKo}</p>}
          </div>
        ))}
      </div>
    </div>
  )
}
