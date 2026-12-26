import React from 'react'
import { ArrowLeft, Heart, Music, Music2, Smartphone, Volume2, VolumeX } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import PlayerAvatar from './PlayerAvatar'

export default function TopBar() {
  const { view, navigate, players, settings, updateSettings, play } = useApp()
  const { isRoom, isConnected, code, partner } = useRoom()

  const toggleMusic = () => {
    updateSettings({ musicEnabled: !settings.musicEnabled })
    play('click')
  }
  const toggleSfx = () => {
    updateSettings({ sfxEnabled: !settings.sfxEnabled })
    play('click')
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {view !== 'welcome' && (
            <button
              className="btn-icon"
              title={view === 'game' ? 'Back to game lounge' : 'Back to welcome'}
              aria-label="Go back"
              onClick={() => navigate(view === 'game' ? 'dashboard' : 'welcome', null, isRoom && view === 'room')}
              onPointerDown={() => play('click')}
            >
              <ArrowLeft size={17} />
            </button>
          )}
          <button className="brand" onClick={() => navigate('welcome')} onPointerDown={() => play('click')}>
            <span>PLAYDATE</span>
            <span className="brand-heart">❤️</span>
          </button>
        </div>

        <div className="topbar-right">
          {isRoom && (
            <button
              className={`topbar-room ${isConnected ? 'online' : ''}`}
              onClick={() => navigate('room', null, true)}
              title={isConnected ? `Private room ${code} — tap for details` : `Room ${code} — tap to reconnect`}
            >
              <span className="room-dot" />
              <Smartphone size={13} />
              <span>{code}</span>
            </button>
          )}

          <div className="topbar-players" title={isRoom && partner ? `${players[0].name} ♥ ${partner.name}` : 'Your couple profiles'}>
            <PlayerAvatar avatar={players[0].avatar} size="sm" />
            <Heart size={13} color="#ff7eb6" fill="#ff7eb6" />
            <PlayerAvatar avatar={players[1].avatar} size="sm" />
          </div>

          <div className="sound-cluster" role="group" aria-label="Sound controls">
            <button
              className={`btn-icon ${settings.musicEnabled ? 'active' : ''}`}
              style={{ width: 32, height: 32, borderRadius: 10, border: 'none', background: 'transparent' }}
              onClick={toggleMusic}
              title={settings.musicEnabled ? 'Turn music off' : 'Turn music on'}
              aria-label={settings.musicEnabled ? 'Turn music off' : 'Turn music on'}
            >
              {settings.musicEnabled ? <Music2 size={16} /> : <Music size={16} />}
            </button>
            <button
              className={`btn-icon ${settings.sfxEnabled ? 'active' : ''}`}
              style={{ width: 32, height: 32, borderRadius: 10, border: 'none', background: 'transparent' }}
              onClick={toggleSfx}
              title={settings.sfxEnabled ? 'Turn sound effects off' : 'Turn sound effects on'}
              aria-label={settings.sfxEnabled ? 'Turn sound effects off' : 'Turn sound effects on'}
            >
              {settings.sfxEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <input
              className="volume-slider"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.volume}
              aria-label="Volume"
              title={`Volume ${Math.round(settings.volume * 100)}%`}
              onChange={(e) => updateSettings({ volume: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>
    </header>
  )
}
