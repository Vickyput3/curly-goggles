import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Eye, Heart, RotateCcw, Sparkles, X } from 'lucide-react'
import { QUIZ_QUESTIONS } from '../data/content'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import { useSyncedGame, uid } from '../room/useSyncedGame'
import GameShell from '../components/GameShell'
import NeonButton from '../components/NeonButton'
import PlayerAvatar from '../components/PlayerAvatar'

const pickQuestions = (count) => [...QUIZ_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, count).map((q) => q.id)

function makeInitial() {
  return {
    phase: 'intro',
    questions: pickQuestions(8),
    answers: [[], []],
    setupPlayer: 0,
    setupIdx: 0,
    quizPlayer: 0,
    quizIdx: 0,
    guess: null,
    event: null,
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'BEGIN':
      return {
        ...state,
        phase: 'setup',
        questions: action.questions,
        answers: [[], []],
        setupPlayer: 0,
        setupIdx: 0,
        event: null,
      }
    case 'QUICK':
      return {
        ...state,
        phase: 'quiz',
        questions: action.questions,
        answers: action.answers,
        quizPlayer: 0,
        quizIdx: 0,
        guess: null,
        event: { id: action.eventId, type: 'quizStart' },
      }
    case 'ANSWER': {
      const answers = state.answers.map((a) => [...a])
      answers[action.player][action.idx] = action.opt
      if (action.idx < state.questions.length - 1) {
        return { ...state, answers, setupIdx: action.idx + 1 }
      }
      if (action.player === 0) {
        return {
          ...state,
          answers,
          setupPlayer: 1,
          setupIdx: 0,
          event: { id: action.eventId, type: 'handoff', player: 1 },
        }
      }
      return {
        ...state,
        answers,
        phase: 'quiz',
        quizPlayer: 0,
        quizIdx: 0,
        guess: null,
        event: { id: action.eventId, type: 'quizStart' },
      }
    }
    case 'GUESS': {
      const correctIdx = state.answers[1 - state.quizPlayer][state.quizIdx]
      return {
        ...state,
        guess: action.opt,
        event: { id: action.eventId, type: 'guess', correct: action.opt === correctIdx },
      }
    }
    case 'ADVANCE': {
      const correct = state.guess === state.answers[1 - state.quizPlayer][state.quizIdx]
      const event = {
        id: action.eventId,
        type: correct ? 'correct' : 'wrong',
        player: state.quizPlayer,
      }
      if (state.quizIdx < state.questions.length - 1) {
        return { ...state, quizIdx: state.quizIdx + 1, guess: null, event }
      }
      if (state.quizPlayer === 0) {
        return { ...state, quizPlayer: 1, quizIdx: 0, guess: null, event: { ...event, handoff: 1 } }
      }
      return { ...state, phase: 'results', guess: null, event: { ...event, type: 'results' } }
    }
    case 'REPLAY':
      return { ...state, quizPlayer: 0, quizIdx: 0, guess: null, phase: 'quiz', event: { id: action.eventId, type: 'quizStart' } }
    case 'RESET':
      return { ...makeInitial(), questions: action.questions }
    default:
      return state
  }
}

