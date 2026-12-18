import { create } from 'zustand'
import { MAX_OCTAVE, MIN_OCTAVE } from './learn'

interface FindState {
  /** 켜 둔 건반 (MIDI 번호, 낮은 음부터) */
  keys: number[]
  /** 같은 음으로 된 이름 중 고른 것 */
  pick: number
  baseOctave: number
  toggle: (midi: number) => void
  clear: () => void
  setPick: (i: number) => void
  shiftOctave: (d: number) => void
}

/** 코드 찾기: 다른 화면에 갔다 와도 켜 둔 건반이 남도록 앱이 켜져 있는 동안 보관한다 */
export const useFind = create<FindState>()((set) => ({
  keys: [],
  pick: 0,
  baseOctave: 3,
  toggle: (midi) => set((s) => ({
    keys: s.keys.includes(midi) ? s.keys.filter((k) => k !== midi) : [...s.keys, midi].sort((a, b) => a - b),
    pick: 0,
  })),
  clear: () => set({ keys: [], pick: 0 }),
  setPick: (pick) => set({ pick }),
  shiftOctave: (d) => set((s) => ({ baseOctave: Math.max(MIN_OCTAVE, Math.min(MAX_OCTAVE, s.baseOctave + d)) })),
}))
