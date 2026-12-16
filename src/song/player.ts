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
  /** 곡 길이와 상관없이 계속 흐른다 (직접 찍는 동안) */
  freeRun = false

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
  private loopRange: { start: number; end: number } | null = null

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
      // 곡이 바뀌어도(빠르기, 찍은 시각) 지금 자리에서 이어 간다. 지난 프레임 값이 아니라 지금 순간으로 맞춰야 시간이 새지 않는다
      const now = performance.now()
      this.anchorBeat += secondsToBeats((now - this.anchorPerf) / 1000, this.source.bpm)
      this.anchorPerf = now
      this.beat = this.anchorBeat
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

  /** 반복 재생할 구간(박). null 이면 반복하지 않는다 */
  setLoop(range: { start: number; end: number } | null): void {
    this.loopRange = range && range.end > range.start ? range : null
  }
  get loop(): { start: number; end: number } | null { return this.loopRange }

  /** 지금 이 순간의 위치. 다음 화면 프레임을 기다리지 않고 계산한다 (타이밍을 찍을 때) */
  currentBeat(): number {
    const src = this.source
    if (!src) return this.beat
    const now = performance.now()
    if (this.video) {
      if (!this.video.playing() || this.videoSeen < 0) return secondsToBeats(this.video.time() - this.offset, src.bpm)
      const t = this.videoTime + ((now - this.videoPerf) / 1000) * this.video.rate()
      return secondsToBeats(t - this.offset, src.bpm)
    }
    if (!this.playing) return this.beat
    return this.anchorBeat + secondsToBeats((now - this.anchorPerf) / 1000, src.bpm)
  }

  play(): void {
    const src = this.source
    if (this.video) { this.video.play(); return }
    if (!src || (!this.freeRun && src.timeline.totalBeats === 0)) return
    if (!this.freeRun && this.beat >= src.timeline.totalBeats) this.beat = 0
    const loop = this.loopRange
    if (loop && !this.freeRun && (this.beat < loop.start || this.beat >= loop.end)) this.beat = loop.start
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
    const target = this.freeRun ? Math.max(0, beat) : Math.max(0, Math.min(beat, src.timeline.totalBeats))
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
      if (this.playing && src && this.wrap()) {
        this.video.seek(this.offset + beatsToSeconds(this.beat, src.bpm))
        this.videoSeen = -1
      }
    } else if (this.playing && src) {
      this.beat = this.anchorBeat + secondsToBeats((now - this.anchorPerf) / 1000, src.bpm)
      if (this.wrap()) {
        this.anchorBeat = this.beat
        this.anchorPerf = now
      } else if (!this.freeRun && this.beat >= src.timeline.totalBeats) {
        this.beat = src.timeline.totalBeats
        this.playing = false
      }
    }
    if (this.playing && src) this.schedule(src)
    this.listeners.forEach((fn) => fn(this.beat, this.playing))
  }

  /** 반복 구간의 끝에 닿으면 처음으로 돌아간다. 돌아갔으면 true */
  private wrap(): boolean {
    const loop = this.loopRange
    if (!loop || this.freeRun || this.beat < loop.end) return false
    this.beat = loop.start + Math.min(this.beat - loop.end, 0.05)
    this.resync()
    return true
  }

  private schedule(src: PlayerSource): void {
    const rate = this.video ? this.video.rate() || 1 : 1
    const secondsPerBeat = 60 / src.bpm / rate
    // 반복 중이면 구간 끝 너머의 소리는 미리 예약하지 않는다
    const horizon = Math.min(this.beat + LOOKAHEAD / secondsPerBeat, this.loopRange && !this.freeRun ? this.loopRange.end - 1e-6 : Infinity)
    const delay = (beat: number) => Math.max(0, (beat - this.beat) * secondsPerBeat)

    while (this.nextHit < src.hits.length && src.hits[this.nextHit].beat <= horizon) {
      const hit = src.hits[this.nextHit++]
      if (this.sound && hit.beat > this.scheduledTo) playAt(hit.midis, delay(hit.beat), Math.max(0.3, hit.beats * secondsPerBeat))
    }
    if (this.metronome && src.timeline.kind === 'bars') {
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
