import { create } from 'zustand'
import { fromChordData, inversionCount, toChordData, type Chord, type ChordData, type ChordTypeId } from '../theory'

interface LearnState {
  chord: ChordData
  inversion: number
  /** 건반 화면이 시작하는 옥타브 (2~4) */
  baseOctave: number
  setRoot: (root: string) => void
  setType: (type: ChordTypeId) => void
  setChord: (chord: Chord) => void
  setInversion: (n: number) => void
  shiftOctave: (d: number) => void
}

export const MIN_OCTAVE = 2
export const MAX_OCTAVE = 4

const clampInversion = (data: ChordData, inversion: number) => Math.min(inversion, inversionCount(fromChordData(data)!))

export const useLearn = create<LearnState>()((set) => ({
  chord: { root: 'C', type: 'M' },
  inversion: 0,
  baseOctave: 3,
  // 루트를 새로 고르면 슬래시 코드의 베이스음은 지운다
  setRoot: (root) => set((s) => ({ chord: { root, type: s.chord.type } })),
  setType: (type) => set((s) => {
    const chord = { ...s.chord, type }
    return { chord, inversion: clampInversion(chord, s.inversion) }
  }),
  setChord: (c) => set({ chord: toChordData(c), inversion: 0 }),
  setInversion: (inversion) => set({ inversion }),
  shiftOctave: (d) => set((s) => ({ baseOctave: Math.max(MIN_OCTAVE, Math.min(MAX_OCTAVE, s.baseOctave + d)) })),
}))

export function currentChord(data: ChordData): Chord {
  return fromChordData(data)!
}
