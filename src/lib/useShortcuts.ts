import { useEffect, useRef } from 'react'

interface Shortcuts {
  left?: () => void
  right?: () => void
  space?: () => void
  enter?: () => void
  backspace?: () => void
  escape?: () => void
}

/** 화살표·스페이스·엔터 단축키. 글자를 입력하는 중에는 끼어들지 않는다. */
export function useShortcuts(shortcuts: Shortcuts): void {
  const ref = useRef(shortcuts)
  ref.current = shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return
      const s = ref.current
      const onButton = !!t.closest('button, a')
      if (e.key === 'ArrowLeft' && s.left) { e.preventDefault(); s.left() }
      else if (e.key === 'ArrowRight' && s.right) { e.preventDefault(); s.right() }
      else if (e.key === ' ' && s.space && !onButton) { e.preventDefault(); s.space() }
      else if (e.key === 'Enter' && s.enter && !onButton) { e.preventDefault(); s.enter() }
      else if (e.key === 'Backspace' && s.backspace) { e.preventDefault(); s.backspace() }
      else if (e.key === 'Escape' && s.escape) { e.preventDefault(); s.escape() }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
}
