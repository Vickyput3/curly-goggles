import React from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Heart, Smartphone, Sparkles, Trophy, Users } from 'lucide-react'
import { GAMES } from '../data/content'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import PlayerAvatar from '../components/PlayerAvatar'

export default function Dashboard() {
  const { players, scores, navigate, play } = useApp()
  const { isRoom, isConnected, code } = useRoom()

  return (
    <div className="page-wrap">
      <div className="dash-header">
        <div>
          <span className="eyebrow"><Sparkles size={13} /> Welcome to the lounge</span>
          <h1 className="dash-title display-title">Pick your <span className="gradient-text">date night</span></h1>
          <p className="section-subtitle">Five ways to laugh, flirt, compete and make memories together.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="couple-pill">
            <PlayerAvatar avatar={players[0].avatar} size="sm" />
            <span style={{ fontWeight: 700 }}>{players[0].name}</span>
            <Heart size={14} color="#ff7eb6" fill="#ff7eb6" />
            <span style={{ fontWeight: 700 }}>{players[1].name}</span>
            <PlayerAvatar avatar={players[1].avatar} size="sm" />
          </div>
          {isRoom && (
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('room', null, true)} onPointerDown={() => play('click')}>
              <Smartphone size={14} /> Room {code} {isConnected ? '· Live' : '· Reconnecting'}
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => navigate(isRoom ? 'room' : 'welcome', null, isRoom)}
            onPointerDown={() => play('click')}
          >
            <Users size={14} /> {isRoom ? 'Your Profile' : 'Edit Profiles'}
          </button>
        </div>
      </div>

      <div className="game-grid">
        {GAMES.map((game, i) => (
          <motion.button
            key={game.id}
            className={`glass game-card ${game.featured ? 'featured' : ''}`}
            style={{
              '--card-accent': game.accent,
              '--card-glow': game.glow,
              '--card-icon-bg': game.glow,
            }}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, duration: 0.5 }}
            whileHover={{ y: -6 }}
            whileTap={{ scale: 0.985 }}
            onPointerDown={() => play('hover')}
            onClick={() => {
              play('click')
              navigate('game', game.id)
            }}
          >
            <div className="game-card-glow" />
            <span className="game-card-badge">{game.badge}</span>
            <div>
              <div className="game-card-icon">{game.icon}</div>
              <h2 className="game-card-title">{game.title}</h2>
              <p className="game-card-desc">{game.description}</p>
            </div>
            <div className="game-card-footer">
              <span className="game-card-cta">Enter Game <ArrowRight size={15} /></span>
              <span style={{ fontSize: '1.4rem', opacity: 0.25 }}>♥</span>
            </div>
          </motion.button>
        ))}
      </div>

      <div className="stat-strip">
        <div className="glass-soft stat-box">
          <div>
            <div className="stat-label">UNO Match Score</div>
            <div className="stat-value">{scores.uno[0]} <span style={{ color: 'var(--pink)' }}>♥</span> {scores.uno[1]}</div>
          </div>
          <Trophy size={22} color="#ffd58a" />
        </div>
        <div className="glass-soft stat-box">
          <div>
            <div className="stat-label">Would You Rather Matches</div>
            <div className="stat-value">{scores.wyrMatches}</div>
          </div>
          <Heart size={22} color="#ff7eb6" fill="#ff7eb6" />
        </div>
        <div className="glass-soft stat-box">
          <div>
            <div className="stat-label">Challenges Completed</div>
            <div className="stat-value">{scores.challenges[0] + scores.challenges[1]}</div>
          </div>
          <Sparkles size={22} color="#b58cff" />
        </div>
      </div>
    </div>
  )
}
