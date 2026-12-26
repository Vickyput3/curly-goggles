import React, { useEffect } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Music, Music2, Smartphone, Sparkles } from 'lucide-react'
import { AVATARS } from '../data/content'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import { normalizeCode } from '../room/roomEngine'
import NeonButton from '../components/NeonButton'
import PlayerAvatar from '../components/PlayerAvatar'

export default function Welcome() {
  const { players, updatePlayer, settings, updateSettings, navigate, play } = useApp()
  const { isConnected } = useRoom()

  useEffect(() => {
    try {
      if (normalizeCode(new URLSearchParams(window.location.search).get('room')) && !isConnected) {
        navigate('room')
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="welcome">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <span className="eyebrow"><Sparkles size={13} /> A private gaming lounge for two</span>
        <h1 className="welcome-logo gradient-text">
          PLAYDATE<span className="heart">❤️</span>
        </h1>
        <p className="welcome-tagline">
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.8 }}
          >
            Two Players. <span className="accent">One Love.</span> Endless Fun.
          </motion.span>
        </p>
      </motion.div>

      <div className="player-setup">
        {[0, 1].map((idx) => (
          <motion.div
            key={idx}
            className={`glass player-card ${idx === 1 ? 'p2' : ''}`}
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + idx * 0.12, duration: 0.55 }}
          >
            <div className="player-card-head">
              <PlayerAvatar avatar={players[idx].avatar} size="lg" glow />
              <div>
                <div className="player-tag">Player {idx + 1}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 600 }}>
                  {players[idx].name || `Player ${idx + 1}`}
                </div>
              </div>
            </div>
            <label style={{ display: 'block', fontSize: '0.72rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 700, marginBottom: 6 }}>
              Your Name
            </label>
            <input
              className="player-input"
              type="text"
              maxLength={18}
              placeholder={`Player ${idx + 1}`}
              value={players[idx].name}
              onChange={(e) => updatePlayer(idx, { name: e.target.value })}
              onFocus={() => play('hover')}
              aria-label={`Player ${idx + 1} name`}
            />
            <div style={{ fontSize: '0.72rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 700, marginTop: 13, marginBottom: 5 }}>
              Pick an Avatar
            </div>
            <div className="avatar-options">
              {AVATARS.map((av) => (
                <button
                  key={av}
                  className={`avatar-option ${players[idx].avatar === av ? 'selected' : ''}`}
                  onClick={() => { updatePlayer(idx, { avatar: av }); play('click') }}
                  aria-label={`Choose avatar ${av}`}
                  title={`Choose ${av}`}
                >
                  {av}
                </button>
              ))}
            </div>
          </motion.div>
        ))}
      </div>

      <motion.div
        className="welcome-foot"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.42, duration: 0.55 }}
      >
        <div className="welcome-ctas">
          <NeonButton
            variant="primary"
            size="lg"
            glow
            soundName="complete"
            onClick={() => {
              play('turn')
              navigate('dashboard')
              window.setTimeout(() => play('shuffle'), 320)
            }}
          >
            LET'S PLAY <ArrowRight size={20} />
          </NeonButton>
          <NeonButton variant="violet" size="lg" onClick={() => navigate('room')}>
            <Smartphone size={18} /> Private Room · 2 Phones
          </NeonButton>
        </div>

        <button
          className="chip"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          onClick={() => { updateSettings({ musicEnabled: !settings.musicEnabled }); play('click') }}
        >
          {settings.musicEnabled ? <Music2 size={14} /> : <Music size={14} />}
          Background Music: {settings.musicEnabled ? 'ON' : 'OFF'}
        </button>

        <div className="welcome-hint">
          <span>💾</span> Your names &amp; scores are saved on this device · Best enjoyed side by side
        </div>
      </motion.div>
    </div>
  )
}
