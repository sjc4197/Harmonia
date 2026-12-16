import { BEATS_PER_BAR, clampTranspose, roundBpm, uid, type Song, type SongLine } from './model'

/** 내보내기 파일의 모양 */
interface SongFile {
  app: 'harmonia'
  version: 1
  songs: Song[]
}

export function serializeSongs(songs: Song[]): string {
  const file: SongFile = { app: 'harmonia', version: 1, songs }
  return JSON.stringify(file, null, 2)
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

function readLine(raw: unknown): SongLine | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  return { id: uid(), chords: str(r.chords, 400), text: str(r.text, 400), textKo: str(r.textKo, 400) }
}

function readSong(raw: unknown): Song | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.lines)) return null
  const bpm = Number(r.bpm)
  const beats = Number(r.beatsPerBar)
  const song: Song = {
    id: uid(),
    title: str(r.title, 80) || '제목 없는 곡',
    bpm: Number.isFinite(bpm) ? roundBpm(bpm) : 100,
    beatsPerBar: (BEATS_PER_BAR as readonly number[]).includes(beats) ? beats : 4,
    lines: r.lines.map(readLine).filter((l): l is SongLine => l !== null).slice(0, 500),
  }
  if (r.timing === 'taps') {
    song.timing = 'taps'
    if (Array.isArray(r.taps)) {
      song.taps = r.taps.slice(0, 5000).map((t) => (typeof t === 'number' && Number.isFinite(t) && t >= 0 && t < 36000 ? Math.round(t * 1000) / 1000 : null))
    }
    const end = Number(r.end)
    if (Number.isFinite(end) && end > 0 && end < 36000) song.end = end
  }
  const transpose = clampTranspose(Number(r.transpose))
  if (transpose) song.transpose = transpose
  const v = r.video as Record<string, unknown> | undefined
  if (v && typeof v.videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v.videoId)) {
    const offset = Number(v.offset)
    song.video = { videoId: v.videoId, offset: Number.isFinite(offset) ? Math.max(0, offset) : 0 }
  }
  return song
}

/**
 * 내보낸 파일을 읽는다. 다른 사람이 준 파일일 수 있으므로 모양을 확인하고
 * 필요한 값만 골라 담는다. 읽을 수 없으면 null.
 */
export function parseSongFile(text: string): Song[] | null {
  let data: unknown
  try { data = JSON.parse(text) } catch { return null }
  if (!data || typeof data !== 'object') return null
  const file = data as Record<string, unknown>
  if (file.app !== 'harmonia' || !Array.isArray(file.songs)) return null
  const songs = file.songs.map(readSong).filter((s): s is Song => s !== null)
  return songs.length ? songs : null
}
