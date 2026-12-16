import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ScaleId } from '../theory'

export type ImprovMode = 'free' | 'song'
/** 반복: 끄기, 전체, 지금 코드(자유 연습) · 지금 줄(노래) */
export type LoopMode = 'off' | 'all' | 'here'

interface ImprovState {
  mode: ImprovMode
  /** 조의 으뜸음 표기 (C, F#, Bb …) */
  key: string
  scale: ScaleId
  /** 자유 연습: 'input' 이면 직접 입력, 아니면 저장한 코드 진행의 id */
  source: string
  input: string
  songId: string | null
  loop: LoopMode
  set: (patch: Partial<Omit<ImprovState, 'set'>>) => void
}

export const useImprov = create<ImprovState>()(
  persist(
    (set) => ({
      mode: 'free',
      key: 'C',
      scale: 'major',
      source: 'input',
      input: 'Cmaj7 Am7 Dm7 G7',
      songId: null,
      loop: 'all',
      set: (patch) => set(patch),
    }),
    { name: 'harmonia.improv.v1', partialize: ({ set: _, ...rest }) => rest },
  ),
)
