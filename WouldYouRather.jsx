import React, { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Heart, Lock, Sparkles } from 'lucide-react'
import { WYR_PROMPTS } from '../data/content'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import { useSyncedGame, uid } from '../room/useSyncedGame'
import GameShell from '../components/GameShell'
import NeonButton from '../components/NeonButton'
import PlayerAvatar from '../components/PlayerAvatar'

const shuffled = () => WYR_PROMPTS.map((_, i) => i).sort(() => Math.random() - 0.5)
const INITIAL = () => ({ order: shuffled(), cursor: 0, phase: 'p1', picks: [null, null], rounds: 1, event: null })

function reducer(state, action) {
  switch (action.type) {
    case 'CHOOSE': {
      const selector = state.phase === 'p1' ? 0 : 1
      const picks = [...state.picks]
      picks[selector] = action.choice
      if (state.phase === 'p1') {
        return { ...state, picks, phase: 'p2', event: { id: action.eventId, type: 'lock' } }
      }
      return {
        ...state,
        picks,
        phase: 'reveal',
        event: { id: action.eventId, type: 'reveal', match: picks[0] === picks[1] },
      }
    }
    case 'NEXT': {
      const wrapped = (state.cursor + 1) % state.order.length
      return {
        ...state,
        cursor: wrapped === 0 && action.order ? 0 : state.cursor + 1,
        order: wrapped === 0 && action.order ? action.order : state.order,
        rounds: state.rounds + 1,
        picks: [null, null],
        phase: 'p1',
        event: null,
      }
    }
    default:
      return state
  }
}

export default function WouldYouRather() {
  const { players, scores, addScore, play, notify, celebrate } = useApp()
  const { isRoom, role, localIndex } = useRoom()
  const [state, dispatch] = useSyncedGame('wyr', INITIAL, reducer)
  const { order, cursor, phase, picks, rounds, event } = state
  const lastEvent = useRef(null)

  useEffect(() => {
    if (!event || event.id === lastEvent.current) return
    lastEvent.current = event.id
    if (event.type === 'lock') {
      play('click')
      notify(`${players[0].name} locked in a choice — ${players[1].name} goes next! 🔒`, '🔒')
    } else if (event.type === 'reveal') {
      if (!isRoom || role === 'host') addScore('wyrMatches', 0, event.match ? 1 : 0)
      if (event.match) {
        play('win')
        celebrate()
        notify('You picked the same! Soulmate energy 💞', '💞')
      } else {
        play('reveal')
        notify('Different choices — that makes it interesting! 😄', '✨')
      }
    }
  }, [event, play, celebrate, notify, addScore, players, isRoom, role])

  const prompt = WYR_PROMPTS[order[cursor % order.length]]
  const selector = phase === 'p1' ? 0 : 1
  const waitingForPartner = isRoom && selector !== localIndex && phase !== 'reveal'

  const choose = (choice) => {
    if (phase === 'reveal' || waitingForPartner) return
    dispatch({ type: 'CHOOSE', choice, eventId: uid() })
  }

  const nextRound = () => {
    play('click')
    const reshuffle = (cursor + 1) % order.length === 0
    dispatch({ type: 'NEXT', order: reshuffle ? shuffled() : null })
    if (reshuffle) notify('Fresh deck of questions shuffled!', '🔄')
  }

  const optionBadges = (i) => (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {phase === 'reveal' ? (
        <>
          {picks[0] === i && (
            <span className="wyr-choice-badge" style={{ border: '1px solid var(--pink)' }}>
              <PlayerAvatar avatar={players[0].avatar} size="sm" /> {players[0].name}
            </span>
          )}
          {picks[1] === i && (
            <span className="wyr-choice-badge" style={{ border: '1px solid var(--violet)' }}>
              <PlayerAvatar avatar={players[1].avatar} size="sm" /> {players[1].name}
            </span>
          )}
        </>
      ) : phase === 'p2' && selector === 1 && i === picks[0] ? (
        <span className="wyr-choice-badge" style={{ opacity: 0.6 }}>
          <Lock size={12} /> {players[0].name} chose secretly
        </span>
      ) : null}
    </div>
  )

  const match = phase === 'reveal' && picks[0] === picks[1]

  return (
    <GameShell
      icon="⚖️"
      title="Would You Rather?"
      subtitle="Two choices · Two secret picks · One cute reveal"
      right={
        <div className="couple-pill">
          <Heart size={14} color="#ff7eb6" fill="#ff7eb6" />
          <span>{scores.wyrMatches} match{scores.wyrMatches === 1 ? '' : 'es'} so far</span>
        </div>
      }
    >
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <span className="eyebrow">Round {rounds} · {phase === 'reveal' ? 'Reveal' : `${players[selector].name}'s Pick`}</span>
        <AnimatePresence mode="wait">
          <motion.h2
            key={cursor}
            className="wyr-question"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.25 }}
          >
            {prompt.question}
          </motion.h2>
        </AnimatePresence>
      </div>

      <div className="wyr-grid">
        {[prompt.a, prompt.b].map((text, i) => {
          const chosen = phase === 'reveal' && (picks[0] === i || picks[1] === i)
          return (
            <motion.button
              key={`${cursor}-${i}`}
              className={`glass wyr-option ${i === 1 ? 'b' : ''} ${chosen ? 'selected' : ''}`}
              whileHover={phase !== 'reveal' && !waitingForPartner ? { y: -6 } : undefined}
              whileTap={phase !== 'reveal' && !waitingForPartner ? { scale: 0.98 } : undefined}
              disabled={phase === 'reveal' || waitingForPartner}
              onClick={() => choose(i)}
            >
              <div>
                <div className="wyr-option-label">OPTION {i === 0 ? 'A' : 'B'}</div>
                <div className="wyr-option-text" style={{ marginTop: 10 }}>{text}</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8 }}>
                {optionBadges(i)}
                {chosen && <Check size={18} color={i === 0 ? 'var(--pink)' : 'var(--violet)'} />}
              </div>
            </motion.button>
          )
        })}
      </div>

      <AnimatePresence>
        {phase === 'reveal' && (
          <motion.div
            className="glass-soft wyr-result"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 600 }}>
              {match ? 'You chose the same! 💞' : 'Opposites attract! ✨'}
            </div>
            <p style={{ color: 'var(--text-dim)', margin: '6px 0 0', fontSize: '0.9rem' }}>
              {players[0].name}: <strong>{picks[0] === 0 ? prompt.a : prompt.b}</strong>
              <br />
              {players[1].name}: <strong>{picks[1] === 0 ? prompt.a : prompt.b}</strong>
            </p>
            <div className="match-meter">
              <motion.div
                className="match-meter-fill"
                initial={{ width: 0 }}
                animate={{ width: match ? '100%' : '55%' }}
                transition={{ type: 'spring', stiffness: 80, damping: 16 }}
              />
            </div>
            <div style={{ marginTop: 18 }}>
              <NeonButton variant="primary" onClick={nextRound}>
                Next Question <ArrowRight size={17} />
              </NeonButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {phase !== 'reveal' && (
        <div style={{ textAlign: 'center', marginTop: 18, color: 'var(--muted)', fontSize: '0.86rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <PlayerAvatar avatar={players[selector].avatar} size="sm" />
          <span>
            {waitingForPartner
              ? `Waiting for ${players[selector].name} to choose on their phone…`
              : phase === 'p1' ? 'Choose privately — your partner goes next' : 'No peeking at your partner’s locked pick!'}
          </span>
          {phase === 'p2' && <Sparkles size={14} />}
        </div>
      )}
    </GameShell>
  )
}
