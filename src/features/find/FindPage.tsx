import { useMemo } from 'react'
import { Acc } from '../../components/Acc'
import { ChordFacts, ChordName, Lcd, NotesPanel, Spectrum } from '../../components/panels'
import { Stage, type StageMark } from '../../components/Stage'
import { strum } from '../../input/noteBus'
import { useShortcuts } from '../../lib/useShortcuts'
import { MAX_OCTAVE, MIN_OCTAVE } from '../../store/learn'
import { useFind } from '../../store/find'
import {
  ROOTS, chordName, chordTones, chordType, formatPitchName, identifyChord, midiOctave, pitchClass, solfege,
  type Chord, type PitchName, type VoicedNote,
} from '../../theory'
import { noteStrips, type Strip } from '../chordView'

const MIN_KEYS = 3
const pcOf = (midi: number) => ((midi % 12) + 12) % 12
/** 코드를 못 찾았을 때 검은 건반은 ♯ 이름으로 */
const PLAIN: PitchName[] = Array.from({ length: 12 }, (_, pc) => ROOTS.find((r) => pitchClass(r) === pc && r.acc >= 0)!)

/** 켜 둔 건반을 찾은 코드의 음이름으로 놓는다. 슬래시 코드면 맨 아래 음이 베이스 */
function placeKeys(chord: Chord, keys: number[]): VoicedNote[] {
  const tones = chordTones(chord)
  const rootPc = pitchClass(chord.root)
  return keys.map((midi, i) => {
    if (i === 0 && chord.bass) return { midi, name: chord.bass, tone: null, isRoot: false, isBass: true }
    const tone = tones.find((t) => pitchClass(t.name) === pcOf(midi))!
    return { midi, name: tone.name, tone, isRoot: pcOf(midi) === rootPc, isBass: false }
  })
}

/** 슬래시 코드가 어떤 경우인지 */
function shape(chord: Chord): string {
  if (!chord.bass) return '근음이 맨 아래'
  const inChord = chordTones(chord).some((t) => pitchClass(t.name) === pitchClass(chord.bass!))
  return inChord ? '자리바꿈(전위)' : '베이스를 따로 둔 코드'
}

export default function FindPage() {
  const { keys, pick, baseOctave, toggle, clear, setPick, shiftOctave } = useFind()
  const found = useMemo(() => (keys.length >= MIN_KEYS ? identifyChord(keys) : []), [keys])
  const chord: Chord | undefined = found[Math.min(pick, found.length - 1)]
  const voiced = useMemo(() => (chord ? placeKeys(chord, keys) : null), [chord, keys])
  const animKey = `${keys.join(',')}|${chord ? chordName(chord) : ''}`

  const plain = (midi: number) => PLAIN[pcOf(midi)]
  const marks: StageMark[] = voiced
    ? voiced.map((n, order) => ({
      midi: n.midi, en: formatPitchName(n.name), ko: solfege(n.name), kind: n.isBass ? 'bass' : n.isRoot ? 'root' : 'tone', order,
    }))
    : keys.map((midi, order) => ({ midi, en: formatPitchName(plain(midi)), ko: solfege(plain(midi)), kind: 'tone', order }))

  const strips: Strip[] = chord && voiced
    ? noteStrips(chord, voiced)
    : keys.map((midi) => ({ key: `k${midi}`, deg: '', en: formatPitchName(plain(midi)), ko: solfege(plain(midi)), iv: '', kind: 'tone', midi }))

  const play = () => strum(keys)
  useShortcuts({ space: play, escape: clear })

  const status = keys.length < MIN_KEYS
    ? { cls: '', text: `건반을 ${MIN_KEYS}개 이상 누르세요. 지금 ${keys.length}개` }
    : !chord
      ? { cls: 'no', text: '이 음들로 된 코드는 없습니다' }
      : null

  return (
    <>
      <main className="main">
        <section className="panel">
          <h2>같은 음으로 된 이름{found.length > 0 && <span className="side">{found.length}개</span>}</h2>
          {found.length > 0 ? (
            <div className="finds">
              {found.map((c, i) => (
                <button key={chordName(c)} type="button" className="find-btn" aria-pressed={c === chord} onClick={() => setPick(i)}>
                  <b><Acc text={chordName(c)} /></b>
                  <span>{chordType(c.type).ko}</span>
                  <small>{shape(c)}</small>
                </button>
              ))}
            </div>
          ) : (
            <p className="find-empty">건반을 누르면 켜지고, 다시 누르면 꺼집니다. 켜 둔 음으로 된 코드를 찾아 여기에 보여 줍니다.</p>
          )}
        </section>

        <section className="panel">
          <Lcd aside={<Spectrum />}>
            {chord ? (
              <>
                <ChordName chord={chord} />
                <ChordFacts chord={chord} />
              </>
            ) : (
              <>
                <div className={`lcd-name find-none${status?.cls === 'no' ? ' no' : ''}`} key={status?.cls}>{status?.cls === 'no' ? '없음' : '?'}</div>
                <div className={`verdict lcd-row ${status?.cls ?? ''}`} role="status">{status?.text}</div>
              </>
            )}
          </Lcd>
          <div className="ctl">
            <button className="btn" type="button" disabled={!keys.length} onClick={clear}>모두 끄기</button>
            <button className="btn go push" type="button" disabled={!keys.length} onClick={play}>소리 듣기</button>
          </div>
        </section>

        <section className="panel">
          <h2>{chord ? '구성음' : '누른 음'}</h2>
          <NotesPanel strips={strips} animKey={animKey} />
        </section>
      </main>

      <section className="tray" aria-label="켜 둔 건반">
        <h2>켜 둔 건반</h2>
        {keys.length ? (
          <ul className="chips">
            {keys.map((midi) => {
              const name = voiced?.find((n) => n.midi === midi)?.name ?? plain(midi)
              return (
                <li key={midi} className="chip" onClick={() => toggle(midi)}>
                  <Acc text={formatPitchName(name)} /><span className="chip-n">{midiOctave(midi)} · <Acc text={solfege(name)} /></span>
                  <button type="button" className="del" aria-label={`${formatPitchName(name)}${midiOctave(midi)} 끄기`} onClick={(e) => { e.stopPropagation(); toggle(midi) }}>×</button>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="tray-empty">아래 건반을 눌러 음을 켜세요</div>
        )}
      </section>

      <Stage
        baseOctave={baseOctave} marks={marks} animKey={animKey} onPress={toggle}
        onOctave={shiftOctave} canShift={[baseOctave > MIN_OCTAVE, baseOctave < MAX_OCTAVE]}
      />
    </>
  )
}
