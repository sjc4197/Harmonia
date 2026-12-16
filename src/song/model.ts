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

/** 코드가 바뀌는 때를 정하는 방식: 마디와 빠르기 / 노래를 들으며 직접 찍은 시각 */
export type Timing = 'bars' | 'taps'

export interface Song {
  id: string
  title: string
  bpm: number
  /** 한 마디의 박 수 (4/4 → 4, 3/4 → 3, 6/8 → 6) */
  beatsPerBar: number
  lines: SongLine[]
  video?: SongVideo
  /** 정하지 않았으면 'bars' */
  timing?: Timing
  /** 직접 찍은 시각(초). 곡 전체 칸 순서대로, 아직 안 찍은 칸은 null */
  taps?: (number | null)[]
  /** 마지막 칸이 끝나는 시각(초) */
  end?: number
  /** 키 올리기(+)·내리기(-). 반음 단위, -6 ~ +6. 적어 둔 코드는 그대로 두고 보여 줄 때만 옮긴다 */
  transpose?: number
}

export const MIN_BPM = 30
export const MAX_BPM = 300
export const BEATS_PER_BAR = [3, 4, 6] as const
export const MAX_TRANSPOSE = 6
export const clampTranspose = (n: number) => Math.max(-MAX_TRANSPOSE, Math.min(MAX_TRANSPOSE, Math.round(n) || 0))

/** 빠르기는 소수 첫째 자리까지 */
export const roundBpm = (bpm: number) => Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm * 10) / 10))

export const uid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : Math.random().toString(36).slice(2))

export function newLine(part: Partial<Omit<SongLine, 'id'>> = {}): SongLine {
  return { id: uid(), chords: '', text: '', textKo: '', ...part }
}

export function newSong(title: string): Song {
  return { id: uid(), title, bpm: 100, beatsPerBar: 4, lines: [] }
}
