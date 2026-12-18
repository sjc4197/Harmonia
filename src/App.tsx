import { useEffect } from 'react'
import { loadAudio, unlockAudio } from './audio/engine'
import { Header } from './components/Header'
import { Lights } from './components/Lights'
import LearnPage from './features/learn/LearnPage'
import ProgressionPage from './features/progression/ProgressionPage'
import QuizPage from './features/quiz/QuizPage'
import SongPage from './features/song/SongPage'
import FindPage from './features/find/FindPage'
import ImprovPage from './features/improv/ImprovPage'
import { useHashRoute } from './lib/useHashRoute'

export default function App() {
  const route = useHashRoute()

  useEffect(() => {
    void loadAudio()
    addEventListener('pointerdown', unlockAudio)
    addEventListener('keydown', unlockAudio)
    return () => {
      removeEventListener('pointerdown', unlockAudio)
      removeEventListener('keydown', unlockAudio)
    }
  }, [])

  return (
    <>
      <Lights />
      <Header route={route} />
      {route === 'learn' && <LearnPage />}
      {route === 'find' && <FindPage />}
      {route === 'progression' && <ProgressionPage />}
      {route === 'song' && <SongPage />}
      {route === 'improv' && <ImprovPage />}
      {route === 'quiz' && <QuizPage />}
    </>
  )
}
