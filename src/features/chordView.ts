import type { StageMark } from '../components/Stage'
import {
  chordTones, chordType, formatPitchName, gapName, solfege, type Chord, type VoicedNote,
} from '../theory'

/** 건반에 놓인 코드 → 건반·빛기둥 표시 */
export function stageMarks(voiced: VoicedNote[]): StageMark[] {
  return voiced.map((n, order) => ({
    midi: n.midi, en: formatPitchName(n.name), ko: solfege(n.name),
    kind: n.isBass ? 'bass' : n.isRoot ? 'root' : 'tone', order,
  }))
}

export interface Strip {
  key: string
  deg: string
  en: string
  ko: string
  iv: string
  kind: 'tone' | 'root' | 'bass'
  /** 이 구성음이 놓인 건반 (눌리면 미터가 뛴다) */
  midi?: number
  hidden?: boolean
}

/** 구성음 패널에 보여 줄 줄: 베이스음(있으면) → 근음 → 나머지 */
export function noteStrips(chord: Chord, voiced: VoicedNote[], bassLabel = '베이스'): Strip[] {
  const strips: Strip[] = []
  const bass = voiced.find((n) => n.isBass)
  if (bass) {
    strips.push({ key: 'bass', deg: '/', en: formatPitchName(bass.name), ko: solfege(bass.name), iv: bassLabel, kind: 'bass', midi: bass.midi })
  }
  for (const tone of chordTones(chord)) {
    strips.push({
      key: `t${tone.index}`, deg: tone.interval.label, en: formatPitchName(tone.name), ko: solfege(tone.name),
      iv: tone.interval.ko, kind: tone.index === 0 ? 'root' : 'tone',
      midi: voiced.find((n) => n.tone?.index === tone.index)?.midi,
    })
  }
  return strips
}

export interface FormulaPart {
  label: string
  /** 앞 구성음과의 간격 이름 */
  gap?: string
}

/** 1 –장3도– 3 –단3도– 5 */
export function formula(chord: Chord): FormulaPart[] {
  const tones = chordTones(chord)
  return tones.map((t, i) => ({
    label: t.interval.label,
    gap: i ? gapName(t.interval.semitones - tones[i - 1].interval.semitones) : undefined,
  }))
}

export function describe(chord: Chord) {
  const type = chordType(chord.type)
  return { ko: type.ko, desc: type.desc }
}
