import { INTERVALS, transpose, type Interval, type IntervalId } from './interval'
import { formatPitchName, pitchNameKey, parsePitchName, type PitchName } from './note'

export interface ChordType {
  id: string
  /** 코드 이름에 붙는 기호: C + 'm7' */
  symbol: string
  /** 유형만 따로 보여 줄 때의 표기 (메이저는 기호가 비어 있어 'M') */
  label: string
  ko: string
  intervals: readonly IntervalId[]
  desc: string
  /** 입력할 때 받아 주는 다른 표기 */
  aliases: readonly string[]
  /** 고르는 화면에서 묶는 갈래 (없으면 기본) */
  group?: 'tension'
}

/** 코드 유형은 음정의 묶음으로만 정의한다. 구성음은 여기서 계산해 낸다. */
export const CHORD_TYPES = [
  { id: 'M', symbol: '', label: 'M', ko: '메이저', intervals: ['1', '3', '5'], aliases: ['M', 'maj', 'major'],
    desc: '밝고 안정적인 소리. 근음 위에 장3도와 완전5도를 쌓습니다.' },
  { id: 'm', symbol: 'm', label: 'm', ko: '마이너', intervals: ['1', 'b3', '5'], aliases: ['min', 'minor', '-'],
    desc: '어둡고 차분한 소리. 근음 위에 단3도와 완전5도를 쌓습니다.' },
  { id: 'dim', symbol: 'dim', label: 'dim', ko: '디미니시', intervals: ['1', 'b3', 'b5'], aliases: ['°', 'o'],
    desc: '불안하고 긴장된 소리. 단3도를 두 번 쌓습니다.' },
  { id: 'aug', symbol: 'aug', label: 'aug', ko: '어그먼트', intervals: ['1', '3', '#5'], aliases: ['+'],
    desc: '붕 뜨는 듯한 소리. 장3도를 두 번 쌓습니다.' },
  { id: '7', symbol: '7', label: '7', ko: '세븐', intervals: ['1', '3', '5', 'b7'], aliases: ['dom7'],
    desc: '다음 코드로 넘어가려는 힘이 강한 소리. 메이저 코드에 단7도를 더합니다.' },
  { id: 'maj7', symbol: 'maj7', label: 'maj7', ko: '메이저 세븐', intervals: ['1', '3', '5', '7'], aliases: ['M7', 'Maj7', 'major7', 'Δ', 'Δ7', '△', '△7'],
    desc: '부드럽고 세련된 소리. 메이저 코드에 장7도를 더합니다.' },
  { id: 'm7', symbol: 'm7', label: 'm7', ko: '마이너 세븐', intervals: ['1', 'b3', '5', 'b7'], aliases: ['min7', '-7'],
    desc: '부드럽고 차분한 소리. 마이너 코드에 단7도를 더합니다.' },
  { id: 'sus4', symbol: 'sus4', label: 'sus4', ko: '서스 포', intervals: ['1', '4', '5'], aliases: ['sus'],
    desc: '3도 대신 완전4도를 쓴, 해결을 기다리는 소리.' },
  { id: 'sus2', symbol: 'sus2', label: 'sus2', ko: '서스 투', intervals: ['1', '2', '5'], aliases: [],
    desc: '3도 대신 장2도를 쓴, 열려 있는 소리.' },
  { id: '6', symbol: '6', label: '6', ko: '식스', intervals: ['1', '3', '5', '6'], aliases: ['M6', 'maj6'],
    desc: '메이저 코드에 장6도를 더한 포근한 소리.' },
  { id: 'm6', symbol: 'm6', label: 'm6', ko: '마이너 식스', intervals: ['1', 'b3', '5', '6'], aliases: ['min6', '-6'],
    desc: '마이너 코드에 장6도를 더한 소리.' },
  { id: 'dim7', symbol: 'dim7', label: 'dim7', ko: '디미니시 세븐', intervals: ['1', 'b3', 'b5', 'bb7'], aliases: ['°7', 'o7'],
    desc: '단3도를 세 번 쌓은, 긴장이 가장 강한 소리.' },
  { id: 'm7b5', symbol: 'm7♭5', label: 'm7♭5', ko: '하프 디미니시', intervals: ['1', 'b3', 'b5', 'b7'], aliases: ['m7b5', 'm7-5', 'min7b5', 'ø', 'ø7'],
    desc: '마이너 세븐에서 5도를 반음 내린 소리.' },
  { id: 'mM7', symbol: 'mM7', label: 'mM7', ko: '마이너 메이저 세븐', intervals: ['1', 'b3', '5', '7'], aliases: ['mmaj7', 'mMaj7', 'm(maj7)', 'minmaj7', '-M7'],
    desc: '마이너 코드에 장7도를 더한 소리.' },
  { id: 'add9', symbol: 'add9', label: 'add9', ko: '애드 나인', intervals: ['1', '3', '5', '9'], aliases: ['add2', '(add9)', '(9)'],
    desc: '메이저 코드에 9도를 더한 맑은 소리.' },
  { id: '9', symbol: '9', label: '9', ko: '나인', intervals: ['1', '3', '5', 'b7', '9'], aliases: ['dom9', '7(9)'],
    desc: '세븐 코드에 9도를 더한 풍성한 소리.' },

  /* ---------- 텐션 코드 ---------- */
  { id: '7sus4', symbol: '7sus4', label: '7sus4', ko: '세븐 서스 포', intervals: ['1', '4', '5', 'b7'], aliases: ['7sus', 'sus47'], group: 'tension',
    desc: '세븐 코드의 3도를 완전4도로 바꾼 소리. 보통 세븐 코드로 풀려 갑니다.' },
  { id: 'madd9', symbol: 'madd9', label: 'madd9', ko: '마이너 애드 나인', intervals: ['1', 'b3', '5', '9'], aliases: ['m(add9)', 'm(9)', 'madd2', 'minadd9'], group: 'tension',
    desc: '마이너 코드에 9도를 더한 애틋한 소리.' },
  { id: '69', symbol: '6(9)', label: '6(9)', ko: '식스 나인', intervals: ['1', '3', '5', '6', '9'], aliases: ['69', '6add9'], group: 'tension',
    desc: '식스 코드에 9도를 더한 부드럽고 열린 소리.' },
  { id: 'm9', symbol: 'm9', label: 'm9', ko: '마이너 나인', intervals: ['1', 'b3', '5', 'b7', '9'], aliases: ['m7(9)', 'min9', '-9'], group: 'tension',
    desc: '마이너 세븐에 9도를 더한 세련된 소리.' },
  { id: 'maj9', symbol: 'maj9', label: 'maj9', ko: '메이저 나인', intervals: ['1', '3', '5', '7', '9'], aliases: ['M9', 'maj7(9)', 'M7(9)', 'Δ9', '△9'], group: 'tension',
    desc: '메이저 세븐에 9도를 더한 맑고 넓은 소리.' },
  { id: 'm7add11', symbol: 'm7(11)', label: 'm7(11)', ko: '마이너 세븐 일레븐', intervals: ['1', 'b3', '5', 'b7', '11'], aliases: ['m7add11'], group: 'tension',
    desc: '마이너 세븐에 11도를 더한 소리.' },
  { id: 'm11', symbol: 'm11', label: 'm11', ko: '마이너 일레븐', intervals: ['1', 'b3', '5', 'b7', '9', '11'], aliases: ['m7(9,11)', 'min11', '-11'], group: 'tension',
    desc: '마이너 나인에 11도까지 더한 소리.' },
  { id: '11', symbol: '11', label: '11', ko: '일레븐', intervals: ['1', '3', '5', 'b7', '9', '11'], aliases: ['7(9,11)', 'dom11'], group: 'tension',
    desc: '나인 코드에 11도를 더한 소리.' },
  { id: '7b9', symbol: '7(♭9)', label: '7(♭9)', ko: '세븐 플랫 나인', intervals: ['1', '3', '5', 'b7', 'b9'], aliases: ['7b9', '7(-9)', '7-9'], group: 'tension',
    desc: '세븐 코드에 반음 내린 9도를 더한, 긴장이 강한 소리.' },
  { id: '7s9', symbol: '7(♯9)', label: '7(♯9)', ko: '세븐 샵 나인', intervals: ['1', '3', '5', 'b7', '#9'], aliases: ['7#9', '7(+9)', '7+9'], group: 'tension',
    desc: '세븐 코드에 반음 올린 9도를 더한 거친 소리.' },
  { id: '7add13', symbol: '7(13)', label: '7(13)', ko: '세븐 서틴', intervals: ['1', '3', '5', 'b7', '13'], aliases: ['7add13'], group: 'tension',
    desc: '세븐 코드에 13도를 더한 소리.' },
  { id: '13', symbol: '13', label: '13', ko: '서틴', intervals: ['1', '3', '5', 'b7', '9', '13'], aliases: ['7(9,13)', 'dom13'], group: 'tension',
    desc: '나인 코드에 13도를 더한 풍성한 소리.' },
  { id: '7b13', symbol: '7(♭13)', label: '7(♭13)', ko: '세븐 플랫 서틴', intervals: ['1', '3', '5', 'b7', 'b13'], aliases: ['7b13', '7(-13)'], group: 'tension',
    desc: '세븐 코드에 반음 내린 13도를 더한 소리.' },
  { id: 'aug7', symbol: 'aug7', label: 'aug7', ko: '어그먼트 세븐', intervals: ['1', '3', '#5', 'b7'], aliases: ['7(#5)', '7#5', '7+5', '7(+5)', '+7'], group: 'tension',
    desc: '어그먼트 코드에 단7도를 더한 소리.' },
] as const satisfies readonly ChordType[]

