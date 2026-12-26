import React, { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Heart, RefreshCw, Shuffle, Sparkles, Zap } from 'lucide-react'
import { DARES, TD_CATEGORIES, TRUTHS } from '../data/content'
import { useApp } from '../context/AppContext'
import { useSyncedGame, uid } from '../room/useSyncedGame'
import GameShell from '../components/GameShell'
import NeonButton from '../components/NeonButton'
import PlayerAvatar from '../components/PlayerAvatar'

const THEME = {
  truth: { accent: '#ff9ec5', border: 'rgba(255,126,182,0.45)', glow: 'rgba(255,126,182,0.22)' },
  dare: { accent: '#b58cff', border: 'rgba(155,107,255,0.48)', glow: 'rgba(155,107,255,0.24)' },
}

const INITIAL = { category: 'All', turn: 0, card: null, used: [], round: 0, completed: 0, event: null }

function reducer(state, action) {
  switch (action.type) {
    case 'CATEGORY':
      return { ...state, category: action.category }
    case 'DRAW':
      return {
        ...state,
        used: action.used,
        card: action.card,
        round: state.round + 1,
        event: { id: action.eventId, type: 'draw' },
      }
    case 'FINISH':
      return {
        ...state,
        card: null,
        completed: state.completed + 1,
        turn: 1 - state.turn,
        event: { id: action.eventId, type: 'finish', player: state.turn, mode: state.card?.mode },
      }
    case 'SWITCH':
      return { ...state, turn: 1 - state.turn }
    default:
      return state
  }
}

export default function TruthOrDare() {
  const { players, play, notify, celebrate } = useApp()
  const [state, dispatch] = useSyncedGame('truthDare', INITIAL, reducer)
  const { category, turn, card, used, round, completed, event } = state
  const lastEvent = useRef(null)

  useEffect(() => {
    if (!event || event.id === lastEvent.current) return
    lastEvent.current = event.id
    if (event.type === 'draw') {
      play('flip')
      window.setTimeout(() => play('reveal'), 120)
    } else if (event.type === 'finish') {
      play('complete')
      celebrate()
      notify(`${players[event.player].name} completed the ${event.mode}! 💖`, '💘')
    }
  }, [event, play, celebrate, notify, players])

  const poolFor = (mode, cat = category, usedIds = used) => {
    const source = mode === 'truth' ? TRUTHS : DARES
    return source.map((item, i) => ({ ...item, id: `${mode}-${i}` }))
      .filter((item) => (cat === 'All' || item.category === cat) && !usedIds.includes(item.id))
  }

  const draw = (mode) => {
    let available = poolFor(mode)
    let nextUsed = used
    if (!available.length) {
      nextUsed = used.filter((id) => !id.startsWith(mode))
      available = poolFor(mode, category, nextUsed)
    }
    if (!available.length) {
      notify('No prompts in this category — try All!', '✨')
      return
    }
    const pick = available[Math.floor(Math.random() * available.length)]
    dispatch({
      type: 'DRAW',
      card: { ...pick, mode },
      used: [...nextUsed, pick.id],
      eventId: uid(),
    })
  }

  const surprise = () => {
    const t = poolFor('truth').length
    const d = poolFor('dare').length
    draw(Math.random() < t / Math.max(1, t + d) ? 'truth' : 'dare')
  }

  const finish = () => dispatch({ type: 'FINISH', eventId: uid() })
  const theme = card ? THEME[card.mode] : THEME.truth

  return (
    <GameShell
      icon="💘"
      title="Truth or Dare"
      subtitle="Romantic, funny, deep & playfully spicy"
      right={
        <div className="couple-pill">
          <PlayerAvatar avatar={players[turn].avatar} size="sm" glow />
          <span>{players[turn].name}&apos;s turn to answer</span>
          <button
            className="btn-icon"
            style={{ width: 28, height: 28 }}
            title="Switch whose turn it is"
            aria-label="Switch player turn"
            onClick={() => { dispatch({ type: 'SWITCH' }); play('click') }}
          >
            <RefreshCw size={13} />
          </button>
        </div>
      }
    >
      <div className="chip-row" style={{ marginBottom: 18 }}>
        {TD_CATEGORIES.map((c) => (
          <button key={c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => { dispatch({ type: 'CATEGORY', category: c }); play('click') }}>
            {c}
          </button>
        ))}
      </div>

      <div className="reveal-stage">
        <AnimatePresence mode="wait">
          {!card ? (
            <motion.div
              key="back"
              className="reveal-back"
              initial={{ opacity: 0, rotateY: -90 }}
              animate={{ opacity: 1, rotateY: 0 }}
              exit={{ opacity: 0, rotateY: 90 }}
              transition={{ duration: 0.32 }}
            >
              <span className="big-heart">💌</span>
              <span>Pick Truth or Dare to reveal</span>
              <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                {round} card{round === 1 ? '' : 's'} played · {completed} completed
              </span>
            </motion.div>
          ) : (
            <motion.div
              key={card.id}
              className="reveal-card"
              style={{ '--reveal-accent': theme.accent, '--reveal-border': theme.border, '--reveal-glow': theme.glow }}
              initial={{ opacity: 0, rotateY: -90, scale: 0.94 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: 90, scale: 0.94 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="reveal-kicker">
                {card.mode === 'truth' ? '❤️ TRUTH' : '🔥 DARE'} · {card.category.toUpperCase()}
              </div>
              <p className="reveal-text">{card.text}</p>
              <div className="reveal-footer">
                <PlayerAvatar avatar={players[turn].avatar} size="sm" />
                <span>For {players[turn].name}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="action-row">
        <NeonButton variant="pink" onClick={() => draw('truth')}>
          <Heart size={17} /> Truth
        </NeonButton>
        <NeonButton variant="violet" onClick={() => draw('dare')}>
          <Zap size={17} /> Dare
        </NeonButton>
        <NeonButton variant="ghost" onClick={surprise}>
          <Shuffle size={16} /> Surprise Me
        </NeonButton>
        {card && (
          <>
            <NeonButton variant="primary" onClick={finish}>
              <Sparkles size={16} /> Done — Next Player
            </NeonButton>
            <NeonButton variant="ghost" onClick={() => draw(card.mode)}>
              Skip
            </NeonButton>
          </>
        )}
      </div>
    </GameShell>
  )
}