export default function KnowMe() {
  const { players, scores, addScore, play, notify, celebrate } = useApp()
  const { isRoom, role, localIndex } = useRoom()
  const [state, dispatch] = useSyncedGame('knowMe', makeInitial, reducer)
  const [curtain, setCurtain] = useState(null)
  const lastEvent = useRef(null)

  const questions = state.questions.map((id) => QUIZ_QUESTIONS.find((q) => q.id === id)).filter(Boolean)
  const { phase, answers, setupPlayer, setupIdx, quizPlayer, quizIdx, guess, event } = state

  useEffect(() => {
    if (!event || event.id === lastEvent.current) return
    lastEvent.current = event.id
    if (event.type === 'handoff' && !isRoom) setCurtain(event.player)
    else if (event.type === 'quizStart') {
      if (!isRoom) setCurtain(0)
      notify('Answers saved! Now guess each other. 💞', '💾')
    } else if (event.handoff === 1 && !isRoom) {
      setCurtain(1)
    } else if (event.type === 'guess') {
      play(event.correct ? 'complete' : 'wrong')
    } else if (event.type === 'correct') {
      if (!isRoom || role === 'host') addScore('quiz', event.player, 1)
    } else if (event.type === 'results') {
      play('win')
      celebrate()
    }
  }, [event, isRoom, role, addScore, play, notify, celebrate])

  const beginSetup = () => {
    dispatch({ type: 'BEGIN', questions: pickQuestions(8) })
    play('click')
  }

  const quickPlay = () => {
    const qs = pickQuestions(8)
    const generated = [0, 1].map(() => qs.map(() => Math.floor(Math.random() * 4)))
    dispatch({ type: 'QUICK', questions: qs, answers: generated, eventId: uid() })
  }

  const selectOwnAnswer = (optIdx) => {
    dispatch({ type: 'ANSWER', player: setupPlayer, idx: setupIdx, opt: optIdx, eventId: uid() })
    play('click')
  }

  const selectGuess = (optIdx) => {
    if (guess !== null) return
    dispatch({ type: 'GUESS', opt: optIdx, eventId: uid() })
  }

  const advanceQuiz = () => dispatch({ type: 'ADVANCE', eventId: uid() })
  const replaySame = () => dispatch({ type: 'REPLAY', eventId: uid() })
  const restart = () => {
    dispatch({ type: 'RESET', questions: pickQuestions(8) })
    play('shuffle')
  }

  const setupWaiting = isRoom && setupPlayer !== localIndex
  const quizWaiting = isRoom && quizPlayer !== localIndex
  const shownQuestions = questions.length === 8 ? questions : []
  const activeQ = shownQuestions[phase === 'setup' ? setupIdx : quizIdx]

  const scoreboard = (
    <div className="scoreboard">
      {[0, 1].map((p) => (
        <div key={p} className={`glass-soft score-card ${(phase === 'setup' ? setupPlayer : phase === 'quiz' ? quizPlayer : -1) === p ? 'active' : ''}`}>
          <PlayerAvatar avatar={players[p].avatar} size="md" />
          <div>
            <div style={{ fontWeight: 700 }}>{players[p].name}</div>
            <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
              {phase === 'setup' ? 'Setting answers' : 'Correct guesses'}
            </div>
          </div>
          <AnimatePresence mode="popLayout">
            <motion.span
              key={phase === 'setup' ? `s${answers[p].length}` : `q${scores.quiz[p]}`}
              className="score-num gradient-text"
              initial={{ scale: 1.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            >
              {phase === 'setup' ? answers[p].length : scores.quiz[p]}
            </motion.span>
          </AnimatePresence>
        </div>
      ))}
    </div>
  )

  return (
    <GameShell
      icon="💭"
      title="How Well Do You Know Me?"
      subtitle="Set your answers once, then guess each other"
      right={
        <div className="couple-pill">
          <Heart size={14} color="#ff7eb6" fill="#ff7eb6" />
          <span>{scores.quiz[0] + scores.quiz[1]} total correct guesses</span>
        </div>
      }
    >
      <AnimatePresence mode="wait">
        {phase === 'intro' && (
          <motion.div key="intro" className="reveal-card" style={{ margin: '20px auto' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
            <div className="reveal-kicker">Two-Phase Quiz</div>
            <h2 className="reveal-text">First, tell us about you.<br />Then surprise each other.</h2>
            <p className="modal-sub" style={{ marginTop: 16, maxWidth: '44ch' }}>
              Each of you answers 8 fun questions privately. Then try to guess your partner&apos;s answers and see how in sync you are!
            </p>
            <div className="action-row" style={{ marginTop: 8 }}>
              <NeonButton variant="primary" glow onClick={beginSetup}>
                <Eye size={17} /> Set Our Answers
              </NeonButton>
              <NeonButton variant="ghost" onClick={quickPlay}>
                <Sparkles size={16} /> Quick Play (Sample Answers)
              </NeonButton>
            </div>
          </motion.div>
        )}

        {phase === 'setup' && activeQ && (
          <motion.div key="setup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div style={{ textAlign: 'center' }}>
              <span className="eyebrow">
                <PlayerAvatar avatar={players[setupPlayer].avatar} size="sm" /> {players[setupPlayer].name} — Answer for yourself
              </span>
              <h2 className="wyr-question" style={{ marginTop: 16 }}>{activeQ.q}</h2>
            </div>
            {setupWaiting ? (
              <div className="glass-soft waiting-note">
                <LoaderDots /> Waiting for {players[setupPlayer].name} to answer on their phone…
              </div>
            ) : (
              <>
                <div className="quiz-progress">
                  <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 700 }}>{setupIdx + 1} / {shownQuestions.length}</span>
                  <div className="quiz-progress-track">
                    <div className="quiz-progress-fill" style={{ width: `${((setupIdx + 1) / shownQuestions.length) * 100}%` }} />
                  </div>
                </div>
                <div className="quiz-options">
                  {activeQ.options.map((opt, i) => (
                    <MotionOption key={i} label={opt} onClick={() => selectOwnAnswer(i)} />
                  ))}
                </div>
              </>
            )}
            {scoreboard}
          </motion.div>
        )}

        {phase === 'quiz' && activeQ && (
          <motion.div key="quiz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div style={{ textAlign: 'center' }}>
              <span className="eyebrow">
                <PlayerAvatar avatar={players[quizPlayer].avatar} size="sm" /> {players[quizPlayer].name} — Guess {players[1 - quizPlayer].name}&apos;s answer
              </span>
              <h2 className="wyr-question" style={{ marginTop: 16 }}>{activeQ.q}</h2>
            </div>
            {quizWaiting ? (
              <div className="glass-soft waiting-note">
                <LoaderDots /> {players[quizPlayer].name} is guessing your answers on their phone…
              </div>
            ) : (
              <>
                <div className="quiz-progress">
                  <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 700 }}>{quizIdx + 1} / {shownQuestions.length}</span>
                  <div className="quiz-progress-track">
                    <div className="quiz-progress-fill" style={{ width: `${((quizIdx + 1) / shownQuestions.length) * 100}%` }} />
                  </div>
                </div>
                <div className="quiz-options">
                  {activeQ.options.map((opt, i) => {
                    const correctIdx = answers[1 - quizPlayer][quizIdx]
                    let stateClass = ''
                    if (guess !== null) {
                      if (i === correctIdx) stateClass = 'correct'
                      else if (i === guess) stateClass = 'wrong'
                    }
                    return (
                      <MotionOption
                        key={i}
                        label={opt}
                        disabled={guess !== null}
                        state={stateClass}
                        icon={guess !== null && i === correctIdx ? <Check size={16} /> : guess !== null && i === guess ? <X size={16} /> : null}
                        onClick={() => selectGuess(i)}
                      />
                    )
                  })}
                </div>
                <AnimatePresence>
                  {guess !== null && (
                    <motion.div className="action-row" style={{ marginTop: 20 }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <span style={{ fontWeight: 700, color: guess === answers[1 - quizPlayer][quizIdx] ? 'var(--green)' : 'var(--pink-soft)' }}>
                        {guess === answers[1 - quizPlayer][quizIdx]
                          ? 'Spot on! You really know each other 💖'
                          : `Oops! ${players[1 - quizPlayer].name} picked "${activeQ.options[answers[1 - quizPlayer][quizIdx]]}"`}
                      </span>
                      <NeonButton variant="primary" size="sm" onClick={advanceQuiz}>
                        {quizIdx === shownQuestions.length - 1 && quizPlayer === 1 ? 'See Results' : 'Next Question'} <ArrowRight size={15} />
                      </NeonButton>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
            {scoreboard}
          </motion.div>
        )}

        {phase === 'results' && (
          <motion.div key="results" className="reveal-card" style={{ margin: '20px auto' }} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <div className="reveal-kicker">Quiz Results</div>
            <h2 className="reveal-text gradient-text">
              {scores.quiz[0] === scores.quiz[1]
                ? 'Perfectly in sync! 💞'
                : `${players[scores.quiz[0] > scores.quiz[1] ? 0 : 1].name} knows you best! 👑`}
            </h2>
            <p className="modal-sub" style={{ marginTop: 12 }}>
              {players[0].name}: <strong>{scores.quiz[0]}</strong> / {shownQuestions.length}
              <br />
              {players[1].name}: <strong>{scores.quiz[1]}</strong> / {shownQuestions.length}
            </p>
            <div className="action-row" style={{ marginTop: 6 }}>
              <NeonButton variant="primary" onClick={replaySame}>
                <RotateCcw size={16} /> Replay Same Answers
              </NeonButton>
              <NeonButton variant="ghost" onClick={restart}>
                New Questions
              </NeonButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Privacy handoff for same-device play only */}
      <AnimatePresence>
        {!isRoom && curtain !== null && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="glass modal-card" initial={{ scale: 0.9, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}>
              <div className="handoff-avatar">{players[curtain].avatar}</div>
              <h2 className="modal-title">Pass to {players[curtain].name}</h2>
              <p className="modal-sub">Keep your answers a surprise until it&apos;s time to reveal.</p>
              <NeonButton variant="primary" glow onClick={() => { play('flip'); setCurtain(null) }}>
                <Eye size={17} /> I&apos;m {players[curtain].name} — Ready
              </NeonButton>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  )
}

function LoaderDots() {
  return <Sparkles size={16} className="spin" />
}

function MotionOption({ label, onClick, disabled = false, state = '', icon = null }) {
  return (
    <motion.button
      className={`quiz-option ${state}`}
      whileHover={disabled ? undefined : { y: -3 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      disabled={disabled}
      onClick={onClick}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
    >
      <span>{label}</span>
      {icon}
    </motion.button>
  )
}
