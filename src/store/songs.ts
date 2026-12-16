import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { realignTaps } from '../song/cells'
import { newLine, newSong, roundBpm, type Song, type SongLine } from '../song/model'
import type { PatternId } from '../song/patterns'

/** 따라 칠 때의 보기·반주 설정 (곡과 코드 진행 화면이 함께 쓴다) */
export interface PlayOptions {
  /** 가사 악보에 한 번에 보이는 줄 수 */
  rows: number
  metronome: boolean
  /** 코드 소리(반주)를 낼지 */
  sound: boolean
  pattern: PatternId
  /** 왼손 근음을 함께 보여 줄지 */
  leftHand: boolean
  /** 앞 코드와 가까운 자리(전위)로 이어 갈지 */
  smooth: boolean
  /** 코드 진행을 재생할 때의 빠르기 */
  bpm: number
}

interface SongsState {
  songs: Song[]
  activeId: string | null
  options: PlayOptions
  setOption: <K extends keyof PlayOptions>(key: K, value: PlayOptions[K]) => void
  createSong: () => string
  addSongs: (songs: Song[]) => void
  selectSong: (id: string) => void
  deleteSong: (id: string) => void
  patchSong: (id: string, patch: Partial<Omit<Song, 'id' | 'lines'>>) => void
  patchLine: (songId: string, lineId: string, patch: Partial<Omit<SongLine, 'id'>>) => void
  /** after 줄 아래에 새 줄을 넣는다. after 가 없으면 맨 끝 */
  addLine: (songId: string, after?: string) => void
  appendLines: (songId: string, lines: SongLine[]) => void
  removeLine: (songId: string, lineId: string) => void
  /** 줄과 찍은 시각을 한꺼번에 바꾼다 (칸 고치기) */
  setContent: (songId: string, lines: SongLine[], taps?: (number | null)[]) => void
}

const mapSong = (s: SongsState, id: string, fn: (song: Song) => Song) => ({ songs: s.songs.map((x) => (x.id === id ? fn(x) : x)) })

/** 줄이 바뀔 때 찍은 시각도 줄을 따라가게 한다 */
const withLines = (song: Song, lines: SongLine[]): Song =>
  song.taps ? { ...song, lines, taps: realignTaps(song.lines, lines, song.taps) } : { ...song, lines }

export const useSongs = create<SongsState>()(
  persist(
    (set) => ({
      songs: [],
      activeId: null,
      options: { rows: 3, metronome: false, sound: true, pattern: 'block', leftHand: false, smooth: false, bpm: 90 },
      setOption: (key, value) => set((s) => ({ options: { ...s.options, [key]: value } })),
      createSong: () => {
        const song = newSong('새 곡')
        song.lines = [newLine()]
        song.timing = 'taps'
        set((s) => ({ songs: [...s.songs, song], activeId: song.id }))
        return song.id
      },
      addSongs: (songs) => set((s) => ({ songs: [...s.songs, ...songs], activeId: songs[0]?.id ?? s.activeId })),
      selectSong: (id) => set({ activeId: id }),
      deleteSong: (id) => set((s) => {
        const songs = s.songs.filter((x) => x.id !== id)
        return { songs, activeId: s.activeId === id ? songs[0]?.id ?? null : s.activeId }
      }),
      patchSong: (id, patch) => set((s) => mapSong(s, id, (song) => ({
        ...song, ...patch, ...(patch.bpm !== undefined ? { bpm: roundBpm(patch.bpm) } : {}),
      }))),
      patchLine: (songId, lineId, patch) => set((s) => mapSong(s, songId, (song) =>
        withLines(song, song.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l))))),
      addLine: (songId, after) => set((s) => mapSong(s, songId, (song) => {
        const at = after ? song.lines.findIndex((l) => l.id === after) + 1 : song.lines.length
        return withLines(song, [...song.lines.slice(0, at), newLine(), ...song.lines.slice(at)])
      })),
      appendLines: (songId, lines) => set((s) => mapSong(s, songId, (song) => {
        // 아직 아무것도 적지 않은 줄은 치우고 넣는다
        const kept = song.lines.filter((l) => l.chords.trim() || l.text.trim() || l.textKo.trim())
        return withLines(song, [...kept, ...lines])
      })),
      removeLine: (songId, lineId) => set((s) => mapSong(s, songId, (song) => withLines(song, song.lines.filter((l) => l.id !== lineId)))),
      setContent: (songId, lines, taps) => set((s) => mapSong(s, songId, (song) => (taps ? { ...song, lines, taps } : withLines(song, lines)))),
    }),
    {
      name: 'harmonia.songs.v1',
      partialize: ({ songs, activeId, options }) => ({ songs, activeId, options }),
      // 나중에 생긴 설정 항목은 기본값으로 채운다
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<SongsState>
        return { ...current, ...s, options: { ...current.options, ...s.options } }
      },
    },
  ),
)

export function useActiveSong(): Song | null {
  return useSongs((s) => s.songs.find((x) => x.id === s.activeId) ?? s.songs[0] ?? null)
}
