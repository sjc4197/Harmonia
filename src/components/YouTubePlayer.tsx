import { useEffect, useRef, useState } from 'react'
import type { VideoClock } from '../song/player'

/** 유튜브 IFrame Player API 중 쓰는 부분만 */
interface YTPlayer {
  getCurrentTime(): number
  getPlayerState(): number
  getPlaybackRate(): number
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  destroy(): void
}
interface YTApi {
  Player: new (el: HTMLElement, options: {
    videoId: string
    width?: string
    height?: string
    playerVars?: Record<string, number | string>
    events?: { onReady?: () => void; onError?: (e: { data: number }) => void }
  }) => YTPlayer
}
declare global {
  interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void }
}

let api: Promise<YTApi> | null = null

function loadApi(): Promise<YTApi> {
  api ??= new Promise<YTApi>((resolve, reject) => {
    if (window.YT?.Player) { resolve(window.YT); return }
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { previous?.(); resolve(window.YT!) }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => { api = null; reject(new Error('유튜브를 불러오지 못했습니다')) }
    document.head.appendChild(script)
  })
  return api
}

const ERRORS: Record<number, string> = {
  2: '영상 주소가 올바르지 않습니다.',
  5: '이 영상은 여기에서 재생할 수 없습니다.',
  100: '영상을 찾을 수 없습니다. 삭제되었거나 비공개입니다.',
  101: '이 영상은 다른 사이트에서 재생할 수 없게 설정되어 있습니다.',
  150: '이 영상은 다른 사이트에서 재생할 수 없게 설정되어 있습니다.',
}

interface Props {
  videoId: string
  /** 영상이 준비되면 시계를, 사라지면 null 을 넘긴다 */
  onClock: (clock: VideoClock | null) => void
}

/** 유튜브 공식 플레이어를 넣고, 재생 엔진이 시계로 쓸 수 있게 감싼다. */
export function YouTubePlayer({ videoId, onClock }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const notify = useRef(onClock)
  notify.current = onClock

  useEffect(() => {
    let player: YTPlayer | null = null
    let gone = false
    setError(null)
    const mount = document.createElement('div')
    box.current!.appendChild(mount)
    loadApi().then((YT) => {
      if (gone) return
      player = new YT.Player(mount, {
        videoId, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: () => {
            if (gone || !player) return
            const p = player
            notify.current({
              time: () => p.getCurrentTime?.() ?? 0,
              playing: () => p.getPlayerState?.() === 1,
              rate: () => p.getPlaybackRate?.() ?? 1,
              play: () => p.playVideo(),
              pause: () => p.pauseVideo(),
              seek: (s) => p.seekTo(s, true),
            })
          },
          onError: (e) => { setError(ERRORS[e.data] ?? '영상을 재생할 수 없습니다.'); notify.current(null) },
        },
      })
    }).catch((e: Error) => { if (!gone) setError(e.message) })
    return () => {
      gone = true
      notify.current(null)
      try { player?.destroy() } catch { /* 이미 사라진 플레이어 */ }
      mount.remove()
    }
  }, [videoId])

  return (
    <div className="video" ref={box}>
      {error && <div className="video-error" role="alert">{error}</div>}
    </div>
  )
}
