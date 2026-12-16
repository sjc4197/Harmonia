import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { fromChordData, toChordData, transposeBySemitones, type Chord, type ChordData } from '../theory'

/** 담아 둔 코드 하나. 순서를 바꿔도 구분되도록 id 를 붙인다. */
export interface ProgressionItem extends ChordData {
  id: string
}

export interface ProgressionSet {
  id: string
  name: string
  items: ProgressionItem[]
  /** 키 올리기(+)·내리기(-). 반음 단위, -6 ~ +6. 담아 둔 코드는 그대로 두고 보여 줄 때만 옮긴다 */
  transpose?: number
}

interface ProgressionState {
  sets: ProgressionSet[]
  activeId: string
  /** 지금 보고 있는 코드의 위치. 아직 고르지 않았으면 -1 */
  index: number
  add: (chords: Chord[]) => void
  removeItem: (id: string) => void
  reorder: (items: ProgressionItem[]) => void
  setIndex: (index: number) => void
  newSet: () => void
  selectSet: (id: string) => void
  renameSet: (id: string, name: string) => void
  deleteSet: (id: string) => void
  /** 지금 진행의 키를 옮긴다 */
  setTranspose: (n: number) => void
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))

function nextName(sets: ProgressionSet[]): string {
  let n = sets.length + 1
  while (sets.some((s) => s.name === `코드 진행 ${n}`)) n++
  return `코드 진행 ${n}`
}

const firstSet = (): ProgressionSet => ({ id: uid(), name: '코드 진행 1', items: [] })

const patchActive = (s: ProgressionState, fn: (set: ProgressionSet) => ProgressionSet) =>
  s.sets.map((x) => (x.id === s.activeId ? fn(x) : x))

export const useProgression = create<ProgressionState>()(
  persist(
    (set) => {
      const first = firstSet()
      return {
        sets: [first],
        activeId: first.id,
        index: -1,
        add: (chords) => set((s) => {
          const added = chords.map((c) => ({ id: uid(), ...toChordData(c) }))
          const before = s.sets.find((x) => x.id === s.activeId)!.items.length
          return { sets: patchActive(s, (x) => ({ ...x, items: [...x.items, ...added] })), index: before + added.length - 1 }
        }),
        removeItem: (id) => set((s) => {
          const items = s.sets.find((x) => x.id === s.activeId)!.items
          const at = items.findIndex((i) => i.id === id)
          const left = items.length - 1
          const index = left === 0 ? -1 : at < s.index || s.index >= left ? s.index - 1 : s.index
          return { sets: patchActive(s, (x) => ({ ...x, items: x.items.filter((i) => i.id !== id) })), index }
        }),
        reorder: (items) => set((s) => {
          const current = s.sets.find((x) => x.id === s.activeId)!.items[s.index]
          return {
            sets: patchActive(s, (x) => ({ ...x, items })),
            index: current ? items.findIndex((i) => i.id === current.id) : s.index,
          }
        }),
        setIndex: (index) => set({ index }),
        newSet: () => set((s) => {
          const created = { id: uid(), name: nextName(s.sets), items: [] }
          return { sets: [...s.sets, created], activeId: created.id, index: -1 }
        }),
        selectSet: (id) => set({ activeId: id, index: -1 }),
        renameSet: (id, name) => set((s) => ({ sets: s.sets.map((x) => (x.id === id ? { ...x, name } : x)) })),
        deleteSet: (id) => set((s) => {
          const sets = s.sets.filter((x) => x.id !== id)
          if (sets.length === 0) sets.push(firstSet())
          const activeId = s.activeId === id ? sets[0].id : s.activeId
          return { sets, activeId, index: s.activeId === id ? -1 : s.index }
        }),
        setTranspose: (n) => set((s) => ({ sets: patchActive(s, (x) => ({ ...x, transpose: Math.max(-6, Math.min(6, n)) })) })),
      }
    },
    {
      name: 'harmonia.progression.v1',
      partialize: ({ sets, activeId }) => ({ sets, activeId }),
    },
  ),
)

export function useActiveSet(): ProgressionSet {
  return useProgression((s) => s.sets.find((x) => x.id === s.activeId) ?? s.sets[0])
}

/** 진행의 코드들을 화면에 보일 모양(키를 옮긴 뒤)으로 돌려준다 */
export function shownChords(set: ProgressionSet): Chord[] {
  return transposeBySemitones(set.items.map((i) => fromChordData(i)!), set.transpose ?? 0)
}
