/** 노래 한 곡: 가사 줄마다 마디별 코드를 적고, 빠르기에 맞춰 흘려보낸다. */

export interface SongLine {
  id: string
  /** 이 줄의 코드. 'C | G/B | Am7 F' 처럼 '|' 로 마디를 나눈다 */
  chords: string
  /** 원어 가사 */
  text: string
  /** 한글 가사 */
  textKo: string
}

export interface SongVideo {
  /** 유튜브 영상 ID */
  videoId: string
  /** 첫 마디가 시작하는 영상 시각(초) */
  offset: number
}

export interface Song {
  id: string
  title: string
  bpm: number
  /** 한 마디의 박 수 (4/4 → 4, 3/4 → 3, 6/8 → 6) */
  beatsPerBar: number
  lines: SongLine[]
  video?: SongVideo
}

export const MIN_BPM = 30
export const MAX_BPM = 300
export const BEATS_PER_BAR = [3, 4, 6] as const

export const uid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : Math.random().toString(36).slice(2))

export function newLine(part: Partial<Omit<SongLine, 'id'>> = {}): SongLine {
  return { id: uid(), chords: '', text: '', textKo: '', ...part }
}

export function newSong(title: string): Song {
  return { id: uid(), title, bpm: 100, beatsPerBar: 4, lines: [] }
}
