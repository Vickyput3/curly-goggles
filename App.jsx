import React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AppProvider, useApp } from './context/AppContext'
import { RoomProvider } from './room/RoomContext'
import AmbientBackground from './components/AmbientBackground'
import TopBar from './components/TopBar'
import MusicBar from './components/MusicBar'
import Confetti from './components/Confetti'
import HeartBurst from './components/HeartBurst'
import ToastStack from './components/ToastStack'
import Welcome from './views/Welcome'
import Dashboard from './views/Dashboard'
import RoomLobby from './views/RoomLobby'
import UnoGame from './game/UnoGame'
import TruthOrDare from './games/TruthOrDare'
import WouldYouRather from './games/WouldYouRather'
import KnowMe from './games/KnowMe'
import CoupleChallenge from './games/CoupleChallenge'

const GAME_COMPONENTS = {
  uno: UnoGame,
  truthDare: TruthOrDare,
  wyr: WouldYouRather,
  knowMe: KnowMe,
  challenge: CoupleChallenge,
}

function Router() {
  const { view, activeGame } = useApp()
  const Game = GAME_COMPONENTS[activeGame]

  let content
  if (view === 'welcome') content = <Welcome />
  else if (view === 'room') content = <RoomLobby />
  else if (view === 'game' && Game) content = <Game />
  else content = <Dashboard />

  const key = view === 'game' ? `game-${activeGame}` : view

  return (
    <div className="app-shell">
      <TopBar />
      <AnimatePresence mode="wait">
        <motion.main
          key={key}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.26, ease: 'easeOut' }}
        >
          {content}
        </motion.main>
      </AnimatePresence>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <RoomProvider>
        <AmbientBackground />
        <Router />
        <MusicBar />
        <Confetti />
        <HeartBurst />
        <ToastStack />
      </RoomProvider>
    </AppProvider>
  )
}
