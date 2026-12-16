/**
 * 피아노 샘플 목록. Salamander Grand Piano 를 단3도(반음 3개) 간격으로 담았다.
 * 샘플 사이의 음은 가장 가까운 샘플의 재생 속도를 바꿔서 낸다.
 */
export const SAMPLE_FILES = [
  'A1', 'C2', 'Ds2', 'Fs2', 'A2', 'C3', 'Ds3', 'Fs3', 'A3', 'C4', 'Ds4',
  'Fs4', 'A4', 'C5', 'Ds5', 'Fs5', 'A5', 'C6', 'Ds6', 'Fs6', 'A6', 'C7',
] as const

/** 첫 샘플 A1 의 MIDI 번호 */
export const FIRST_SAMPLE_MIDI = 33
export const SAMPLE_STEP = 3

/** MIDI 번호 → 샘플 파일 이름 */
export function sampleMap(): Record<number, string> {
  const map: Record<number, string> = {}
  SAMPLE_FILES.forEach((name, i) => { map[FIRST_SAMPLE_MIDI + i * SAMPLE_STEP] = `${name}.mp3` })
  return map
}
