import { transpose, type Interval } from './interval'
import { pitchClass, type PitchName } from './note'

/** 스케일 = 근음에서의 음정 묶음 (코드처럼 음정으로 정의해 모든 키에서 표기가 맞는다) */
export interface ScaleType {
  id: ScaleId
  ko: string
  /** [도수, 반음 수, 표시] */
  steps: readonly (readonly [number, number, string])[]
}

export type ScaleId = 'major' | 'naturalMinor' | 'harmonicMinor' | 'melodicMinor' | 'majorPentatonic' | 'minorPentatonic' | 'blues'

export const SCALE_TYPES: readonly ScaleType[] = [
  { id: 'major', ko: '메이저', steps: [[1, 0, '1'], [2, 2, '2'], [3, 4, '3'], [4, 5, '4'], [5, 7, '5'], [6, 9, '6'], [7, 11, '7']] },
  { id: 'naturalMinor', ko: '내추럴 마이너', steps: [[1, 0, '1'], [2, 2, '2'], [3, 3, '♭3'], [4, 5, '4'], [5, 7, '5'], [6, 8, '♭6'], [7, 10, '♭7']] },
  { id: 'harmonicMinor', ko: '하모닉 마이너', steps: [[1, 0, '1'], [2, 2, '2'], [3, 3, '♭3'], [4, 5, '4'], [5, 7, '5'], [6, 8, '♭6'], [7, 11, '7']] },
  // 멜로딕 마이너는 상행형 (재즈에서 쓰는 형태)
  { id: 'melodicMinor', ko: '멜로딕 마이너', steps: [[1, 0, '1'], [2, 2, '2'], [3, 3, '♭3'], [4, 5, '4'], [5, 7, '5'], [6, 9, '6'], [7, 11, '7']] },
  { id: 'majorPentatonic', ko: '메이저 펜타토닉', steps: [[1, 0, '1'], [2, 2, '2'], [3, 4, '3'], [5, 7, '5'], [6, 9, '6']] },
  { id: 'minorPentatonic', ko: '마이너 펜타토닉', steps: [[1, 0, '1'], [3, 3, '♭3'], [4, 5, '4'], [5, 7, '5'], [7, 10, '♭7']] },
  // 마이너 블루스: 마이너 펜타토닉 + ♭5 (블루 노트)
  { id: 'blues', ko: '블루스', steps: [[1, 0, '1'], [3, 3, '♭3'], [4, 5, '4'], [5, 6, '♭5'], [5, 7, '5'], [7, 10, '♭7']] },
]

export function scaleType(id: ScaleId): ScaleType {
  return SCALE_TYPES.find((s) => s.id === id)!
}

export interface ScaleTone {
  name: PitchName
  /** 스케일 안의 도수 표시: 1, ♭3, ♭5 … */
  degree: string
  pc: number
}

export function scaleTones(key: PitchName, id: ScaleId): ScaleTone[] {
  return scaleType(id).steps.map(([degree, semitones, label]) => {
    const interval: Interval = { degree, semitones, label, ko: '' }
    const name = transpose(key, interval)
    return { name, degree: label, pc: pitchClass(name) }
  })
}

/** 블루스 스케일의 ♭5 는 블루 노트 */
export const isBlueNote = (id: ScaleId, tone: ScaleTone) => id === 'blues' && tone.degree === '♭5'
