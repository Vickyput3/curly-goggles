import Peer from 'peerjs'

// Serverless WebRTC room signaling via PeerJS's free public cloud.
// All game data flows directly phone-to-phone over an encrypted DataChannel.
const PREFIX = 'playdate-room-'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
}

export function generateRoomCode() {
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return out
}

export function normalizeCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

export class RoomEngine {
  constructor() {
    this.peer = null
    this.conn = null
    this.code = ''
    this.role = 'solo'
    this.messageListeners = new Set()
    this.statusListeners = new Set()
  }

  onMessage(fn) {
    this.messageListeners.add(fn)
    return () => this.messageListeners.delete(fn)
  }

  onStatus(fn) {
    this.statusListeners.add(fn)
    return () => this.statusListeners.delete(fn)
  }

  emitStatus(next) {
    this.statusListeners.forEach((fn) => fn(next))
  }

  emitMessage(payload) {
    this.messageListeners.forEach((fn) => fn(payload))
  }

  destroy() {
    if (this.conn) {
      try { this.conn.close() } catch { /* ignore */ }
    }
    if (this.peer) {
      try { this.peer.destroy() } catch { /* ignore */ }
    }
    this.conn = null
    this.peer = null
  }

  makePeer(id) {
    return new Peer(id || undefined, {
      debug: 0,
      config: ICE,
    })
  }

  host(code, profile) {
    this.destroy()
    this.code = normalizeCode(code) || generateRoomCode()
    this.role = 'host'
    this.emitStatus({ status: 'creating', role: 'host', code: this.code })

    const peer = this.makePeer(PREFIX + this.code)
    this.peer = peer

    peer.on('open', () => {
      if (this.peer !== peer) return
      this.emitStatus({ status: 'hosting', role: 'host', code: this.code })
    })
    peer.on('connection', (conn) => {
      if (this.peer !== peer) return
      this.attach(conn)
    })
    peer.on('error', (err) => {
      if (this.peer !== peer) return
      if (err?.type === 'unavailable-id') {
        this.emitStatus({ status: 'error', role: 'host', code: this.code, error: 'That room code is taken. Create a new room.' })
      } else {
        this.emitStatus({ status: 'error', role: 'host', code: this.code, error: `Could not reach the room service (${err?.type || 'network'}). Check your internet and try again.` })
      }
    })
    peer.on('disconnected', () => {
      if (this.peer === peer && this.conn?.open) {
        try { peer.reconnect() } catch { /* ignore */ }
      }
    })
    // Keep profile handy for the hello handshake
    this.profile = profile
  }

  join(code, profile) {
    this.destroy()
    this.code = normalizeCode(code)
    this.role = 'guest'
    this.profile = profile
    this.emitStatus({ status: 'joining', role: 'guest', code: this.code })

    const peer = this.makePeer()
    this.peer = peer

    peer.on('open', () => {
      if (this.peer !== peer) return
      this.emitStatus({ status: 'connecting', role: 'guest', code: this.code })
      const conn = peer.connect(PREFIX + this.code, { reliable: true })
      this.attach(conn)
    })
    peer.on('error', (err) => {
      if (this.peer !== peer) return
      const msg = err?.type === 'peer-unavailable'
        ? 'No room found with that code. Ask your partner to double-check it.'
        : `Could not connect (${err?.type || 'network'}). Check your internet and try again.`
      this.emitStatus({ status: 'error', role: 'guest', code: this.code, error: msg })
    })
  }

  attach(conn) {
    this.conn = conn
    conn.on('open', () => {
      if (this.conn !== conn) return
      this.emitStatus({ status: 'connected', role: this.role, code: this.code })
      this.send({ kind: 'hello', profile: this.profile })
    })
    conn.on('data', (data) => {
      if (this.conn !== conn) return
      this.emitMessage(data)
    })
    conn.on('close', () => {
      if (this.conn !== conn) return
      this.conn = null
      this.emitStatus({ status: 'disconnected', role: this.role, code: this.code, error: 'Your partner left the room.' })
    })
    conn.on('error', (err) => {
      if (this.conn !== conn) return
      this.emitStatus({ status: 'error', role: this.role, code: this.code, error: `Connection problem: ${err?.type || 'unknown'}` })
    })
  }

  send(payload) {
    if (!this.conn?.open) return false
    try {
      this.conn.send(payload)
      return true
    } catch {
      return false
    }
  }

  leave() {
    this.destroy()
    this.code = ''
    this.role = 'solo'
    this.emitStatus({ status: 'solo', role: 'solo', code: '', error: null })
  }
}
