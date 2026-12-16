import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CHORD_TYPES, ROOTS, chordTones, fromChordData, pitchClass, pitchNameKey, type ChordData, type ChordTypeId } from '../theory'

export type PressResult = 'hit' | 'miss' | 'again' | 'closed'

interface QuizState {
  /** 출제할 코드 유형 */
  types: ChordTypeId[]
  question: ChordData
  /** 찾은 구성음: 음높이(0~11) → 누른 건반 */
  found: Record<number, number>
  mistakes: number
  revealed: boolean
  done: boolean
  solved: number
  correct: number
  streak: number
  best: number
  /** 최근 문제의 정답 여부 */
  history: boolean[]
  toggleType: (type: ChordTypeId) => void
  press: (midi: number) => PressResult
  reveal: () => void
  next: () => void
}

const DEFAULT_TYPES: ChordTypeId[] = ['M', 'm', 'dim', 'aug', '7', 'maj7', 'm7']

function draw(types: ChordTypeId[], avoid?: ChordData): ChordData {
  for (;;) {
    const q: ChordData = {
      root: pitchNameKey(ROOTS[Math.floor(Math.random() * ROOTS.length)]),
      type: types[Math.floor(Math.random() * types.length)],
    }
    if (!avoid || q.root !== avoid.root || q.type !== avoid.type) return q
  }
}

/** 문제 코드의 구성음 음높이들 */
export function questionPitchClasses(q: ChordData): number[] {
  return chordTones(fromChordData(q)!).map((t) => pitchClass(t.name))
}

const close = (s: QuizState, clean: boolean): Partial<QuizState> => ({
  done: true,
  solved: s.solved + 1,
  correct: s.correct + (clean ? 1 : 0),
  streak: clean ? s.streak + 1 : 0,
  best: Math.max(s.best, clean ? s.streak + 1 : 0),
  history: [...s.history, clean].slice(-40),
})

export const useQuiz = create<QuizState>()(
  persist(
    (set, get) => ({
      types: DEFAULT_TYPES,
      question: draw(DEFAULT_TYPES),
      found: {},
      mistakes: 0,
      revealed: false,
      done: false,
      solved: 0,
      correct: 0,
      streak: 0,
      best: 0,
      history: [],
      toggleType: (type) => set((s) => {
        const on = s.types.includes(type)
        if (on && s.types.length === 1) return s             // 하나는 남긴다
        const types = CHORD_TYPES.map((t) => t.id).filter((id) => (id === type ? !on : s.types.includes(id)))
        return { types }
      }),
      press: (midi) => {
        const s = get()
        if (s.done) return 'closed'
        const pc = ((midi % 12) + 12) % 12
        const wanted = questionPitchClasses(s.question)
        if (!wanted.includes(pc)) { set({ mistakes: s.mistakes + 1 }); return 'miss' }
        if (pc in s.found) return 'again'
        const found = { ...s.found, [pc]: midi }
        const complete = wanted.every((w) => w in found)
        set({ found, ...(complete ? close(s, s.mistakes === 0) : {}) })
        return 'hit'
      },
      reveal: () => set((s) => (s.done ? s : { revealed: true, ...close(s, false) })),
      next: () => set((s) => ({ question: draw(s.types, s.question), found: {}, mistakes: 0, revealed: false, done: false })),
    }),
    {
      name: 'harmonia.quiz.v1',
      partialize: ({ types, best }) => ({ types, best }),
      // 저장된 출제 범위에 맞는 문제로 시작한다
      onRehydrateStorage: () => (state) => {
        if (state && !state.types.includes(state.question.type)) state.next()
      },
    },
  ),
)
