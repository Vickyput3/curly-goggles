import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { RoomEngine, generateRoomCode, normalizeCode } from './roomEngine'

const RoomContext = createContext(null)

const INITIAL_ROOM = { status: 'solo', role: 'solo', code: '', error: null, partner: null }

export const INITIAL_MUSIC = {
  queue: [],
  index: -1,
  playing: false,
  startedAt: 0,
  offsetMs: 0,
  updatedAt: 0,
}

export function musicReducer(state, action) {
  const now = Date.now()
  switch (action.type) {
    case 'ADD': {
      const queue = [...state.queue, action.track]
      return {
        ...state,
        queue,
        index: state.index < 0 ? 0 : state.index,
        updatedAt: now,
      }
    }
    case 'PLAY_AT': {
      if (!state.queue.length) return state
      const index = typeof action.index === 'number' ? Math.max(0, Math.min(state.queue.length - 1, action.index)) : Math.max(0, state.index)
      return {
        ...state,
        index,
        playing: true,
        startedAt: action.startedAt || now,
        offsetMs: action.offsetMs || 0,
        updatedAt: now,
      }
    }
    case 'PAUSE': {
      const elapsed = state.playing ? Math.max(0, now - state.startedAt + (state.offsetMs || 0)) : (state.offsetMs || 0)
      return { ...state, playing: false, offsetMs: elapsed, updatedAt: now }
    }
    case 'NEXT': {
      if (!state.queue.length) return state
      const index = (Math.max(0, state.index) + 1) % state.queue.length
      return { ...state, index, playing: true, startedAt: now, offsetMs: 0, updatedAt: now }
    }
    case 'PREV': {
      if (!state.queue.length) return state
      const index = (Math.max(0, state.index) - 1 + state.queue.length) % state.queue.length
      return { ...state, index, playing: true, startedAt: now, offsetMs: 0, updatedAt: now }
    }
    case 'REMOVE': {
      const queue = state.queue.filter((_, i) => i !== action.index)
      let index = state.index
      if (action.index < state.index) index -= 1
      else if (action.index === state.index) index = Math.min(index, queue.length - 1)
      return { ...state, queue, index, updatedAt: now }
    }
    case 'CLEAR':
      return { ...INITIAL_MUSIC, updatedAt: now }
    case 'SYNC':
      return action.music || state
    default:
      return state
  }
}

