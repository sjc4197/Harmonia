import { CHORD_TYPES, type Chord, type ChordTypeId } from './chord'
import { parsePitchName } from './note'

const SUFFIX = new Map<string, ChordTypeId>()
for (const t of CHORD_TYPES) {
  SUFFIX.set(t.symbol, t.id)
  SUFFIX.set(t.id, t.id)
  for (const a of t.aliases) SUFFIX.set(a, t.id)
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

/** 'F#m7', 'Bbmaj7', 'C/E' 같은 코드 기호를 읽는다. 읽을 수 없으면 null. */
export function parseChordSymbol(text: string): Chord | null {
  const m = /^([A-Ga-g][#♯b♭]?)([^/]*)(?:\/([A-Ga-g][#♯b♭]?))?$/u.exec(text.trim())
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
