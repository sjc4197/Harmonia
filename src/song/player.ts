import { playClick } from '../audio/engine'
import { cancelScheduled, playAt } from '../input/noteBus'
import type { SourceHit } from './source'
import { beatsToSeconds, secondsToBeats, type Timeline } from './timeline'

export interface PlayerSource {
  timeline: Timeline
  bpm: number
  hits: SourceHit[]
}

/** 유튜브 영상이 시계 노릇을 할 때 필요한 것들 */
export interface VideoClock {
  time(): number
  playing(): boolean
  rate(): number
  play(): void
  pause(): void
  seek(seconds: number): void
}

type FrameListener = (beat: number, playing: boolean) => void

/** 소리를 이만큼(초) 앞서 예약한다 */
const LOOKAHEAD = 0.14

/**
 * 곡의 재생 위치를 관리한다.
 * - 영상이 없으면 자체 시계(BPM)로 간다.
 * - 영상이 있으면 영상의 재생 시각이 기준이고, 멈춤·이동도 영상을 따른다.
 * 위치는 '박'으로 센다. 화면은 onFrame 으로 매 프레임 위치를 받는다.
 */
class Player {
  metronome = false
  sound = true

  private source: PlayerSource | null = null
  private video: VideoClock | null = null
  private offset = 0
  private beat = 0
  private playing = false
  private anchorPerf = 0
  private anchorBeat = 0
  private videoPerf = 0
  private videoTime = 0
  private videoSeen = -1
  private scheduledTo = 0
  private nextHit = 0
  private listeners = new Set<FrameListener>()
  private raf = 0

  onFrame(fn: FrameListener): () => void {
    this.listeners.add(fn)
    if (!this.raf) this.raf = requestAnimationFrame(this.frame)
    return () => {
      this.listeners.delete(fn)
      if (this.listeners.size === 0) { cancelAnimationFrame(this.raf); this.raf = 0 }
    }
  }

  setSource(source: PlayerSource | null): void {
    if (!this.video && this.playing && this.source) {
      // 빠르기가 바뀌어도 지금 자리에서 이어 간다
      this.anchorBeat = this.beat
      this.anchorPerf = performance.now()
    }
    this.source = source
    this.resync()
  }

  /** 영상을 시계로 쓴다. null 이면 자체 시계로 돌아간다. */
  setVideo(video: VideoClock | null, offset = 0): void {
    if (video !== this.video) {
      this.playing = false
      this.videoSeen = -1
      cancelScheduled()
    }
    this.video = video
    this.offset = offset
  }

  get isPlaying(): boolean { return this.playing }
  get position(): number { return this.beat }
  get hasVideo(): boolean { return this.video !== null }

  play(): void {
    const src = this.source
    if (this.video) { this.video.play(); return }
    if (!src || src.timeline.totalBeats === 0) return
    if (this.beat >= src.timeline.totalBeats) this.beat = 0
    this.anchorBeat = this.beat
    this.anchorPerf = performance.now()
    this.playing = true
    this.resync()
  }

  pause(): void {
    if (this.video) { this.video.pause(); return }
    this.playing = false
    cancelScheduled()
  }

  toggle(): void {
    if (this.playing) this.pause()
    else this.play()
  }

  /** 박 위치로 옮긴다 */
  seek(beat: number): void {
    const src = this.source
    if (!src) return
    const target = Math.max(0, Math.min(beat, src.timeline.totalBeats))
    if (this.video) {
      this.video.seek(this.offset + beatsToSeconds(target, src.bpm))
      this.videoSeen = -1
    } else {
      this.anchorBeat = target
      this.anchorPerf = performance.now()
    }
    this.beat = target
    this.resync()
  }

  /** 예약 위치를 지금 자리로 되돌린다 (시작·이동·곡 변경 때) */
  private resync(): void {
    cancelScheduled()
    this.scheduledTo = this.beat - 1e-6
    const hits = this.source?.hits ?? []
    let i = 0
    while (i < hits.length && hits[i].beat <= this.scheduledTo) i++
    this.nextHit = i
  }

  /**
   * 영상 시각은 띄엄띄엄 갱신되므로, 새 값이 올 때마다 조금씩 맞추면서
   * 그 사이는 재생 속도대로 흘려보낸다. 크게 어긋나면(이동) 바로 맞춘다.
   */
  private readVideo(now: number): number {
    const video = this.video!
    const t = video.time()
    if (!video.playing()) {
      this.videoSeen = t; this.videoTime = t; this.videoPerf = now
      return t
    }
    const rate = video.rate()
    const estimate = this.videoTime + ((now - this.videoPerf) / 1000) * rate
    if (t !== this.videoSeen) {
      const jumped = this.videoSeen < 0 || Math.abs(t - estimate) > 0.3
      this.videoSeen = t
      this.videoTime = jumped ? t : estimate + (t - estimate) * 0.25
      this.videoPerf = now
      if (jumped) { this.beat = this.source ? secondsToBeats(t - this.offset, this.source.bpm) : 0; this.resync() }
      return this.videoTime
    }
    return estimate
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame)
    const src = this.source
    if (this.video) {
      const was = this.playing
      const t = this.readVideo(now)
      this.playing = this.video.playing()
      this.beat = src ? secondsToBeats(t - this.offset, src.bpm) : 0
      if (this.playing !== was) this.resync()
    } else if (this.playing && src) {
      this.beat = this.anchorBeat + secondsToBeats((now - this.anchorPerf) / 1000, src.bpm)
      if (this.beat >= src.timeline.totalBeats) {
        this.beat = src.timeline.totalBeats
        this.playing = false
      }
    }
    if (this.playing && src) this.schedule(src)
    this.listeners.forEach((fn) => fn(this.beat, this.playing))
  }

  private schedule(src: PlayerSource): void {
    const rate = this.video ? this.video.rate() || 1 : 1
    const secondsPerBeat = 60 / src.bpm / rate
    const horizon = this.beat + LOOKAHEAD / secondsPerBeat
    const delay = (beat: number) => Math.max(0, (beat - this.beat) * secondsPerBeat)

    while (this.nextHit < src.hits.length && src.hits[this.nextHit].beat <= horizon) {
      const hit = src.hits[this.nextHit++]
      if (this.sound && hit.beat > this.scheduledTo) playAt(hit.midis, delay(hit.beat), Math.max(0.3, hit.beats * secondsPerBeat))
    }
    if (this.metronome) {
      const per = src.timeline.beatsPerBar
      for (let b = Math.ceil(this.scheduledTo + 1e-9); b <= horizon; b++) {
        if (b < 0 || b >= src.timeline.totalBeats) continue
        playClick(delay(b), b % per === 0)
      }
    }
    this.scheduledTo = horizon
  }
}

export const player = new Player()