export function RoomProvider({ children }) {
  const app = useApp()
  const appRef = useRef(app)
  appRef.current = app

  const engineRef = useRef(null)
  const [room, setRoom] = useState(INITIAL_ROOM)
  const roomRef = useRef(room)
  roomRef.current = room

  const listenersRef = useRef(new Set())
  const [music, setMusic] = useState(INITIAL_MUSIC)
  const musicRef = useRef(music)
  musicRef.current = music
  // localNow - partnerNow, so remote timestamps can be converted to this phone's clock.
  const [clockOffset, setClockOffset] = useState(0)
  const clockOffsetRef = useRef(0)
  clockOffsetRef.current = clockOffset

  const send = useCallback((payload) => engineRef.current?.send(payload) ?? false, [])

  const subscribe = useCallback((fn) => {
    listenersRef.current.add(fn)
    return () => listenersRef.current.delete(fn)
  }, [])

  const emit = useCallback((payload) => {
    listenersRef.current.forEach((fn) => fn(payload))
  }, [])

  const musicDispatch = useCallback((action, fromRemote = false) => {
    const next = musicReducer(musicRef.current, action)
    musicRef.current = next
    setMusic(next)
    if (!fromRemote) send({ kind: 'music:action', action, sentAt: Date.now() })
    if (roomRef.current.status === 'connected' && roomRef.current.role === 'host' && action.type !== 'SYNC') {
      send({ kind: 'music:sync', music: next, sentAt: Date.now() })
    }
  }, [send])

  // Register outbound hooks in AppContext so existing game actions sync automatically.
  useEffect(() => {
    app.setRoomHooks({
      nav: (view, gameId) => {
        if (roomRef.current.status === 'connected') send({ kind: 'nav', view, gameId })
      },
      score: (bucket, index, amount) => {
        if (roomRef.current.status === 'connected') send({ kind: 'score', bucket, index, amount })
      },
      player: (index, patch) => {
        if (roomRef.current.status !== 'connected') {
          if (index === 0 && engineRef.current) {
            engineRef.current.profile = { ...(engineRef.current.profile || {}), ...patch }
          }
          return
        }
        const localSlot = roomRef.current.role === 'host' ? 0 : 1
        if (index === localSlot) send({ kind: 'profile', profile: patch })
      },
    })
    return () => app.setRoomHooks(null)
  }, [app.setRoomHooks, send])

  useEffect(() => {
    const engine = new RoomEngine()
    engineRef.current = engine

    const offStatus = engine.onStatus((next) => {
      setRoom((prev) => ({ ...prev, ...next }))
      if (next.status === 'connected') {
        const isHost = next.role === 'host'
        appRef.current.updatePlayer(isHost ? 1 : 0, engine.profile || {}, true)
        appRef.current.notify('Connected with your partner! ❤️', '💞')
        if (isHost) send({ kind: 'music:sync', music: musicRef.current, sentAt: Date.now() })
        appRef.current.navigate('dashboard', null, true)
      } else if (next.error) {
        appRef.current.notify(next.error, '⚠️')
      }
    })

    const offMsg = engine.onMessage((msg) => {
      if (!msg || typeof msg !== 'object') return
      if (msg.kind === 'hello' || msg.kind === 'profile') {
        if (msg.profile) {
          const isHost = roomRef.current.role === 'host'
          appRef.current.updatePlayer(isHost ? 1 : 0, msg.profile, true)
          setRoom((prev) => ({ ...prev, partner: msg.profile }))
        }
      } else if (msg.kind === 'nav') {
        appRef.current.navigate(msg.view, msg.gameId, true)
      } else if (msg.kind === 'score') {
        appRef.current.addScore(msg.bucket, msg.index, msg.amount, true)
      } else if (msg.kind === 'music:action') {
        if (roomRef.current.role === 'host' && msg.sentAt) {
          const offset = Date.now() - msg.sentAt
          clockOffsetRef.current = offset
          setClockOffset(offset)
          const action = msg.action.startedAt
            ? { ...msg.action, startedAt: msg.action.startedAt + offset }
            : msg.action
          musicDispatch(action, true)
        } else {
          musicDispatch(msg.action, true)
        }
      } else if (msg.kind === 'music:sync') {
        if (roomRef.current.role !== 'host') {
          if (msg.sentAt) {
            const offset = Date.now() - msg.sentAt
            clockOffsetRef.current = offset
            setClockOffset(offset)
          }
          musicDispatch({ type: 'SYNC', music: msg.music }, true)
        }
      } else {
        emit(msg)
      }
    })

    return () => {
      offStatus()
      offMsg()
      engine.destroy()
      engineRef.current = null
    }
  }, [emit, musicDispatch, send])

  const createRoom = useCallback(() => {
    const code = generateRoomCode()
    engineRef.current?.host(code, appRef.current.players[0])
    appRef.current.play('click')
    return code
  }, [])

  const joinRoom = useCallback((rawCode) => {
    const code = normalizeCode(rawCode)
    if (code.length !== 6) {
      appRef.current.notify('Enter the 6-character room code.', '⚠️')
      return false
    }
    engineRef.current?.join(code, appRef.current.players[0])
    appRef.current.play('click')
    return true
  }, [])

  const leaveRoom = useCallback(() => {
    engineRef.current?.leave()
    setRoom(INITIAL_ROOM)
    setMusic(INITIAL_MUSIC)
    musicRef.current = INITIAL_MUSIC
    clockOffsetRef.current = 0
    setClockOffset(0)
    appRef.current.play('click')
    appRef.current.notify('Left the private room.', '👋')
  }, [])

  const isConnected = room.status === 'connected'
  const value = useMemo(() => ({
    ...room,
    isConnected,
    isRoom: room.role !== 'solo',
    localIndex: room.role === 'guest' ? 1 : 0,
    roomPlayers: [app.players[0], room.partner || app.players[1]],
    send,
    subscribe,
    createRoom,
    joinRoom,
    leaveRoom,
    music,
    musicDispatch,
    clockOffset,
  }), [room, isConnected, app.players, send, subscribe, createRoom, joinRoom, leaveRoom, music, musicDispatch, clockOffset])

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>
}

export function useRoom() {
  const ctx = useContext(RoomContext)
  if (!ctx) throw new Error('useRoom must be used inside RoomProvider')
  return ctx
}
