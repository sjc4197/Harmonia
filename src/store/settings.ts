import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { setVolume } from '../audio/engine'

interface Settings {
  /** 0 ~ 1 */
  volume: number
  /** 건반에 음이름·계이름을 적을지 */
  keyLabels: boolean
  setVolume: (v: number) => void
  setKeyLabels: (on: boolean) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      volume: 0.8,
      keyLabels: true,
      setVolume: (volume) => { setVolume(volume); set({ volume }) },
      setKeyLabels: (keyLabels) => set({ keyLabels }),
    }),
    {
      name: 'harmonia.settings.v1',
      partialize: ({ volume, keyLabels }) => ({ volume, keyLabels }),
      onRehydrateStorage: () => (state) => { if (state) setVolume(state.volume) },
    },
  ),
)
