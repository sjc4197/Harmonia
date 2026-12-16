import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { onChord } from '../input/noteBus'

/** 패널 뒤에서 건반을 비추는 무대 조명과 떠다니는 먼지. 코드가 울리면 번쩍인다. */
export function Lights() {
  const ref = useRef<HTMLDivElement>(null)
  const dust = useMemo(
    () => Array.from({ length: 30 }, () => ({
      left: `${Math.random() * 100}%`, top: `${58 + Math.random() * 40}%`,
      '--s': `${1 + Math.random() * 2.5}px`, '--t': `${7 + Math.random() * 9}s`,
      '--dl': `${-Math.random() * 14}s`, '--dx': `${Math.random() * 80 - 40}px`,
    }) as CSSProperties),
    [],
  )
  useEffect(() => {
    let timer = 0
    const off = onChord(() => {
      ref.current?.classList.add('flash')
      clearTimeout(timer)
      timer = window.setTimeout(() => ref.current?.classList.remove('flash'), 220)
    })
    return () => { off(); clearTimeout(timer) }
  }, [])
  return (
    <div className="lights" ref={ref} aria-hidden="true">
      <div className="cone l" />
      <div className="cone r" />
      <div className="dust">{dust.map((style, i) => <i key={i} style={style} />)}</div>
    </div>
  )
}
