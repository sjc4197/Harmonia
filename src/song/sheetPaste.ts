import { chordToken, parseChordLenient } from '../theory'

/**
 * 코드 사이트에서 복사한 악보를 읽는다. 두 가지 모양을 받는다.
 *
 *   [C]窓の外に[G]朝が来る        가사 속에 코드가 [ ] 로 들어간 모양
 *
 *   C       G                     코드 줄 아래에 가사 줄이 오는 모양
 *   窓の外に朝が来る
 *
 * 코드가 하나도 없으면 가사만 붙여 넣은 것으로 본다.
 */

export interface PastedLine {
  /** 줄의 코드. 띄어 쓴 코드 표기 (마디 구분 '|' 가 있었으면 그대로 둔다) */
  chords: string
  text: string
}

export interface PastedSheet {
  lines: PastedLine[]
  title?: string
  chordCount: number
  /** 괄호 안 텐션을 빼고 읽은 표기 */
  simplified: string[]
  /** 코드처럼 보이지만 읽지 못한 표기 */
  unknown: string[]
  /** 마디 구분 '|' 이 들어 있었는지 */
  hasBars: boolean
}

type Token =
  | { kind: 'chord'; token: string; raw: string; simplified: boolean }
  | { kind: 'unknown'; raw: string }
  | { kind: 'bar' }
  | { kind: 'hold' }
  | { kind: 'skip' }
  | { kind: 'word' }

/** 코드처럼 생긴 글자 (영어 가사 'A', 'Day' 와 구분하려고 코드에 쓰는 꼬리만 본다) */
const CHORD_LIKE = /^\(?[A-G][#♯b♭]?(?:m|M|maj|min|dim|aug|sus|add|on|\d|\(|\+|-|°|ø|△|Δ|\/)/u

function classify(raw: string): Token {
  if (/^[|｜]+$/.test(raw)) return { kind: 'bar' }
  if (/^(?:%|\.|N\.?C\.?)$/i.test(raw)) return { kind: 'hold' }
  if (/^(?:[-–—/→>…:・]+|[x×]\d+|\d+[x×])$/i.test(raw)) return { kind: 'skip' }
  const inner = /^\((.+)\)$/.exec(raw)?.[1]
  const parsed = parseChordLenient(raw) ?? (inner ? parseChordLenient(inner) : null)
  if (parsed) return { kind: 'chord', token: chordToken(parsed.chord), raw, simplified: parsed.simplified }
  if (CHORD_LIKE.test(raw)) return { kind: 'unknown', raw }
  return { kind: 'word' }
}

const tokensOf = (line: string) => line.replace(/[|｜]/g, ' | ').trim().split(/\s+/).filter(Boolean).map(classify)

/** 코드 줄: 코드(또는 마디 구분·유지 표시)로만 이루어진 줄 */
function chordLine(line: string): Token[] | null {
  const tokens = tokensOf(line)
  if (!tokens.length || tokens.some((t) => t.kind === 'word')) return null
  return tokens.some((t) => t.kind === 'chord' || t.kind === 'unknown') ? tokens : null
}

const SECTION = /^(?:intro|verse|chorus|bridge|outro|interlude|pre-?chorus|ending|イントロ|間奏|アウトロ|エンディング|[A-DＡ-Ｄ]メロ|大?サビ|落ちサビ|전주|간주|후주|후렴|\d+절|\d+番)[\s:：0-9.]*$/iu
const INLINE = /\[([^\]]+)\]/g

export function parseChordSheet(text: string): PastedSheet {
  const result: PastedSheet = { lines: [], chordCount: 0, simplified: [], unknown: [], hasBars: false }
  const raw = text.split(/\r?\n/).map((l) => l.replace(/\s+$/, ''))
  const lyricOnly = new Set<number>()

  const take = (tokens: Token[]): string => tokens.flatMap((t) => {
    if (t.kind === 'chord') {
      result.chordCount++
      if (t.simplified && !result.simplified.includes(t.raw)) result.simplified.push(t.raw)
      return [t.token]
    }
    if (t.kind === 'unknown') {
      if (!result.unknown.includes(t.raw)) result.unknown.push(t.raw)
      return [t.raw]
    }
    if (t.kind === 'bar') { result.hasBars = true; return ['|'] }
    if (t.kind === 'hold') return ['%']
    return []
  }).join(' ')

  const ignorable = (line: string) => {
    const s = line.trim()
    if (!s || s.startsWith('#')) return true
    const directive = /^\{\s*(title|t)\s*:\s*(.+?)\s*\}$/i.exec(s)
    if (directive) { result.title ??= directive[2]; return true }
    if (/^\{.*\}$/.test(s) || SECTION.test(s)) return true
    // [Aメロ] 처럼 대괄호 하나만 있는 줄은 구간 이름
    const only = /^\[([^\]]+)\]$/.exec(s)
    return !!only && classify(only[1]).kind !== 'chord'
  }

  for (let i = 0; i < raw.length; i++) {
    const line = raw[i]
    if (ignorable(line)) continue

    // 가사 속에 [코드] 가 들어간 줄
    const inline = [...line.matchAll(INLINE)].map((m) => classify(m[1].trim()))
    if (inline.some((t) => t.kind === 'chord')) {
      const lyric = line.replace(INLINE, (whole, inner: string) => (classify(inner.trim()).kind === 'chord' || classify(inner.trim()).kind === 'hold' ? '' : whole))
      result.lines.push({ chords: take(inline), text: lyric.replace(/\s{2,}/g, ' ').trim() })
      continue
    }

    // 코드 줄: 바로 아래 줄이 가사면 짝을 짓는다
    const chords = chordLine(line)
    if (chords) {
      let j = i + 1
      while (j < raw.length && !raw[j].trim()) j++
      const next = raw[j]
      const nextIsLyric = next !== undefined && !ignorable(next) && !chordLine(next) && ![...next.matchAll(INLINE)].length
      result.lines.push({ chords: take(chords), text: nextIsLyric ? next.trim() : '' })
      if (nextIsLyric) i = j
      continue
    }

    lyricOnly.add(result.lines.length)
    result.lines.push({ chords: '', text: line.trim() })
  }

  // 코드가 있는 악보에서 코드 없는 가사 줄은 앞 코드를 이어 가는 칸 하나로 둔다
  if (result.chordCount + result.unknown.length > 0) {
    lyricOnly.forEach((i) => { result.lines[i].chords = '%' })
  }
  return result
}

/** 가사가 있는 줄에 한글 가사를 차례로 붙인다 */
export function attachKorean<T extends { text: string }>(lines: T[], korean: string): { lines: (T & { textKo: string })[]; counts: [number, number] } {
  const ko = korean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  let k = 0
  const out = lines.map((l) => ({ ...l, textKo: l.text ? ko[k++] ?? '' : '' }))
  return { lines: out, counts: [lines.filter((l) => l.text).length, ko.length] }
}
