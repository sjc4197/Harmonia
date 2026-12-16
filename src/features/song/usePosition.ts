import { useEffect, useState } from 'react'
import { player } from '../../song/player'
import { locate, type Timeline } from '../../song/timeline'

export interface PlayPosition {
  playing: boolean
  bar: number
  beatInBar: number
  segment: number
  line: number
}

const IDLE: PlayPosition = { playing: false, bar: 0, beatInBar: 0, segment: 0, line: 0 }

/** 재생 위치를 마디·박·코드 구간 단위로 알려 준다. 값이 바뀔 때만 화면을 다시 그린다. */
export function usePosition(timeline: Timeline): PlayPosition {
  const [pos, setPos] = useState(IDLE)
  useEffect(() => player.onFrame((beat, playing) => {
    const at = locate(timeline, beat)
    const next: PlayPosition = at
      ? { playing, bar: at.bar, beatInBar: at.beatInBar, segment: at.segment, line: at.line }
      : { ...IDLE, playing }
    setPos((prev) => (
      prev.playing === next.playing && prev.bar === next.bar && prev.beatInBar === next.beatInBar && prev.segment === next.segment
        ? prev : next
    ))
  }), [timeline])
  return pos
}
