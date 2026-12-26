import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { sound } from '../audio/soundEngine'

const STORAGE_KEY = 'playdate:state:v1'

const DEFAULT_STATE = {
  players: [
    { name: 'Player 1', avatar: '💗' },
    { name: 'Player 2', avatar: '💜' },
  ],
  settings: { musicEnabled: true, sfxEnabled: true, volume: 0.65 },
  scores: { uno: [0, 0], quiz: [0, 0], challenges: [0, 0], wyrMatches: 0 },
}

function loadStored() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_STATE
    const parsed = JSON.parse(raw)
    return {
      players: Array.isArray(parsed.players) && parsed.players.length === 2
        ? parsed.players.map((p, i) => ({
            name: typeof p?.name === 'string' && p.name.trim() ? p.name.slice(0, 18) : DEFAULT_STATE.players[i].name,
            avatar: typeof p?.avatar === 'string' ? p.avatar : DEFAULT_STATE.players[i].avatar,
          }))
        : DEFAULT_STATE.players,
      settings: {
        musicEnabled: typeof parsed.settings?.musicEnabled === 'boolean' ? parsed.settings.musicEnabled : true,
        sfxEnabled: typeof parsed.settings?.sfxEnabled === 'boolean' ? parsed.settings.sfxEnabled : true,
        volume: typeof parsed.settings?.volume === 'number' ? Math.max(0, Math.min(1, parsed.settings.volume)) : 0.65,
      },
      scores: {
        uno: Array.isArray(parsed.scores?.uno) && parsed.scores.uno.length === 2 ? parsed.scores.uno : [0, 0],
        quiz: Array.isArray(parsed.scores?.quiz) && parsed.scores.quiz.length === 2 ? parsed.scores.quiz : [0, 0],
        challenges: Array.isArray(parsed.scores?.challenges) && parsed.scores.challenges.length === 2 ? parsed.scores.challenges : [0, 0],
        wyrMatches: Number(parsed.scores?.wyrMatches) || 0,
      },
    }
  } catch {
    return DEFAULT_STATE
  }
}

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [data, setData] = useState(loadStored)
  const [view, setView] = useState('welcome')
  const [activeGame, setActiveGame] = useState(null)
  const [toasts, setToasts] = useState([])
  const [celebrateTick, setCelebrateTick] = useState(0)
  const roomHooks = useRef({})

  // Persist profile + preferences + scores
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // localStorage may be unavailable (private mode / quota) — keep running with local state
    }
    sound.setSettings(data.settings)
  }, [data])

  // Unlock Web Audio strictly after the first user gesture
  useEffect(() => {
    const unlock = () => {
      sound.unlock()
      sound.setSettings(data.settings)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  const play = useCallback((name) => sound.play(name), [])

  const notify = useCallback((text, icon = '✨') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev.slice(-2), { id, text, icon }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3200)
  }, [])

  const celebrate = useCallback(() => {
    setCelebrateTick((t) => t + 1)
  }, [])

  const setRoomHooks = useCallback((hooks) => {
    roomHooks.current = hooks || {}
  }, [])

  const updatePlayer = useCallback((index, patch, fromRoom = false) => {
    setData((prev) => {
      const players = prev.players.map((p, i) => (i === index ? { ...p, ...patch } : p))
      return { ...prev, players }
    })
    if (!fromRoom) roomHooks.current.player?.(index, patch)
  }, [])

  const updateSettings = useCallback((patch) => {
    sound.unlock()
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
  }, [])

  const addScore = useCallback((bucket, index, amount = 1, fromRoom = false) => {
    setData((prev) => {
      if (bucket === 'wyrMatches') {
        return { ...prev, scores: { ...prev.scores, wyrMatches: prev.scores.wyrMatches + amount } }
      }
      const current = Array.isArray(prev.scores[bucket]) ? prev.scores[bucket] : [0, 0]
      const next = [...current]
      next[index] = (next[index] || 0) + amount
      return { ...prev, scores: { ...prev.scores, [bucket]: next } }
    })
    if (!fromRoom) roomHooks.current.score?.(bucket, index, amount)
  }, [])

  const navigate = useCallback((nextView, gameId = null, fromRoom = false) => {
    sound.play('click')
    setView(nextView)
    setActiveGame(gameId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (!fromRoom) roomHooks.current.nav?.(nextView, gameId)
  }, [])

  const value = useMemo(() => ({
    ...data,
    view,
    activeGame,
    toasts,
    celebrateTick,
    updatePlayer,
    updateSettings,
    addScore,
    navigate,
    setRoomHooks,
    play,
    notify,
    celebrate,
  }), [data, view, activeGame, toasts, celebrateTick, updatePlayer, updateSettings, addScore, navigate, setRoomHooks, play, notify, celebrate])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
