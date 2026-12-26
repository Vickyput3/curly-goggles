import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeftRight,
  BookOpen,
  Eye,
  Heart,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import { useSyncedGame, uid } from '../room/useSyncedGame'
import NeonButton from '../components/NeonButton'
import PlayerAvatar from '../components/PlayerAvatar'
import Uno3D from './Uno3D'
import {
  callUno,
  COLOR_HEX,
  COLOR_LABEL,
  COLORS,
  createGame,
  drawFromDeck,
  hasPlayableCard,
  isWild,
  passTurn,
  playCard,
  validatePlay,
} from './unoLogic'

const DISCARD_TARGET = [1.12, 0.14, -0.38]
const DISCARD_ROT = [-1.16, 0, 0.06]

// Every random outcome (deal, reshuffle, draws) lives in the authoritative state;
// actions only carry deterministic inputs + the actor's local timestamp for card animation.
function unoReducer(state, action) {
  switch (action.type) {
    case 'DEAL':
      return { ...action.state, event: { id: action.eventId, type: 'deal' } }
    case 'PLAY': {
      const res = playCard(state, action.cardId, action.chosenColor, action.now)
      if (res.error) return state
      return {
        ...res.state,
        event: { id: action.eventId, type: 'play', events: res.events, card: res.playedCard, player: state.turn },
      }
    }
    case 'DRAW': {
      const res = drawFromDeck(state, action.now)
      if (res.error) return state
      return {
        ...res.state,
        event: { id: action.eventId, type: 'draw', reshuffled: res.reshuffled, playable: res.playable },
      }
    }
    case 'PASS':
      return { ...passTurn(state), event: { id: action.eventId, type: 'pass' } }
    case 'UNO':
      return { ...callUno(state, action.player), event: { id: action.eventId, type: 'uno', player: action.player } }
    default:
      return state
  }
}

class CanvasBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail?.()
  }
  render() {
    if (this.state.failed) {
      return (
        <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--text-dim)', padding: 24, textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: '2.4rem', marginBottom: 8 }}>🃏</div>
            <p style={{ margin: 0 }}>3D table unavailable on this device — use the 2D card hand below to play.</p>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function UnoGame() {
  const { players, scores, addScore, play, notify, celebrate, navigate } = useApp()
  const { isRoom, isConnected, role, localIndex } = useRoom()
  const [game, dispatch] = useSyncedGame('uno', () => createGame(), unoReducer)
  const [flying, setFlying] = useState(null)
  const [pendingWild, setPendingWild] = useState(null)
  const [revealed, setRevealed] = useState(() => !isRoom)
  const [showRules, setShowRules] = useState(false)
  const [show2D, setShow2D] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)
  const [winOverlay, setWinOverlay] = useState(false)
  const lastEvent = useRef(null)
  const lastTurn = useRef(0)
  const mounted = useRef(false)

  const viewPlayer = isRoom ? localIndex : game?.turn ?? 0
  const handRevealed = isRoom || revealed
  const myTurn = !!game && game.turn === viewPlayer
  const myHand = game ? game.hands[viewPlayer] : []
  const top = game ? game.discard[game.discard.length - 1] : null
  const hasPlayable = game ? hasPlayableCard(myHand, top, game.activeColor) : false
  const canDraw = handRevealed && myTurn && !!game && game.winner === null &&
    !game.pendingDraw && !hasPlayable && !flying && !pendingWild
  const unoEligible = myTurn && !!game && game.winner === null &&
    myHand.length <= 2 && !game.calledUno[viewPlayer]

  // Shuffle + deal sounds once on mount
  useEffect(() => {
    if (mounted.current) return
    mounted.current = true
    play('shuffle')
    const t = window.setTimeout(() => play('deal'), 220)
    return () => window.clearTimeout(t)
  }, [play])

  // Solo hot-seat privacy handoff whenever the active player changes
  useEffect(() => {
    if (!game || isRoom) return
    if (game.turn !== lastTurn.current) {
      lastTurn.current = game.turn
      if (game.winner === null) setRevealed(false)
    }
  }, [game?.turn, game?.winner, isRoom, game])

  const handleEvents = useCallback((events, winner, points) => {
    for (const ev of events) {
      if (ev.type === 'win') {
        play('win')
        celebrate()
        if (!isRoom || role === 'host') addScore('uno', winner, points)
        notify(`${players[winner].name} wins the round! +${points} points 🏆`, '🏆')
      } else if (ev.type === 'penalty') {
        play('wrong')
        notify(ev.text, '⚠️')
      } else if (ev.type === 'uno') {
        play('uno')
        notify(ev.text, '🔥')
      } else if (ev.type === 'turn') {
        play('turn')
      } else {
        notify(ev.text, '✨')
      }
    }
  }, [play, celebrate, addScore, notify, players, isRoom, role])

  // React to synced state events on both phones
  useEffect(() => {
    const ev = game?.event
    if (!ev || ev.id === lastEvent.current) return
    lastEvent.current = ev.id

    if (ev.type === 'deal') {
      setFlying(null)
      setPendingWild(null)
      setWinOverlay(false)
      lastTurn.current = 0
      if (isRoom) setRevealed(true)
      play('shuffle')
      const t = window.setTimeout(() => play('deal'), 200)
      notify('Fresh deck dealt — new round!', '🃏')
      return () => window.clearTimeout(t)
    }
    if (ev.type === 'play') {
      setPendingWild(null)
      setFlying({
        card: ev.card,
        fromPlayer: ev.player,
        to: DISCARD_TARGET,
        toRotation: DISCARD_ROT,
        duration: 520,
        flip: true,
      })
      play(isWild(ev.card) ? 'flip' : 'place')
      handleEvents(ev.events, game.winner, game.winPoints)
      if (game.winner !== null) {
        const t = window.setTimeout(() => setWinOverlay(true), 650)
        return () => window.clearTimeout(t)
      }
      return
    }
    if (ev.type === 'draw') {
      if (ev.reshuffled) {
        play('shuffle')
        notify('Draw pile reshuffled!', '🔄')
      } else {
        play('deal')
      }
      if (ev.playable) notify('You drew a playable card — play it or pass!', '✨')
      else notify('Drew a card — turn passes.', '🃏')
      return
    }
    if (ev.type === 'pass') play('turn')
    else if (ev.type === 'uno') {
      play('uno')
      notify(`${players[ev.player].name} called UNO! 💥`, '🔥')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.event?.id])

  const commitPlay = useCallback((card, chosenColor) => {
    dispatch({
      type: 'PLAY',
      cardId: card.id,
      chosenColor,
      now: performance.now(),
      eventId: uid(),
    })
  }, [dispatch])

  const handlePlayCard = useCallback((card) => {
    if (!handRevealed || !myTurn || !game || game.winner !== null || flying || pendingWild) return
    const error = validatePlay(game, card)
    if (error) {
      play('wrong')
      notify(error, '🚫')
      return
    }
    if (isWild(card)) {
      play('flip')
      setPendingWild(card)
      return
    }
    commitPlay(card, null)
  }, [handRevealed, myTurn, game, flying, pendingWild, play, notify, commitPlay])

  const handleDraw = useCallback(() => {
    if (!canDraw) return
    dispatch({ type: 'DRAW', now: performance.now(), eventId: uid() })
  }, [canDraw, dispatch])

  const handlePass = () => {
    dispatch({ type: 'PASS', eventId: uid() })
  }

  const handleUno = () => {
    if (!unoEligible) return
    dispatch({ type: 'UNO', player: viewPlayer, eventId: uid() })
  }

  const startNewRound = () => {
    dispatch({ type: 'DEAL', state: createGame(), eventId: uid() })
  }

  const resetScores = () => {
    addScore('uno', 0, -scores.uno[0])
    addScore('uno', 1, -scores.uno[1])
    play('click')
    notify('Match scores reset.', '✨')
  }

  const playable2D = (card) => myTurn && !!game && !validatePlay(game, card)

  if (!game) {
    return (
      <div className="page-wrap" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <div className="glass modal-card">
          <Loader2 size={30} className="spin gradient-text" style={{ margin: '0 auto 14px' }} />
          <h2 className="modal-title">Joining the UNO table…</h2>
          <p className="modal-sub">Waiting for {players[0].name} to deal the cards.</p>
        </div>
      </div>
    )
  }

  const currentName = players[game.turn].name
  const yourTurnText = myTurn ? 'Your turn' : `${currentName}'s turn`
  const flyingFrom = flying
    ? [0, 0.45, flying.fromPlayer === viewPlayer ? 2.25 : -2.35]
    : null

  return (
    <div className="page-wrap uno-layout">
      <div className="game-header">
        <div className="game-header-left">
          <div className="game-card-icon" style={{ '--card-accent': '#ff7eb6', '--card-icon-bg': 'rgba(255,126,182,0.16)' }}>
            <Layers size={24} />
          </div>
          <div>
            <h1 className="game-title">3D UNO</h1>
            <span className="section-subtitle" style={{ fontSize: '0.85rem' }}>
              {isRoom
                ? `Private room ${isConnected ? '· Live sync' : '· Reconnecting'} · 108 cards`
                : 'Hot-seat · 108 cards · Classic rules'}
            </span>
          </div>
        </div>
        <div className="action-row">
          <NeonButton variant="ghost" size="sm" onClick={() => setShowRules(true)}>
            <BookOpen size={15} /> Rules
          </NeonButton>
          <NeonButton variant="ghost" size="sm" onClick={startNewRound}>
            <RotateCcw size={15} /> New Round
          </NeonButton>
        </div>
      </div>

      <div className="uno-topbar">
        <div className="uno-turn-banner">
          <PlayerAvatar avatar={players[game.turn].avatar} size="sm" glow />
          <div className="turn-msg">
            <small>{game.winner !== null ? 'Round Winner' : isRoom ? (myTurn ? 'Current Turn' : 'Partner’s Turn') : 'Current Turn'}</small>
            <span>{game.winner !== null ? `${currentName} wins! 🎉` : isRoom ? yourTurnText : `${currentName}'s turn`}</span>
          </div>
        </div>

        <div className="uno-meta">
          <span className="meta-pill" title="Active color">
            <span className="color-dot" style={{ background: COLOR_HEX[game.activeColor], color: COLOR_HEX[game.activeColor] }} />
            {COLOR_LABEL[game.activeColor]}
          </span>
          <span className="meta-pill" title="Cards in draw pile">
            <Layers size={14} /> Deck {game.deck.length}
          </span>
          <span className="meta-pill" title="Cards in discard pile">
            <Sparkles size={14} /> Discard {game.discard.length}
          </span>
          <span className="meta-pill" title="Direction of play">
            <ArrowLeftRight size={14} /> {game.direction === 1 ? '↻ Forward' : '↺ Reversed'}
          </span>
          <span className="meta-pill">
            <Heart size={13} color="#ff7eb6" fill="#ff7eb6" />
            {players[0].name} {scores.uno[0]} : {scores.uno[1]} {players[1].name}
          </span>
        </div>
      </div>

      <div className="uno-canvas-wrap">
        <CanvasBoundary onFail={() => { setWebglFailed(true); setShow2D(true) }}>
          <Uno3D
            game={game}
            viewPlayer={viewPlayer}
            revealed={handRevealed}
            flying={flying ? { ...flying, from: flyingFrom } : null}
            canDraw={canDraw}
            onPlayCard={handlePlayCard}
            onDraw={handleDraw}
            onReject={(card) => {
              if (!handRevealed || !myTurn) return
              play('wrong')
              notify(validatePlay(game, card) || 'That card cannot be played right now.', '🚫')
            }}
            onFlightDone={() => setFlying(null)}
            onHover={(playable) => { if (playable) play('hover') }}
          />
        </CanvasBoundary>

        <AnimatePresence>
          {flying && <motion.div className="uno-toast" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 0.95, y: 0 }} exit={{ opacity: 0 }}>
            {isWild(flying.card) ? 'Wild card played ✨' : `${COLOR_LABEL[flying.card.color]} ${flying.card.value.toUpperCase()}!`}
          </motion.div>}
        </AnimatePresence>

        {/* Turn privacy curtain for local hot-seat play only */}
        <AnimatePresence>
          {!isRoom && !revealed && game.winner === null && (
            <motion.div
              className="handoff-curtain"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div>
                <div className="handoff-avatar">{players[game.turn].avatar}</div>
                <div className="eyebrow" style={{ marginBottom: 14 }}>Private Handoff</div>
                <h2 className="modal-title">Pass the device to {currentName}</h2>
                <p className="modal-sub">Hide your cards from your partner before peeking at your hand.</p>
                <NeonButton
                  variant="primary"
                  size="lg"
                  glow
                  onClick={() => {
                    setRevealed(true)
                    play('flip')
                  }}
                >
                  <Eye size={18} /> I'm {currentName} — Show My Hand
                </NeonButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="uno-hud-bottom">
        <NeonButton variant="pink" disabled={!canDraw} onClick={handleDraw} title={hasPlayable ? 'Play a matching card first' : 'Draw one card'}>
          <Layers size={17} /> Draw Card
        </NeonButton>
        {game.pendingDraw && game.winner === null && myTurn && (
          <NeonButton variant="violet" onClick={handlePass}>
            Pass Turn <ArrowLeftRight size={16} />
          </NeonButton>
        )}
        <button
          className={`btn ${unoEligible ? 'uno-uno-btn' : 'btn-ghost'}`}
          disabled={!unoEligible}
          onClick={handleUno}
          title="Call UNO when you have 1 or 2 cards, before playing your second-to-last card"
        >
          UNO! 🔥
        </button>
        <NeonButton variant="ghost" size="sm" onClick={() => setShow2D((v) => !v)}>
          <Eye size={15} /> {show2D ? 'Hide 2D Hand' : '2D Hand View'}
        </NeonButton>
      </div>

      {(show2D || webglFailed) && handRevealed && game.winner === null && (
        <div className="uno-2d-hand" aria-label="Your cards">
          {myHand.map((card) => (
            <button
              key={card.id}
              className={`mini-card ${card.type === 'wild' ? 'wild' : ''}`}
              style={{ background: card.type === 'wild' ? undefined : COLOR_HEX[card.color] }}
              disabled={!playable2D(card)}
              title={card.type === 'wild' ? 'Wild card' : `${COLOR_LABEL[card.color]} ${card.value}`}
              onPointerDown={() => play('click')}
              onClick={() => handlePlayCard(card)}
            >
              <span>{card.value === 'skip' ? '⊘' : card.value === 'reverse' ? '⇄' : card.value === 'wild' ? '★' : card.value}</span>
            </button>
          ))}
        </div>
      )}

      {/* Wild color selector — only shown to the player who played the wild */}
      <AnimatePresence>
        {pendingWild && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="glass modal-card" initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, opacity: 0 }}>
              <div style={{ fontSize: '2.6rem', marginBottom: 6 }}>🌈</div>
              <h2 className="modal-title">Choose a Color</h2>
              <p className="modal-sub">Your {pendingWild.value === 'wild4' ? 'Wild +4' : 'Wild'} card changes the color to…</p>
              <div className="wild-colors">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    className="wild-color-btn"
                    style={{ background: COLOR_HEX[c], color: COLOR_HEX[c] }}
                    aria-label={`Choose ${COLOR_LABEL[c]}`}
                    onPointerDown={() => play('click')}
                    onClick={() => commitPlay(pendingWild, c)}
                  >
                    ♥
                  </button>
                ))}
              </div>
              <NeonButton variant="ghost" size="sm" style={{ marginTop: 20 }} onClick={() => setPendingWild(null)}>
                Cancel
              </NeonButton>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Win celebration */}
      <AnimatePresence>
        {winOverlay && game.winner !== null && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="glass modal-card" initial={{ scale: 0.84, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}>
              <div style={{ fontSize: '3.4rem', marginBottom: 8 }}>🏆💖</div>
              <div className="eyebrow" style={{ marginBottom: 12 }}>Round Complete</div>
              <h2 className="modal-title gradient-text">
                {players[game.winner].name} wins!
              </h2>
              <p className="modal-sub">
                +{game.winPoints} points from {players[1 - game.winner].name}'s remaining cards.
                <br />
                Match score: {scores.uno[0]} – {scores.uno[1]}
              </p>
              <div className="action-row">
                <NeonButton variant="primary" glow onClick={startNewRound}>
                  <RotateCcw size={17} /> Play Again
                </NeonButton>
                <NeonButton variant="ghost" onClick={() => { resetScores(); setWinOverlay(false) }}>
                  Reset Scores
                </NeonButton>
                <NeonButton variant="ghost" onClick={() => navigate('dashboard')}>
                  Game Lounge
                </NeonButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rules */}
      <AnimatePresence>
        {showRules && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowRules(false)}>
            <motion.div className="glass modal-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} onClick={(e) => e.stopPropagation()}>
              <button className="btn-icon" style={{ position: 'absolute', top: 16, right: 16 }} onClick={() => setShowRules(false)} aria-label="Close rules">
                <X size={16} />
              </button>
              <h2 className="modal-title">How to Play</h2>
              <p className="modal-sub">Classic UNO rules, made for two.</p>
              <ul className="rules-list">
                <li>Match the <strong>active color</strong>, the <strong>value/action</strong> on the discard pile, or play a <strong>Wild</strong>.</li>
                <li><strong>Skip</strong> and <strong>Reverse</strong> send the turn right back to you in a two-player game.</li>
                <li><strong>Draw Two</strong> makes your partner pick up 2 cards and lose their turn.</li>
                <li><strong>Wild</strong> lets you pick the next color. <strong>Wild +4</strong> gives 4 cards — only allowed when you have no card of the active color.</li>
                <li>If you cannot play, click the <strong>draw pile</strong> or <strong>Draw Card</strong>. A playable drawn card can be played or passed.</li>
                <li>Press <strong>UNO!</strong> when you have 2 cards, before playing your second-to-last card. Forget to call it and you draw 2 penalty cards!</li>
                <li>First to empty their hand wins and earns points for the cards left in their partner's hand.</li>
              </ul>
              <NeonButton variant="ghost" size="sm" style={{ marginTop: 18 }} onClick={resetScores}>
                Reset Match Scores
              </NeonButton>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
