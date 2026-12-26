import React, { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Copy, Link2, Loader2, QrCode, ShieldCheck, Smartphone, Users } from 'lucide-react'
import QRCode from 'qrcode'
import { AVATARS } from '../data/content'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import { normalizeCode } from '../room/roomEngine'
import NeonButton from '../components/NeonButton'

function initialJoinCode() {
  try {
    return normalizeCode(new URLSearchParams(window.location.search).get('room'))
  } catch {
    return ''
  }
}

export default function RoomLobby() {
  const { players, updatePlayer, play, notify, navigate } = useApp()
  const { status, role, code, error, partner, isConnected, createRoom, joinRoom, leaveRoom } = useRoom()
  const [tab, setTab] = useState(() => (initialJoinCode() ? 'join' : 'create'))
  const [joinCode, setJoinCode] = useState(initialJoinCode)
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)

  const roomUrl = useMemo(() => {
    if (!code) return ''
    const url = new URL(window.location.href)
    url.search = ''
    url.hash = ''
    url.searchParams.set('room', code)
    return url.toString()
  }, [code])

  useEffect(() => {
    if (!roomUrl || (role !== 'host' && status !== 'creating' && status !== 'hosting')) return
    QRCode.toDataURL(roomUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#150c2c', light: '#ffffff' },
    }).then(setQr).catch(() => setQr(''))
  }, [roomUrl, role, status])

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      notify(`${label} copied!`, '📋')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      notify('Copy not available — select and copy manually.', '⚠️')
    }
  }

  const busy = ['creating', 'hosting', 'joining', 'connecting'].includes(status)

  return (
    <div className="page-wrap lobby-page">
      <div className="lobby-intro">
        <span className="eyebrow"><Smartphone size={13} /> Two phones · One private room</span>
        <h1 className="dash-title display-title">Play <span className="gradient-text">together</span>, apart</h1>
        <p className="section-subtitle">
          One phone creates a private room, the other enters the 6-letter code.
          No accounts, no downloads — your moves sync directly between phones.
        </p>
      </div>

      {/* Local player profile */}
      <div className="glass lobby-profile">
        <div className="lobby-profile-head">
          <span className="eyebrow">Your profile on this phone</span>
          <div className="player-tag">PLAYER {role === 'guest' ? '2' : '1'}</div>
        </div>
        <div className="lobby-profile-body">
          <div style={{ flex: '1 1 200px' }}>
            <label className="lobby-label" htmlFor="room-name">Your Name</label>
            <input
              id="room-name"
              className="player-input"
              maxLength={18}
              placeholder="Your name"
              value={players[0].name}
              onChange={(e) => updatePlayer(0, { name: e.target.value })}
              onFocus={() => play('hover')}
            />
          </div>
          <div style={{ flex: '1 1 260px' }}>
            <div className="lobby-label">Your Avatar</div>
            <div className="avatar-options">
              {AVATARS.map((av) => (
                <button
                  key={av}
                  className={`avatar-option ${players[0].avatar === av ? 'selected' : ''}`}
                  onClick={() => { updatePlayer(0, { avatar: av }); play('click') }}
                  aria-label={`Choose avatar ${av}`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isConnected ? (
        <motion.div className="glass lobby-card connected" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <div className="handoff-avatar">💞</div>
          <h2 className="modal-title">You&apos;re connected!</h2>
          <p className="modal-sub">
            {partner?.avatar} <strong>{partner?.name || 'Your partner'}</strong> joined room <strong>{code}</strong>.
          </p>
          <div className="action-row">
            <NeonButton variant="primary" glow onClick={() => navigate('dashboard')}>
              Enter Game Lounge <ArrowRight size={17} />
            </NeonButton>
            <NeonButton variant="ghost" onClick={leaveRoom}>
              Leave Room
            </NeonButton>
          </div>
        </motion.div>
      ) : (
        <>
          <div className="chip-row lobby-tabs">
            <button className={`chip ${tab === 'create' ? 'active' : ''}`} onClick={() => { setTab('create'); play('click') }} disabled={busy}>
              <Users size={14} /> Create a Room
            </button>
            <button className={`chip ${tab === 'join' ? 'active' : ''}`} onClick={() => { setTab('join'); play('click') }} disabled={busy}>
              <Link2 size={14} /> Join with Code
            </button>
          </div>

          <AnimatePresence mode="wait">
            {tab === 'create' ? (
              <motion.div key="create" className="glass lobby-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                {code && (status === 'creating' || status === 'hosting') ? (
                  <div className="lobby-wait">
                    <span className="eyebrow">Your Private Room Code</span>
                    <div className="room-code-big">{code}</div>
                    <p className="modal-sub">Share this code — or let your partner scan the QR link below.</p>
                    <div className="action-row">
                      <NeonButton variant="ghost" size="sm" onClick={() => copy(code, 'Room code')}>
                        {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy Code'}
                      </NeonButton>
                      <NeonButton variant="ghost" size="sm" onClick={() => copy(roomUrl, 'Invite link')}>
                        <Link2 size={15} /> Copy Invite Link
                      </NeonButton>
                    </div>
                    {qr && (
                      <div className="lobby-qr">
                        <img src={qr} alt="QR code to join this room" />
                        <span><QrCode size={13} /> Scan to join from your partner&apos;s phone</span>
                      </div>
                    )}
                    <div className="lobby-waiting">
                      <Loader2 size={16} className="spin" /> Waiting for your partner to join…
                    </div>
                    <NeonButton variant="ghost" size="sm" onClick={leaveRoom}>Cancel Room</NeonButton>
                  </div>
                ) : (
                  <div className="lobby-wait">
                    <div style={{ fontSize: '2.6rem' }}>🔐</div>
                    <h2 className="modal-title">Host a private room</h2>
                    <p className="modal-sub">
                      We&apos;ll generate a 6-letter code just for the two of you. Only someone with the code can join.
                    </p>
                    <NeonButton variant="primary" glow onClick={createRoom}>
                      <Users size={17} /> Create Private Room
                    </NeonButton>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div key="join" className="glass lobby-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                <div className="lobby-wait">
                  <div style={{ fontSize: '2.6rem' }}>💌</div>
                  <h2 className="modal-title">Join your partner&apos;s room</h2>
                  <p className="modal-sub">Type the 6-letter code they shared with you.</p>
                  <form
                    className="lobby-join-form"
                    onSubmit={(e) => { e.preventDefault(); joinRoom(joinCode) }}
                  >
                    <input
                      className="room-code-input"
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeCode(e.target.value))}
                      placeholder="ABC123"
                      maxLength={6}
                      autoComplete="off"
                      spellCheck={false}
                      aria-label="Room code"
                    />
                    <NeonButton type="submit" variant="primary" glow disabled={joinCode.length !== 6 || busy}>
                      {busy ? <Loader2 size={16} className="spin" /> : <ArrowRight size={17} />}
                      Join Room
                    </NeonButton>
                  </form>
                  {busy && <div className="lobby-waiting"><Loader2 size={15} className="spin" /> Connecting to your partner…</div>}
                  {busy && <NeonButton variant="ghost" size="sm" onClick={leaveRoom}>Cancel</NeonButton>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {error && <div className="lobby-error">⚠️ {error}</div>}

      <div className="lobby-foot">
        <ShieldCheck size={15} /> Encrypted peer-to-peer connection · Room code is your private key · Both phones need internet
      </div>
    </div>
  )
}
