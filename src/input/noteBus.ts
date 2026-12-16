import { playNote } from '../audio/engine'

/**
 * 건반 입력이 지나는 통로.
 * 화면 건반(pointer), 앱이 재생하는 코드(app), 나중의 MIDI 키보드(midi)가
 * 모두 여기로 들어오고, 소리와 화면 효과가 여기서 갈라져 나간다.
 */
export type NoteSource = 'pointer' | 'app' | 'midi'

export interface NoteEvent {
  midi: number
  source: NoteSource
}

type NoteListener = (e: NoteEvent) => void
type ChordListener = (midis: number[]) => void

const noteListeners = new Set<NoteListener>()
const chordListeners = new Set<ChordListener>()

export function onNote(fn: NoteListener): () => void {
  noteListeners.add(fn)
  return () => { noteListeners.delete(fn) }
}

/** 코드 전체가 재생될 때 (조명·로고 같은 큰 효과용) */
export function onChord(fn: ChordListener): () => void {
  chordListeners.add(fn)
  return () => { chordListeners.delete(fn) }
}

/** 한 음이 눌렸다: 소리를 내고 화면에 알린다. */
export function noteOn(midi: number, source: NoteSource = 'pointer'): void {
  playNote(midi)
  noteListeners.forEach((fn) => fn({ midi, source }))
}

const STRUM = 0.055

/** 코드를 낮은 음부터 살짝 굴려서 재생한다. */
export function strum(midis: number[]): void {
  const sorted = [...midis].sort((a, b) => a - b)
  sorted.forEach((midi, i) => {
    playNote(midi, i * STRUM)
    setTimeout(() => noteListeners.forEach((fn) => fn({ midi, source: 'app' })), i * STRUM * 1000)
  })
  chordListeners.forEach((fn) => fn(sorted))
}
