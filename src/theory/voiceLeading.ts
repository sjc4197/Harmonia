import { chordTones, type Chord, type ChordTone } from './chord'
import { pitchClass } from './note'

/** 두 코드에 함께 들어 있는 음 (앞 코드의 표기로) */
export function commonTones(from: Chord, to: Chord): ChordTone[] {
  const next = new Set(chordTones(to).map((t) => pitchClass(t.name)))
  return chordTones(from).filter((t) => next.has(pitchClass(t.name)))
}

/** 코드의 성격을 정하는 음: 3도와 7도 (가이드톤). 3도가 없으면(sus) 4도·2도 */
export function guideTones(chord: Chord): ChordTone[] {
  const tones = chordTones(chord)
  const guide = tones.filter((t) => t.interval.degree === 3 || t.interval.degree === 7)
  return guide.length ? guide : tones.filter((t) => t.interval.degree === 4 || t.interval.degree === 2)
}

export interface Move {
  /** 지금 누르고 있는 건반 */
  from: number
  /** 옮겨 갈 다음 코드의 구성음과 그 건반 */
  to: ChordTone
  target: number
  /** 반음 수 (0 = 그대로) */
  step: number
}

/** pc 음높이를 가진 건반 중 midi 에서 가장 가까운 것 (같으면 아래쪽) */
const nearest = (midi: number, pc: number) => {
  const up = midi + (((pc - midi) % 12) + 12) % 12
  return up - midi <= 6 ? up : up - 12
}

/**
 * 지금 누르고 있는 음들을 다음 코드의 구성음으로 옮기는 방법.
 * 다음 코드의 음을 되도록 빠짐없이 맡으면서, 손이 움직이는 반음 수의 합이 가장 작은 짝을 고른다.
 * (음이 많아야 6개라 모든 경우를 본다)
 */
export function connect(from: readonly number[], to: Chord): Move[] {
  const tones = chordTones(to)
  const sorted = [...from].sort((a, b) => a - b)
  if (!sorted.length || !tones.length) return []
  let best: { cost: number; pick: number[] } | null = null
  const pick: number[] = []
  const walk = (i: number) => {
    if (i === sorted.length) {
      const covered = new Set(pick).size
      const missing = Math.min(tones.length, sorted.length) - covered
      const cost = pick.reduce((s, t, k) => s + Math.abs(nearest(sorted[k], pitchClass(tones[t].name)) - sorted[k]), 0) + missing * 12
      if (!best || cost < best.cost) best = { cost, pick: [...pick] }
      return
    }
    for (let t = 0; t < tones.length; t++) { pick.push(t); walk(i + 1); pick.pop() }
  }
  walk(0)
  return best!.pick.map((t, k) => {
    const target = nearest(sorted[k], pitchClass(tones[t].name))
    return { from: sorted[k], to: tones[t], target, step: target - sorted[k] }
  })
}
