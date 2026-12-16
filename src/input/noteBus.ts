import { playNote } from '../audio/engine'

/**
 * 건반 입력이 지나는 통로.
 * 화면 건반(pointer)과 앱이 재생하는 코드(app)가 모두 여기로 들어오고,
 * 소리와 화면 효과가 여기서 갈라져 나간다.
 */
export type NoteSource = 'pointer' | 'app'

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

let generation = 0

/** 예약해 둔 화면 효과를 취소한다 (재생을 멈추거나 자리를 옮길 때) */
export function cancelScheduled(): void {
  generation++
}

/** delay 초 뒤에 여러 음을 함께 낸다. 재생 엔진이 조금 앞서 예약할 때 쓴다. */
export function playAt(midis: number[], delay: number, duration?: number): void {
  const g = generation
  midis.forEach((midi) => playNote(midi, delay, duration))
  setTimeout(() => {
    if (g !== generation) return
    midis.forEach((midi) => noteListeners.forEach((fn) => fn({ midi, source: 'app' })))
  }, delay * 1000)
}

/** 코드가 바뀌는 순간의 큰 효과(조명·로고)만 일으킨다 */
export function flashChord(midis: number[] = []): void {
  chordListeners.forEach((fn) => fn(midis))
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
