import { CHORD_TYPES, chordType, type Chord, type ChordTypeId } from './chord'
import { parsePitchName, pitchNameKey } from './note'

const SUFFIX = new Map<string, ChordTypeId>()
for (const t of CHORD_TYPES) {
  for (const key of [t.symbol, t.id, ...t.aliases]) {
    SUFFIX.set(key, t.id)
    // 변화표를 ASCII 로 적어도 받는다: 7(♭9) = 7(b9)
    SUFFIX.set(key.replace(/♭/g, 'b').replace(/♯/g, '#'), t.id)
  }
}

// 'M7' 과 'm7' 처럼 대소문자가 뜻을 가르는 표기가 있으므로,
// 낱말로 시작하는 표기(maj, dim, sus …)만 대소문자를 가리지 않는다.
const WORDY = /^(maj|min|dim|aug|sus|add|dom)/i
const SUFFIX_LOWER = new Map<string, ChordTypeId>()
for (const [key, id] of SUFFIX) if (WORDY.test(key)) SUFFIX_LOWER.set(key.toLowerCase(), id)

function typeFromSuffix(suffix: string): ChordTypeId | null {
  const s = suffix.replace(/♭/g, 'b').replace(/♯/g, '#')
  return SUFFIX.get(suffix) ?? SUFFIX.get(s) ?? (WORDY.test(s) ? SUFFIX_LOWER.get(s.toLowerCase()) ?? null : null)
}

function readPitch(text: string) {
  return parsePitchName(text[0].toUpperCase() + text.slice(1))
}

/** 전각 문자와 일본식 'on' 표기(ConE = C/E)를 보통 표기로 바꾼다 */
export function normalizeChordText(text: string): string {
  const s = text.trim().replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).replace(/\s+/g, '')
  const on = /^(.+?)on([A-Ga-g][#♯b♭]?)$/u.exec(s)
  // 6/9 는 슬래시 코드가 아니라 식스 나인
  return (on ? `${on[1]}/${on[2]}` : s).replace(/6\/9/, '6(9)')
}

/** 'F#m7', 'Bbmaj7', 'C/E', 'ConE' 같은 코드 기호를 읽는다. 읽을 수 없으면 null. */
export function parseChordSymbol(text: string): Chord | null {
  const m = /^([A-Ga-g][#♯b♭]?)([^/]*)(?:\/([A-Ga-g][#♯b♭]?))?$/u.exec(normalizeChordText(text))
  if (!m) return null
  const root = readPitch(m[1])
  const type = typeFromSuffix(m[2].trim())
  if (!root || !type) return null
  const chord: Chord = { root, type }
  if (m[3]) {
    const bass = readPitch(m[3])
    if (!bass) return null
    chord.bass = bass
  }
  return chord
}

export interface ParsedList {
  chords: Chord[]
  /** 읽지 못한 조각 */
  invalid: string[]
}

/** 'C G Am F', 'C-G-Am-F', 'C | G | Am | F' 처럼 이어 쓴 코드들을 읽는다. */
export function parseChordList(text: string): ParsedList {
  const chords: Chord[] = []
  const invalid: string[] = []
  // 붙임표는 바로 뒤에 근음(대문자)이 올 때만 구분자로 본다. 'C-7' 의 '-' 는 마이너 표기다.
  for (const token of text.split(/[\s,|→>–—]+|(?<=\S)-(?=[A-G])/u)) {
    if (!token || token === '-') continue
    const chord = parseChordSymbol(token)
    if (chord) chords.push(chord)
    else invalid.push(token)
  }
  return { chords, invalid }
}

/**
 * 코드 악보에서 가져온 표기를 너그럽게 읽는다.
 * - m7(♭5), m7(-5) 는 m7♭5 로 읽는다
 * - 그 밖의 괄호 안 텐션(C7(9), Am7(11))은 빼고 읽고, simplified 로 알린다
 */
export function parseChordLenient(text: string): { chord: Chord; simplified: boolean } | null {
  const strict = parseChordSymbol(text)
  if (strict) return { chord: strict, simplified: false }
  const s = normalizeChordText(text).replace(/\((?:♭|b|-)5\)/g, 'b5')
  const flat5 = parseChordSymbol(s)
  if (flat5) return { chord: flat5, simplified: false }
  const stripped = s.replace(/\([^)]*\)/g, '')
  if (stripped !== s) {
    const chord = parseChordSymbol(stripped)
    if (chord) return { chord, simplified: true }
  }
  return null
}

/** 저장용 코드 표기: 다시 읽으면 같은 코드가 되는 ASCII 표기 (F#m7b5/C#) */
export function chordToken(chord: Chord): string {
  const symbol = chordType(chord.type).symbol.replace(/♭/g, 'b').replace(/♯/g, '#')
  return pitchNameKey(chord.root) + symbol + (chord.bass ? `/${pitchNameKey(chord.bass)}` : '')
}