export type ChordTypeId = (typeof CHORD_TYPES)[number]['id']

export function chordType(id: ChordTypeId): ChordType {
  return CHORD_TYPES.find((t) => t.id === id)!
}

/** 코드 하나: 근음 + 유형 (+ 슬래시 코드의 베이스음) */
export interface Chord {
  root: PitchName
  type: ChordTypeId
  /** C/E 의 E. 없으면 근음이 베이스 */
  bass?: PitchName
}

export interface ChordTone {
  /** 구성음 순서 (0 = 근음) */
  index: number
  name: PitchName
  interval: Interval
}

/** 코드의 구성음을 근음부터 차례로 계산한다. */
export function chordTones(chord: Chord): ChordTone[] {
  return chordType(chord.type).intervals.map((id, index) => {
    const interval: Interval = INTERVALS[id]
    return { index, name: transpose(chord.root, interval), interval }
  })
}

/** 화면 표시용 이름: F♯m7, C/E */
export function chordName(chord: Chord): string {
  const base = formatPitchName(chord.root) + chordType(chord.type).symbol
  return chord.bass ? `${base}/${formatPitchName(chord.bass)}` : base
}

/* ---------- 저장용 형태: { root: 'F#', type: 'm7', bass: 'C#' } ---------- */

export interface ChordData {
  root: string
  type: ChordTypeId
  bass?: string
}

export function toChordData(chord: Chord): ChordData {
  const data: ChordData = { root: pitchNameKey(chord.root), type: chord.type }
  if (chord.bass) data.bass = pitchNameKey(chord.bass)
  return data
}

export function fromChordData(data: ChordData): Chord | null {
  const root = parsePitchName(data.root)
  if (!root || !CHORD_TYPES.some((t) => t.id === data.type)) return null
  const chord: Chord = { root, type: data.type }
  if (data.bass) {
    const bass = parsePitchName(data.bass)
    if (bass) chord.bass = bass
  }
  return chord
}
