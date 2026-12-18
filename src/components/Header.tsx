import { useEffect, useRef, useState, type FormEvent } from 'react'
import { strum } from '../input/noteBus'
import { go, type Route } from '../lib/useHashRoute'
import { useLearn } from '../store/learn'
import { useProgression } from '../store/progression'
import { useSettings } from '../store/settings'
import { parseChordSymbol, voiceChord } from '../theory'
import { Logo } from './Logo'

const NAV: { route: Route; href: string; label: string }[] = [
  { route: 'learn', href: '#/', label: '코드 학습' },
  { route: 'find', href: '#/find', label: '코드 찾기' },
  { route: 'progression', href: '#/progression', label: '코드 진행' },
  { route: 'song', href: '#/song', label: '노래' },
  { route: 'improv', href: '#/improv', label: '즉흥연주' },
  { route: 'quiz', href: '#/quiz', label: '연습' },
]

export function Header({ route }: { route: Route }) {
  return (
    <header className="top">
      <Logo />
      <nav>
        {NAV.map((n) => (
          <a key={n.route} href={n.href} aria-current={route === n.route ? 'page' : undefined}>{n.label}</a>
        ))}
      </nav>
      <QuickChord />
      <SettingsMenu />
    </header>
  )
}

/** 코드 이름을 입력해 바로 여는 칸 */
function QuickChord() {
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    const chord = parseChordSymbol(text)
    if (!chord) { setBad(true); return }
    useLearn.getState().setChord(chord)
    useProgression.getState().setIndex(-1)
    go('learn')
    strum(voiceChord(chord, { baseOctave: useLearn.getState().baseOctave }).map((n) => n.midi))
    setText('')
  }
  return (
    <form className={`quick${bad ? ' bad' : ''}`} onSubmit={submit}>
      <input
        value={text} aria-label="코드 이름으로 바로 열기" placeholder="코드 바로 열기: F#m7, C/E"
        spellCheck={false} autoComplete="off"
        onChange={(e) => { setText(e.target.value); setBad(false) }}
        onBlur={() => setBad(false)}
      />
      {bad && <span className="msg" role="alert">읽을 수 없는 코드입니다. 예: F#m7, Bbmaj7, C/E</span>}
    </form>
  )
}

function SettingsMenu() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { volume, keyLabels, setVolume, setKeyLabels } = useSettings()
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    addEventListener('pointerdown', close)
    addEventListener('keydown', close)
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', close) }
  }, [open])
  return (
    <div ref={box}>
      <button className="gear" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>설정</button>
      {open && (
        <div className="menu">
          <label>
            소리 크기
            <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
          </label>
          <label>
            건반에 음이름 표시
            <input type="checkbox" checked={keyLabels} onChange={(e) => setKeyLabels(e.target.checked)} />
          </label>
          <p>
            피아노 소리: Salamander Grand Piano V3 (Alexander Holm),{' '}
            <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>
          </p>
        </div>
      )}
    </div>
  )
}
