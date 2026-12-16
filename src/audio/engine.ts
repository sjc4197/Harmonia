import { midiToFrequency } from '../theory'
import { sampleMap } from './samples'

type Tone = typeof import('tone')

let tone: Tone | null = null
let sampler: import('tone').Sampler | null = null
let click: import('tone').Synth | null = null
let loading: Promise<void> | null = null
let volume = 0.8

const toDb = (v: number) => (v <= 0 ? -Infinity : 20 * Math.log10(v) - 3)

/** 소리 엔진과 샘플을 불러온다. 여러 번 불러도 한 번만 실행된다. */
export function loadAudio(): Promise<void> {
  loading ??= import('tone').then(
    (T) =>
      new Promise<void>((resolve, reject) => {
        tone = T
        const s = new T.Sampler({
          urls: sampleMap(),
          baseUrl: `${import.meta.env.BASE_URL}samples/`,
          release: 1.4,
          onload: () => { sampler = s; resolve() },
          onerror: reject,
        }).toDestination()
        T.getDestination().volume.value = toDb(volume)
      }),
  )
  return loading
}

/** 브라우저는 사용자가 누른 뒤에만 소리를 허용한다. 누를 때마다 불러 준다. */
export function unlockAudio(): void {
  if (tone && tone.getContext().state !== 'running') void tone.start()
}

/**
 * 한 음을 낸다. 음높이는 MIDI 번호에서 계산한 주파수(A4 = 440Hz)로 지정하므로
 * 건반 위치와 소리가 어긋나지 않는다.
 */
export function playNote(midi: number, delay = 0, duration = 2): void {
  if (!tone || !sampler) { void loadAudio(); return }
  unlockAudio()
  sampler.triggerAttackRelease(midiToFrequency(midi), duration, tone.now() + delay)
}

/** 메트로놈 소리. 마디 첫 박(accent)은 높은 음으로 낸다. */
export function playClick(delay = 0, accent = false): void {
  if (!tone) { void loadAudio(); return }
  unlockAudio()
  click ??= new tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.03 },
    volume: -6,
  }).toDestination()
  click.triggerAttackRelease(accent ? 1760 : 1174.66, 0.05, tone.now() + delay)
}

export function setVolume(v: number): void {
  volume = v
  if (tone) tone.getDestination().volume.value = toDb(v)
}
