import { useSyncExternalStore } from 'react'

export type Route = 'learn' | 'find' | 'progression' | 'song' | 'improv' | 'quiz'

const ROUTES: Record<string, Route> = { '': 'learn', learn: 'learn', find: 'find', progression: 'progression', song: 'song', improv: 'improv', quiz: 'quiz' }

function read(): Route {
  return ROUTES[location.hash.replace(/^#\/?/, '')] ?? 'learn'
}

function subscribe(fn: () => void) {
  addEventListener('hashchange', fn)
  return () => removeEventListener('hashchange', fn)
}

/** GitHub Pages 는 새로고침 때 하위 주소를 찾지 못하므로 주소 뒤의 #/… 로 화면을 가른다. */
export function useHashRoute(): Route {
  return useSyncExternalStore(subscribe, read)
}

export function go(route: Route): void {
  location.hash = route === 'learn' ? '/' : `/${route}`
}
