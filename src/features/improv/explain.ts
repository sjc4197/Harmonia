import { chordName, chordTones, formatPitchName, pitchClass, solfege, type Chord, type ChordTone, type NoteRole, type PitchName, type RoleInfo } from '../../theory'

/** 음이름과 계이름: D(레) */
export const said = (p: PitchName) => `${formatPitchName(p)}(${solfege(p)})`
const tone = (t: ChordTone) => said(t.name)

/** 역할의 쉬운 이름 (짧게) */
export function roleLabel(info: RoleInfo): string {
  switch (info.role) {
    case 'root': return '근음 · 안정'
    case 'chord': return `안정 · ${info.chordDegree}`
    case 'tension': return `색 · ${info.tension}`
    case 'avoid': return '짧게만'
    case 'blue': return '블루 노트'
    case 'outside': return '스케일 밖'
  }
}

/** 사다리 칸에 붙는 짧은 이름과 작은 숫자 */
export function rungLabel(info: RoleInfo): { text: string; small?: string } {
  switch (info.role) {
    case 'root': return { text: '근음' }
    case 'chord': return { text: '안정', small: info.chordDegree }
    case 'tension': return { text: '색', small: info.tension }
    case 'avoid': return { text: '짧게만', small: info.tension }
    case 'blue': return { text: '블루' }
    case 'outside': return { text: '' }
  }
}

function chordToneLine(info: RoleInfo, chord: Chord): string {
  const deg = info.chordDegree ?? ''
  if (info.role === 'root') return `${chordName(chord)}의 근음. 가장 안정적이라 멜로디를 끝맺기 좋습니다.`
  if (deg.endsWith('3')) return `${chordName(chord)}의 ${deg}음. 코드가 밝은지 어두운지를 정하는, 가장 코드다운 음입니다.`
  if (deg.endsWith('7')) return `${chordName(chord)}의 ${deg}음. 다음 코드로 이끄는 힘이 있는 음입니다.`
  return `${chordName(chord)}의 ${deg}음. 코드와 잘 어울리는 안정적인 음입니다.`
}

/**
 * 누른 음 하나를 지금 코드 위에서 설명한다. 맞다·틀리다가 아니라 역할과 풀어 가는 방향을 말한다.
 * next 가 있으면 다음 코드에서 그 음이 무엇이 되는지도 덧붙인다.
 */
export function explain(info: RoleInfo, chord: Chord, next?: Chord | null): string {
  const below = tone(info.below), above = tone(info.above)
  let text: string
  switch (info.role) {
    case 'root':
    case 'chord':
      text = chordToneLine(info, chord)
      break
    case 'tension':
      text = `색을 더하는 음(${info.tension}). 길게 머물러도 되고, 가까운 안정적인 음 ${below}나 ${above}로 이어 가면 풀립니다.`
      break
    case 'avoid':
      text = `안정적인 음 ${below}와 반음으로 부딪혀 길게 끌면 어색합니다(${info.tension}). 짧게 지나가거나 ${below}로 내려가세요.`
      break
    case 'blue':
      text = `블루 노트. 블루스 느낌을 내는 음으로, 반음 옆 ${below}나 ${above}로 이어 가세요.`
      break
    case 'outside':
      text = info.up === 1
        ? `스케일 밖의 음. 반음 위 ${above}로 바로 가면 꾸밈음이 됩니다.`
        : info.down === 1
          ? `스케일 밖의 음. 반음 아래 ${below}로 바로 가면 꾸밈음이 됩니다.`
          : `스케일 밖의 음. ${below}와 ${above} 사이를 지나가는 음으로 짧게 쓰세요.`
      break
  }
  if (next) {
    const there = chordTones(next).find((t) => pitchClass(t.name) === info.pc)
    if (there) text += ` 다음 코드 ${chordName(next)}에서는 ${there.index === 0 ? '근음' : `${there.interval.label}음`}이 됩니다.`
  }
  return text
}

export const ROLE_ORDER: readonly NoteRole[] = ['root', 'chord', 'tension', 'avoid', 'blue', 'outside']
