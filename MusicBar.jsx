import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Disc3,
  ListMusic,
  Loader2,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { sound } from '../audio/soundEngine'
import { useApp } from '../context/AppContext'
import { useRoom } from '../room/RoomContext'
import { POPULAR_PRESETS, searchSongs } from '../music/itunes'

const PREVIEW_LEN = 30

export default function MusicBar() {
  const { settings, play, notify } = useApp()
  const { isRoom, isConnected, role, partner, music, musicDispatch, clockOffset } = useRoom()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [speakerOn, setSpeakerOn] = useState(!isRoom || role === 'host')
  const [blocked, setBlocked] = useState(false)
  const [progress, setProgress] = useState(0)
  const abortRef = useRef(null)
  const audioRef = useRef(null)

  if (!audioRef.current && typeof Audio !== 'undefined') {
    audioRef.current = new Audio()
    audioRef.current.preload = 'none'
  }

  const current = music.queue[music.index] || null

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = Math.max(0, Math.min(1, settings.volume * 0.85))
    sound.duckMusic(speakerOn && music.playing && !!current)
    return () => sound.duckMusic(false)
  }, [settings.volume, speakerOn, music.playing, current])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!current || !music.playing || !speakerOn) {
      audio.pause()
      return
    }
    if (audio.src !== current.previewUrl) {
      audio.src = current.previewUrl
      audio.load()
    }
    const localNow = Date.now() - clockOffset
    const elapsedMs = music.offsetMs ? music.offsetMs : Math.max(0, localNow - (music.startedAt || localNow))
    const target = (elapsedMs / 1000) % PREVIEW_LEN
    const sync = () => {
      if (Math.abs(audio.currentTime - target) > 1.4) {
        try { audio.currentTime = Math.min(target, PREVIEW_LEN - 0.5) } catch { /* ignore */ }
      }
      audio.play().then(() => setBlocked(false)).catch(() => setBlocked(true))
    }
    if (audio.readyState >= 1) sync()
    else audio.addEventListener('loadedmetadata', sync, { once: true })
    return () => audio.removeEventListener('loadedmetadata', sync)
  }, [current?.previewUrl, music.playing, music.startedAt, music.offsetMs, speakerOn, clockOffset])

  // Advance the shared queue from the clock even if this phone's speaker is muted.
  useEffect(() => {
    if (!current || !music.playing) return
    if (isRoom && role !== 'host') return
    const localNow = Date.now() - clockOffset
    const elapsedMs = (music.offsetMs || 0) + Math.max(0, localNow - (music.startedAt || localNow))
    const remaining = Math.max(250, PREVIEW_LEN * 1000 - elapsedMs)
    const t = window.setTimeout(() => musicDispatch({ type: 'NEXT' }), remaining)
    return () => window.clearTimeout(t)
  }, [current?.previewUrl, music.playing, music.startedAt, music.offsetMs, isRoom, role, clockOffset, musicDispatch])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const tick = window.setInterval(() => {
      if (audio.currentTime >= PREVIEW_LEN - 0.3) audio.pause()
      setProgress(audio.currentTime || 0)
    }, 400)
    return () => window.clearInterval(tick)
  }, [])

  useEffect(() => () => abortRef.current?.abort(), [])

  const runSearch = async (q) => {
    const term = String(q || '').trim()
    if (!term) return
    setQuery(term)
    setLoading(true)
    setError('')
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      const songs = await searchSongs(term, ctrl.signal)
      setResults(songs)
      if (!songs.length) setError('No songs with previews found — try another search.')
    } catch (e) {
      if (e.name !== 'AbortError') {
        setError(e.message || 'Search failed. Check your internet connection.')
        setResults([])
      }
    } finally {
      if (!ctrl.signal.aborted) setLoading(false)
    }
  }

  const addTrack = (track) => {
    const wasEmpty = music.queue.length === 0
    musicDispatch({ type: 'ADD', track })
    if (wasEmpty) {
      musicDispatch({ type: 'PLAY_AT', index: 0, startedAt: Date.now() })
    }
    play('complete')
    notify(`Added "${track.title}" to the playlist 🎵`, '🎶')
  }

  const togglePlay = () => {
    if (!current) {
      setOpen(true)
      return
    }
    play('click')
    if (music.playing) musicDispatch({ type: 'PAUSE' })
    else musicDispatch({ type: 'PLAY_AT', index: music.index, startedAt: Date.now(), offsetMs: music.offsetMs || 0 })
  }

  const toggleSpeaker = () => {
    sound.unlock()
    setSpeakerOn((v) => !v)
    if (!speakerOn) setBlocked(false)
    play('click')
  }

  const clearQueue = () => {
    musicDispatch({ type: 'CLEAR' })
    play('click')
    notify('Playlist cleared.', '🧹')
  }

  return (
    <>
      <div className="music-dock">
        <AnimatePresence>
          {current && (
            <motion.div
              className="glass-soft music-mini"
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
            >
              <img className="music-mini-art" src={current.artwork} alt="" />
              <div className="music-mini-info">
                <strong>{current.title}</strong>
                <span>{current.artist}</span>
              </div>
              <button className="btn-icon" onClick={togglePlay} aria-label={music.playing ? 'Pause song' : 'Play song'}>
                {music.playing ? <Pause size={16} /> : <Play size={16} />}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <button
          className={`music-dock-btn ${music.playing ? 'playing' : ''}`}
          onClick={() => { setOpen(true); play('click') }}
          title="Date night playlist"
          aria-label="Open date night playlist"
        >
          <Disc3 size={19} className={music.playing ? 'spin-slow' : ''} />
          <span>Playlist</span>
          {music.queue.length > 0 && <em>{music.queue.length}</em>}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div className="overlay music-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.div
              className="glass music-panel"
              initial={{ opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="music-head">
                <div>
                  <span className="eyebrow"><Music2 size={12} /> Date Night Playlist</span>
                  <h2 className="modal-title" style={{ margin: '6px 0 0' }}>Songs to play together</h2>
                </div>
                <button className="btn-icon" onClick={() => setOpen(false)} aria-label="Close playlist">
                  <X size={18} />
                </button>
              </div>

              {isRoom && (
                <div className="music-sync-note">
                  <span className={`room-dot ${isConnected ? 'on' : ''}`} />
                  {isConnected
                    ? `Shared live with ${partner?.name || 'your partner'} — add songs from either phone`
                    : 'Reconnecting to your partner…'}
                </div>
              )}

              {/* Now playing */}
              <div className="music-now">
                {current ? (
                  <>
                    <img className="music-now-art" src={current.artwork} alt="" />
                    <div className="music-now-info">
                      <strong>{current.title}</strong>
                      <span>{current.artist} · 30s preview</span>
                      <div className="music-progress">
                        <div className="music-progress-fill" style={{ width: `${Math.min(100, (progress / PREVIEW_LEN) * 100)}%` }} />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="music-now-empty">
                    <ListMusic size={20} />
                    <span>No song yet — search popular hits below and add one!</span>
                  </div>
                )}
              </div>

              <div className="music-transport">
                <button
                  className={`chip ${speakerOn ? 'active' : ''}`}
                  onClick={toggleSpeaker}
                  title="Play audio on this phone"
                >
                  {speakerOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  {speakerOn ? 'Sound on this phone' : 'Play on this phone'}
                </button>
                <div className="music-transport-btns">
                  <button className="btn-icon" disabled={!current} onClick={() => musicDispatch({ type: 'PREV' })} aria-label="Previous song">
                    <SkipBack size={17} />
                  </button>
                  <button className="music-play-btn" onClick={togglePlay} aria-label={music.playing ? 'Pause' : 'Play'}>
                    {music.playing ? <Pause size={20} /> : <Play size={20} />}
                  </button>
                  <button className="btn-icon" disabled={!current} onClick={() => musicDispatch({ type: 'NEXT' })} aria-label="Next song">
                    <SkipForward size={17} />
                  </button>
                </div>
              </div>

              {blocked && speakerOn && (
                <div className="music-warning">
                  Your phone blocked autoplay — tap the ▶ button to start the song.
                </div>
              )}

              {/* Search */}
              <form
                className="music-search"
                onSubmit={(e) => { e.preventDefault(); runSearch(query) }}
              >
                <Search size={17} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a song or artist…"
                  aria-label="Search songs"
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={loading || !query.trim()}>
                  {loading ? <Loader2 size={15} className="spin" /> : 'Search'}
                </button>
              </form>

              <div className="chip-row music-presets">
                {POPULAR_PRESETS.map((p) => (
                  <button key={p.label} className={`chip ${query === p.query ? 'active' : ''}`} onClick={() => runSearch(p.query)}>
                    {p.label}
                  </button>
                ))}
              </div>

              {error && <div className="music-warning">{error}</div>}

              {loading && <div className="music-loading"><Loader2 size={20} className="spin" /> Finding popular songs…</div>}

              {!!results.length && (
                <div className="music-section">
                  <div className="music-section-title">Search results <small>30s previews</small></div>
                  <div className="music-list">
                    {results.map((track) => (
                      <div className="music-row" key={track.id}>
                        <img src={track.artwork} alt="" className="music-row-art" />
                        <div className="music-row-info">
                          <strong>{track.title}</strong>
                          <span>{track.artist}</span>
                        </div>
                        <button className="btn-icon music-add" onClick={() => addTrack(track)} title="Add to playlist" aria-label={`Add ${track.title}`}>
                          <Plus size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Queue */}
              <div className="music-section">
                <div className="music-section-title">
                  Up Next <small>{music.queue.length} song{music.queue.length === 1 ? '' : 's'}</small>
                  {!!music.queue.length && (
                    <button className="music-clear" onClick={clearQueue}>Clear</button>
                  )}
                </div>
                {!music.queue.length ? (
                  <div className="music-empty">Your shared queue is empty.</div>
                ) : (
                  <div className="music-list">
                    {music.queue.map((track, i) => (
                      <div className={`music-row ${i === music.index ? 'current' : ''}`} key={`${track.id}-${i}`}>
                        <span className="music-row-num">{i + 1}</span>
                        <img src={track.artwork} alt="" className="music-row-art" />
                        <div className="music-row-info">
                          <strong>{track.title}</strong>
                          <span>{track.artist}</span>
                        </div>
                        <button
                          className="btn-icon music-add"
                          onClick={() => musicDispatch({ type: 'PLAY_AT', index: i, startedAt: Date.now() })}
                          title="Play now"
                          aria-label={`Play ${track.title}`}
                        >
                          <Play size={15} />
                        </button>
                        <button
                          className="btn-icon music-add"
                          onClick={() => musicDispatch({ type: 'REMOVE', index: i })}
                          title="Remove"
                          aria-label={`Remove ${track.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
