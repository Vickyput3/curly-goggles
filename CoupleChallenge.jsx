import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Flame, Pause, Play, RefreshCw, RotateCcw, Shuffle, Sparkles, Timer } from 'lucide-react'
import { CHALLENGE_CATEGORIES, CHALLENGES } from '../data/content'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import { useSyncedGame, uid } from '../room/useSyncedGame'
import GameShell from '../components/GameShell'
import NeonButton from '../components/NeonButton'
import PlayerAvatar from '../components/PlayerAvatar'

const THEME = {
  Funny: { accent: '#6cd4ff', border: 'rgba(108,212,255,0.45)', glow: 'rgba(108,212,255,0.22)' },
  Romantic: { accent: '#ff9ec5', border: 'rgba(255,126,182,0.45)', glow: 'rgba(255,126,182,0.22)' },
  Creative: { accent: '#b58cff', border: 'rgba(155,107,255,0.48)', glow: 'rgba(155,107,255,0.24)' },
  Speed: { accent: '#ffd58a', border: 'rgba(255,213,138,0.48)', glow: 'rgba(255,213,138,0.22)' },
}

const INITIAL = {
  category: 'All',
  challenge: null,
  used: [],
  duration: 30,
  remaining: 30,
  running: false,
  startedAt: 0,
  turn: 0,
  completed: false,
  streak: 0,
  event: null,
}

function reducer(state, action) {
  switch (action.type) {
    case 'CATEGORY':
      return { ...state, category: action.category }
    case 'DURATION':
      return { ...state, duration: action.duration, remaining: action.duration, running: false }
    case 'DRAW':
      return {
        ...state,
        challenge: action.challenge,
        used: action.used,
        duration: action.duration,
        remaining: action.duration,
        running: false,
        completed: false,
        event: { id: action.eventId, type: 'draw' },
      }
    case 'START':
      return { ...state, running: true, startedAt: action.startedAt, remaining: state.duration }
    case 'PAUSE':
      return { ...state, running: false, remaining: action.remaining }
    case 'RESET':
      return { ...state, running: false, remaining: state.duration }
    case 'TIME_UP':
      return { ...state, running: false, remaining: 0, event: { id: action.eventId, type: 'timeup' } }
    case 'COMPLETE':
      return {
        ...state,
        completed: true,
        running: false,
        streak: state.streak + 1,
        turn: 1 - state.turn,
        event: { id: action.eventId, type: 'complete', player: state.turn },
      }
    case 'SWITCH':
      return { ...state, turn: 1 - state.turn }
    default:
      return state
  }
}

