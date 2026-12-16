import { useRef, useState } from 'react'
import { parseSongFile } from '../../song/file'
import { useActiveSong, useSongs } from '../../store/songs'
import { SongEditor } from './SongEditor'
import { SongPlay } from './SongPlay'

/** 노래 따라 치기: 가사와 마디별 코드가 빠르기에 맞춰 흐른다. */
export default function SongPage() {
  const song = useActiveSong()
  const [editing, setEditing] = useState(false)
  if (!song) return <NoSongs onCreate={() => { useSongs.getState().createSong(); setEditing(true) }} />
  return editing
    ? <SongEditor song={song} onDone={() => setEditing(false)} />
    : <SongPlay key={song.id} song={song} onEdit={() => setEditing(true)} />
}

function NoSongs({ onCreate }: { onCreate: () => void }) {
  const picker = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const importFile = async (file: File | undefined) => {
    if (!file) return
    const songs = parseSongFile(await file.text())
    if (songs) useSongs.getState().addSongs(songs)
    else setMsg('Harmonia 에서 내보낸 곡 파일이 아닙니다.')
  }
  return (
    <main className="hero">
      <h2>아직 곡이 없습니다</h2>
      <p>가사를 붙여 넣고 줄마다 코드를 적으면, 빠르기에 맞춰 흐르는 악보를 보며 따라 칠 수 있습니다. 넣은 가사는 이 브라우저에만 저장됩니다.</p>
      <div className="form-row" style={{ justifyContent: 'center' }}>
        <button className="btn go" type="button" onClick={onCreate}>새 곡 만들기</button>
        <button className="btn" type="button" onClick={() => picker.current?.click()}>파일 불러오기</button>
        <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(e) => void importFile(e.target.files?.[0])} />
      </div>
      {msg && <p className="note-line bad" role="alert">{msg}</p>}
    </main>
  )
}
