import { CHORD_TYPES, chordTones, type Chord, type ChordTypeId } from './chord'
import { INTERVALS } from './interval'
import { ROOTS, pitchClass, type PitchName } from './note'

const pcOf = (midi: number) => ((midi % 12) + 12) % 12

/** 근음 음이름 후보 중 구성음의 변화표가 가장 적은 것 (겹변화표는 크게 감점) */
function spellRoot(rootPc: number, type: ChordTypeId): PitchName {
  let best: PitchName | null = null
  let bestCost = Infinity
  for (const root of ROOTS) {
    if (pitchClass(root) !== rootPc) continue
    const cost = chordTones({ root, type }).reduce((sum, t) => sum + Math.abs(t.name.acc) + (Math.abs(t.name.acc) > 1 ? 10 : 0), 0)
    if (cost < bestCost) { best = root; bestCost = cost }
  }
  return best!
}

/** 코드에 없는 베이스음: 코드에 ♭ 이 있으면 ♭, 아니면 ♯ 으로 */
function spellBass(pc: number, chord: Chord): PitchName {
  const names = ROOTS.filter((r) => pitchClass(r) === pc)
  if (names.length === 1) return names[0]
  const flat = chordTones(chord).some((t) => t.name.acc < 0)
  return names.find((n) => (flat ? n.acc < 0 : n.acc > 0))!
}

const typePcs = (rootPc: number, type: (typeof CHORD_TYPES)[number]) =>
  new Set(type.intervals.map((id) => (rootPc + INTERVALS[id].semitones) % 12))

const sameSet = (a: Set<number>, b: Set<number>) => a.size === b.size && [...a].every((x) => b.has(x))

interface Found { chord: Chord; rank: number[] }

/** pcs 와 구성음이 정확히 같은 코드들 */
function exact(pcs: Set<number>): { rootPc: number; type: ChordTypeId; order: number }[] {
  const out: { rootPc: number; type: ChordTypeId; order: number }[] = []
  CHORD_TYPES.forEach((type, order) => {
    for (const rootPc of pcs) if (sameSet(typePcs(rootPc, type), pcs)) out.push({ rootPc, type: type.id, order })
  })
  return out
}

/**
 * 누른 건반(MIDI 번호)이 이루는 코드를 찾는다. 맞는 이름이 여럿이면 흔히 쓰는 순서로.
 * - 누른 음이 코드 구성음과 정확히 같아야 한다 (빠진 음·남는 음이 있으면 그 코드가 아니다)
 * - 가장 낮은 음이 근음이 아니면 슬래시 코드 (C/E)
 * - 가장 낮은 음을 뺀 나머지가 코드이고 그 음이 코드에 없으면 베이스를 따로 둔 슬래시 코드 (F/G)
 * 순서: 근음이 맨 아래인 코드 → 구성음이 적은 코드 → 코드 유형 목록 순.
 * 서로 다른 음이 3개 미만이면 빈 목록.
 */
export function identifyChord(midis: readonly number[]): Chord[] {
  const notes = [...new Set(midis)].sort((a, b) => a - b)
  const pcs = new Set(notes.map(pcOf))
  if (pcs.size < 3) return []
  const bassPc = pcOf(notes[0])
  const found: Found[] = []

  for (const { rootPc, type, order } of exact(pcs)) {
    const root = spellRoot(rootPc, type)
    const chord: Chord = { root, type }
    if (rootPc !== bassPc) {
      // 구성음 이름을 쓰되 B♯ · F♭ 처럼 낯선 이름이면 흔한 이름으로 (Eaug/C)
      const name = chordTones(chord).find((t) => pitchClass(t.name) === bassPc)!.name
      chord.bass = ROOTS.some((r) => r.letter === name.letter && r.acc === name.acc) ? name : spellBass(bassPc, chord)
    }
    found.push({ chord, rank: [rootPc === bassPc ? 0 : 1, pcs.size, order] })
  }

  const upper = new Set(notes.slice(1).map(pcOf))
  if (!upper.has(bassPc) && upper.size >= 3) {
    for (const { rootPc, type, order } of exact(upper)) {
      const chord: Chord = { root: spellRoot(rootPc, type), type }
      chord.bass = spellBass(bassPc, chord)
      found.push({ chord, rank: [1, upper.size, order] })
    }
  }

  return found
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2])
    .map((f) => f.chord)
}