export default function CoupleChallenge() {
  const { players, scores, addScore, play, notify, celebrate } = useApp()
  const { isRoom, role, localIndex } = useRoom()
  const [state, dispatch] = useSyncedGame('challenge', INITIAL, reducer)
  const { category, challenge, used, duration, remaining, running, startedAt, turn, completed, streak, event } = state
  const [now, setNow] = useState(() => Date.now())
  const lastEvent = useRef(null)
  const lastTick = useRef(-1)
  const lastTimeUp = useRef(0)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 300)
    return () => window.clearInterval(id)
  }, [])

  const timeLeft = running
    ? Math.max(0, Math.ceil(duration - (now - startedAt) / 1000))
    : Math.ceil(remaining ?? duration)

  useEffect(() => {
    if (!event || event.id === lastEvent.current) return
    lastEvent.current = event.id
    if (event.type === 'draw') {
      play('flip')
      window.setTimeout(() => play('challenge'), 140)
    } else if (event.type === 'complete') {
      if (!isRoom || role === 'host') addScore('challenges', event.player, 1)
      play('complete')
      celebrate()
      notify(`${players[event.player].name} completed the challenge! 💖`, '🏆')
    } else if (event.type === 'timeup') {
      play('challenge')
      notify('Time’s up! Did you pull it off? 💥', '⏰')
    }
  }, [event, play, celebrate, notify, addScore, players, isRoom, role])

  useEffect(() => {
    if (!running || timeLeft <= 0) return
    if (timeLeft <= 5 && timeLeft !== lastTick.current) {
      lastTick.current = timeLeft
      play('tick')
    }
    if (timeLeft === 0 && lastTimeUp.current !== startedAt) {
      lastTimeUp.current = startedAt
      if (!isRoom || role === 'host') dispatch({ type: 'TIME_UP', eventId: uid() })
      else {
        play('challenge')
        notify('Time’s up! Did you pull it off? 💥', '⏰')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, timeLeft, startedAt])

  const available = (cat = category, usedIds = used) =>
    CHALLENGES.map((c, i) => ({ ...c, id: `ch-${i}` }))
      .filter((c) => (cat === 'All' || c.category === cat) && !usedIds.includes(c.id))

  const drawChallenge = (cat = category) => {
    let pool = available(cat)
    let nextUsed = used
    if (!pool.length) {
      nextUsed = []
      pool = available(cat, [])
      notify('Challenge deck reshuffled! 🔄', '🔄')
    }
    if (!pool.length) return
    const pick = pool[Math.floor(Math.random() * pool.length)]
    dispatch({
      type: 'DRAW',
      challenge: pick,
      used: [...nextUsed, pick.id],
      duration: pick.duration,
      eventId: uid(),
    })
  }

  const toggleTimer = () => {
    if (!challenge) return
    play('click')
    if (running) {
      dispatch({ type: 'PAUSE', remaining: Math.max(0, Math.ceil(duration - (Date.now() - startedAt) / 1000)) })
    } else {
      if (timeLeft === 0) dispatch({ type: 'RESET' })
      // Dispatch RESET synchronously before START when restarting from zero
      dispatch({ type: 'START', startedAt: Date.now() })
    }
  }

  const resetTimer = () => {
    dispatch({ type: 'RESET' })
    play('click')
  }

  const markComplete = () => {
    if (!challenge || completed) return
    dispatch({ type: 'COMPLETE', eventId: uid() })
  }

  const theme = challenge ? THEME[challenge.category] : THEME.Romantic
  const radius = 46
  const circ = 2 * Math.PI * radius
  const pct = duration > 0 ? timeLeft / duration : 0

  return (
    <GameShell
      icon="⏱️"
      title="Couple Challenge"
      subtitle="Pick a mission, beat the clock, collect points"
      right={
        <div className="couple-pill">
          <Flame size={15} color="#ffd58a" />
          <span>{streak} completed · {scores.challenges[0] + scores.challenges[1]} points</span>
        </div>
      }
    >
      <div className="chip-row" style={{ marginBottom: 14 }}>
        {CHALLENGE_CATEGORIES.map((c) => (
          <button
            key={c}
            className={`chip ${category === c ? 'active' : ''}`}
            onClick={() => { dispatch({ type: 'CATEGORY', category: c }); play('click') }}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="action-row" style={{ marginBottom: 8 }}>
        <span style={{ fontSize: '0.82rem', color: 'var(--muted)', fontWeight: 700 }}>Timer:</span>
        {[20, 30, 40, 60].map((d) => (
          <button key={d} className={`chip ${duration === d ? 'active violet-chip' : ''}`} onClick={() => dispatch({ type: 'DURATION', duration: d })}>
            {d}s
          </button>
        ))}
      </div>

      <div className="reveal-stage">
        <AnimatePresence mode="wait">
          {!challenge ? (
            <motion.div
              key="empty"
              className="reveal-back"
              initial={{ opacity: 0, rotateY: -90 }}
              animate={{ opacity: 1, rotateY: 0 }}
              exit={{ opacity: 0, rotateY: 90 }}
            >
              <span className="big-heart">🎲</span>
              <span>Draw a challenge to begin</span>
              <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Funny · Romantic · Creative · Speed</span>
            </motion.div>
          ) : (
            <motion.div
              key={challenge.id}
              className="reveal-card"
              style={{ '--reveal-accent': theme.accent, '--reveal-border': theme.border, '--reveal-glow': theme.glow }}
              initial={{ opacity: 0, rotateY: -90, scale: 0.94 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: 90, scale: 0.94 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="reveal-kicker">{challenge.category.toUpperCase()} CHALLENGE</div>
              <p className="reveal-text">{challenge.text}</p>

              <div className={`timer-ring ${timeLeft <= 6 && running ? 'urgent' : ''}`} style={{ marginTop: 26 }}>
                <svg width="108" height="108" viewBox="0 0 108 108">
                  <circle cx="54" cy="54" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
                  <circle
                    className="progress"
                    cx="54"
                    cy="54"
                    r={radius}
                    fill="none"
                    stroke={theme.accent}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={circ * (1 - pct)}
                    style={{ transition: 'stroke-dashoffset 0.35s linear' }}
                  />
                </svg>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 700 }}>{timeLeft}s</span>
              </div>

              {completed && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  style={{ marginTop: 14, color: 'var(--green)', fontWeight: 800, letterSpacing: '0.08em' }}
                >
                  ✨ COMPLETED! +1 POINT ✨
                </motion.div>
              )}
              <div className="reveal-footer">
                <PlayerAvatar avatar={players[turn].avatar} size="sm" />
                <span>Led by {players[turn].name}{isRoom && turn === localIndex ? ' (you)' : ''}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="action-row">
        <NeonButton variant="primary" onClick={() => drawChallenge()}>
          <Shuffle size={16} /> {challenge ? 'New Challenge' : 'Draw Challenge'}
        </NeonButton>
        {challenge && (
          <>
            <NeonButton variant="violet" onClick={toggleTimer}>
              {running ? <Pause size={16} /> : <Play size={16} />}
              {running ? 'Pause' : timeLeft === 0 ? 'Restart Timer' : 'Start Timer'}
            </NeonButton>
            <NeonButton variant="ghost" onClick={resetTimer}>
              <RotateCcw size={15} /> Reset
            </NeonButton>
            <NeonButton variant="pink" disabled={completed} onClick={markComplete}>
              <Check size={16} /> Mark Complete
            </NeonButton>
            <NeonButton variant="ghost" onClick={() => { dispatch({ type: 'SWITCH' }); play('click') }}>
              <RefreshCw size={15} /> Switch Leader
            </NeonButton>
          </>
        )}
      </div>

      {!challenge && (
        <div style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '0.86rem', marginTop: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
          <Timer size={15} /> Complete challenges together to build your streak. All tasks are playful & consensual.
          <Sparkles size={14} />
        </div>
      )}
    </GameShell>
  )
}
