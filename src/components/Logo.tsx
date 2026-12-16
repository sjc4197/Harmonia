import { useEffect, useRef } from 'react'
import { onChord } from '../input/noteBus'
import { restartClass } from '../lib/useRestartClass'

const SWING = 'M15 32 Q32 12 49 32;M15 32 Q32 52 49 32;M15 32 Q32 12 49 32'
const SWING_BACK = 'M15 32 Q32 52 49 32;M15 32 Q32 12 49 32;M15 32 Q32 52 49 32'
const anim = { attributeName: 'd', dur: '1.1s', repeatCount: 'indefinite', calcMode: 'spline', keySplines: '.4 0 .6 1;.4 0 .6 1' }

/** 두 기둥 사이에서 현이 떨리는 H. 코드가 울리면 현이 크게 떨린다. */
export function Logo() {
  const ref = useRef<HTMLAnchorElement>(null)
  useEffect(() => onChord(() => restartClass(ref.current, 'vib')), [])
  return (
    <a className="brand" href="#/" ref={ref}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="8" y="7" width="7" height="50" rx="3.5" fill="#f1eee6" />
        <rect x="49" y="7" width="7" height="50" rx="3.5" fill="#f1eee6" />
        <g className="str" fill="none" stroke="#4ff5ad">
          <path d="M15 32 C23.5 44 23.5 44 32 32 S40.5 20 49 32" strokeWidth="1.6" opacity=".4" />
          <path d="M15 32 C23.5 20 23.5 20 32 32 S40.5 44 49 32" strokeWidth="1.8" opacity=".65" />
          <path d="M15 32 Q32 52 49 32" strokeWidth="2" opacity=".45"><animate {...anim} values={SWING_BACK} /></path>
          <path d="M15 32 Q32 12 49 32" strokeWidth="2.8" strokeLinecap="round"><animate {...anim} values={SWING} /></path>
        </g>
      </svg>
      Harmonia
    </a>
  )
}
