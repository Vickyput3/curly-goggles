import { useCallback, useEffect, useRef, useState } from 'react'
import { useRoom } from './RoomContext'

const REPLACE = '__synced_replace'

function wrap(reducer) {
  return (state, action) =>
    action && action.type === REPLACE ? action.state : reducer(state, action)
}

/**
 * Shared game state for two-phone rooms.
 * - Solo mode: plain local reducer.
 * - Room mode: host is authoritative (broadcasts snapshots), guest applies
 *   the same actions optimistically and reconciles with host snapshots.
 */
export function useSyncedGame(gameId, initialState, reducer) {
  const { isRoom, isConnected, role, subscribe, send } = useRoom()
  const reducerRef = useRef(null)
  reducerRef.current = wrap(reducer)

  const [state, setState] = useState(() =>
    isRoom && role === 'guest'
      ? null
      : typeof initialState === 'function' ? initialState() : initialState
  )
  const stateRef = useRef(state)
  stateRef.current = state

  const [synced, setSynced] = useState(!isRoom || role !== 'guest')
  const syncedRef = useRef(synced)
  syncedRef.current = synced

  const apply = useCallback((next) => {
    stateRef.current = next
    setState(next)
  }, [])

  // Host publishes the current state on mount / connect.
  useEffect(() => {
    if (!isRoom || !isConnected || role !== 'host') return
    if (stateRef.current === null) {
      const initial = typeof initialState === 'function' ? initialState() : initialState
      apply(initial)
    }
    send({ kind: 'game:sync', gameId, state: stateRef.current })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRoom, isConnected, role, gameId, send, apply])

  // Guest asks the host for the current state on mount / connect.
  useEffect(() => {
    if (!isRoom || !isConnected || role !== 'guest') return
    send({ kind: 'game:request', gameId })
  }, [isRoom, isConnected, role, gameId, send])

  useEffect(() => subscribe((msg) => {
    if (!msg || msg.gameId !== gameId) return
    if (msg.kind === 'game:request' && role === 'host') {
      send({ kind: 'game:sync', gameId, state: stateRef.current })
    } else if (msg.kind === 'game:sync' && role === 'guest') {
      apply(msg.state)
      setSynced(true)
    } else if (msg.kind === 'game:action') {
      if (role === 'guest' && !syncedRef.current) return
      const next = reducerRef.current(stateRef.current, msg.action)
      apply(next)
      if (role === 'host' && isConnected) send({ kind: 'game:sync', gameId, state: next })
    }
  }), [subscribe, gameId, role, isConnected, send, apply])

  const dispatch = useCallback((action) => {
    if (isRoom && !syncedRef.current) return
    const next = reducerRef.current(stateRef.current, action)
    apply(next)
    if (isRoom && isConnected) {
      send({ kind: 'game:action', gameId, action })
      if (role === 'host') send({ kind: 'game:sync', gameId, state: next })
    }
  }, [isRoom, isConnected, role, send, gameId, apply])

  return [state, dispatch, synced]
}

export const replaceAction = (state) => ({ type: REPLACE, state })
export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
