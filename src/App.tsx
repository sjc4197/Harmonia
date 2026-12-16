import { useEffect } from 'react'
import { loadAudio, unlockAudio } from './audio/engine'
import { Header } from './components/Header'
import { Lights } from './components/Lights'
import LearnPage from './features/learn/LearnPage'
import ProgressionPage from './features/progression/ProgressionPage'
import QuizPage from './features/quiz/QuizPage'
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
      {route === 'progression' && <ProgressionPage />}
      {route === 'quiz' && <QuizPage />}
    </>
  )
}
