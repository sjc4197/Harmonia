import { parseChordList } from './parse'
import type { Chord } from './chord'

export interface ProgressionPreset {
  id: string
  name: string
  /** 로마 숫자 표기 */
  degrees: string
  /** C 조로 적은 코드들 */
  inC: string
}

/** 자주 쓰이는 코드 진행. C 조로 적어 두고 다른 조로 옮겨 쓴다. */
export const PROGRESSION_PRESETS: readonly ProgressionPreset[] = [
  { id: 'I-V-vi-IV', name: '1 – 5 – 6 – 4', degrees: 'I – V – vi – IV', inC: 'C G Am F' },
  { id: 'vi-IV-I-V', name: '6 – 4 – 1 – 5', degrees: 'vi – IV – I – V', inC: 'Am F C G' },
  { id: 'I-vi-IV-V', name: '1 – 6 – 4 – 5', degrees: 'I – vi – IV – V', inC: 'C Am F G' },
  { id: 'ii-V-I', name: '투 파이브 원', degrees: 'ii7 – V7 – Imaj7', inC: 'Dm7 G7 Cmaj7' },
  { id: 'canon', name: '캐논 진행', degrees: 'I – V – vi – iii – IV – I – IV – V', inC: 'C G Am Em F C F G' },
  { id: 'oudou', name: '왕도 진행', degrees: 'IV – V – iii – vi', inC: 'F G Em Am' },
  { id: 'komuro', name: '고무로 진행', degrees: 'vi – IV – V – I', inC: 'Am F G C' },
]

export function presetChords(preset: ProgressionPreset): Chord[] {
  return parseChordList(preset.inC).chords
}
