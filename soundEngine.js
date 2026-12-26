// Original, procedurally synthesized audio — no external assets, no autoplay.
// Every sound is created with the Web Audio API after the first user interaction.

class SoundEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.sfxBus = null
    this.musicBus = null
    this.musicEnabled = true
    this.sfxEnabled = true
    this.volume = 0.65
    this.musicTimer = null
    this.musicStep = 0
    this.unlocked = false
    this.noiseBuffer = null
  }

  unlock() {
    if (typeof window === 'undefined') return
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return
      this.ctx = new AudioCtx()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.volume
      this.master.connect(this.ctx.destination)

      this.sfxBus = this.ctx.createGain()
      this.sfxBus.gain.value = this.sfxEnabled ? 1 : 0
      this.sfxBus.connect(this.master)

      this.musicBus = this.ctx.createGain()
      this.musicBus.gain.value = 0
      this.musicBus.connect(this.master)

      // Reusable noise buffer for card swooshes, crackle, clicks
      const len = this.ctx.sampleRate * 1.5
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const data = this.noiseBuffer.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    this.unlocked = true
    if (this.musicEnabled) this.startMusic()
  }

  setSettings({ musicEnabled, sfxEnabled, volume }) {
    if (typeof musicEnabled === 'boolean') this.musicEnabled = musicEnabled
    if (typeof sfxEnabled === 'boolean') this.sfxEnabled = sfxEnabled
    if (typeof volume === 'number') this.volume = Math.max(0, Math.min(1, volume))

    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.volume, now, 0.04)
    this.sfxBus.gain.setTargetAtTime(this.sfxEnabled ? 1 : 0, now, 0.04)
    this.musicBus.gain.setTargetAtTime(this.musicEnabled && !this.ducked ? 0.28 : 0, now, 0.25)

    if (this.musicEnabled && this.unlocked) this.startMusic()
    else if (!this.musicEnabled) this.stopMusic()
  }

  // Temporarily silence the generative lo-fi loop while a real song preview plays.
  duckMusic(ducked) {
    this.ducked = Boolean(ducked)
    if (this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.musicEnabled && !this.ducked ? 0.28 : 0, this.ctx.currentTime, 0.2)
    }
  }

  // ---- primitives -------------------------------------------------------
  tone({ freq = 440, type = 'sine', dur = 0.15, gain = 0.2, delay = 0, slideTo = null, bus = 'sfx', attack = 0.008 }) {
    if (!this.ctx) return
    const t = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    const env = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(gain, t + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(env)
    env.connect(bus === 'music' ? this.musicBus : this.sfxBus)
    osc.start(t)
    osc.stop(t + dur + 0.03)
  }

  noise({ dur = 0.08, gain = 0.12, delay = 0, filterFreq = 1600, filterType = 'bandpass', q = 1.2, bus = 'sfx' }) {
    if (!this.ctx || !this.noiseBuffer) return
    const t = this.ctx.currentTime + delay
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const filter = this.ctx.createBiquadFilter()
    filter.type = filterType
    filter.frequency.setValueAtTime(filterFreq, t)
    filter.Q.value = q
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(gain, t + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filter)
    filter.connect(env)
    env.connect(bus === 'music' ? this.musicBus : this.sfxBus)
    src.start(t, Math.random() * 0.5, dur + 0.02)
  }

  // ---- sound effects ---------------------------------------------------
  play(name) {
    if (!this.ctx || !this.unlocked || !this.sfxEnabled) return
    try {
      switch (name) {
        case 'click':
          this.tone({ freq: 620, slideTo: 880, type: 'triangle', dur: 0.065, gain: 0.14 })
          break
        case 'hover':
          this.tone({ freq: 980, type: 'sine', dur: 0.035, gain: 0.035 })
          break
        case 'shuffle':
          for (let i = 0; i < 7; i++) {
            this.noise({ dur: 0.045, gain: 0.1, delay: i * 0.048, filterFreq: 1100 + i * 220, q: 0.9 })
          }
          break
        case 'deal':
          this.noise({ dur: 0.09, gain: 0.11, filterFreq: 2200, q: 0.7 })
          this.tone({ freq: 320, slideTo: 520, type: 'triangle', dur: 0.08, gain: 0.07 })
          break
        case 'place':
          this.noise({ dur: 0.075, gain: 0.18, filterFreq: 950, q: 0.8 })
          this.tone({ freq: 190, slideTo: 95, type: 'sine', dur: 0.12, gain: 0.18 })
          this.tone({ freq: 780, type: 'triangle', dur: 0.045, gain: 0.05, delay: 0.01 })
          break
        case 'flip':
          this.noise({ dur: 0.11, gain: 0.1, filterFreq: 3400, q: 1.6 })
          this.tone({ freq: 520, slideTo: 940, type: 'sine', dur: 0.09, gain: 0.06 })
          break
        case 'turn':
          this.tone({ freq: 523.25, type: 'sine', dur: 0.16, gain: 0.12 })
          this.tone({ freq: 659.25, type: 'sine', dur: 0.22, gain: 0.12, delay: 0.09 })
          break
        case 'uno':
          this.tone({ freq: 523.25, type: 'triangle', dur: 0.14, gain: 0.18 })
          this.tone({ freq: 659.25, type: 'triangle', dur: 0.14, gain: 0.18, delay: 0.1 })
          this.tone({ freq: 880, type: 'triangle', dur: 0.32, gain: 0.2, delay: 0.2 })
          this.tone({ freq: 1318.5, type: 'sine', dur: 0.35, gain: 0.1, delay: 0.22 })
          break
        case 'win': {
          const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
          notes.forEach((f, i) => {
            this.tone({ freq: f, type: 'triangle', dur: 0.4, gain: 0.15, delay: i * 0.095 })
            this.tone({ freq: f * 2, type: 'sine', dur: 0.22, gain: 0.045, delay: i * 0.095 })
          })
          this.noise({ dur: 0.5, gain: 0.07, delay: 0.35, filterFreq: 5200, q: 0.5 })
          break
        }
        case 'wrong':
          this.tone({ freq: 230, slideTo: 165, type: 'sawtooth', dur: 0.18, gain: 0.075 })
          break
        case 'challenge':
          this.tone({ freq: 587.33, type: 'sine', dur: 0.18, gain: 0.13 })
          this.tone({ freq: 880, type: 'sine', dur: 0.3, gain: 0.13, delay: 0.1 })
          break
        case 'reveal':
          this.tone({ freq: 440, slideTo: 880, type: 'sine', dur: 0.28, gain: 0.1 })
          this.noise({ dur: 0.25, gain: 0.05, filterFreq: 4200, q: 0.7 })
          break
        case 'tick':
          this.tone({ freq: 900, type: 'triangle', dur: 0.055, gain: 0.1 })
          break
        case 'complete':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
            this.tone({ freq: f, type: 'triangle', dur: 0.45, gain: 0.14, delay: i * 0.07 })
          )
          break
        default:
          this.tone({ freq: 660, type: 'sine', dur: 0.1, gain: 0.1 })
      }
    } catch {
      // Audio should never break gameplay
    }
  }

  // ---- romantic lo-fi generative loop ---------------------------------
  startMusic() {
    if (!this.ctx || !this.musicEnabled || this.musicTimer) return
    this.musicBus.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.45)

    // Warm 4-chord progression in Db major (lo-fi lounge feel)
    const chords = [
      [277.18, 349.23, 415.30, 523.25], // Dbmaj7
      [233.08, 277.18, 349.23, 415.30], // Bbm7
      [311.13, 369.99, 466.16, 554.37], // Ebm7
      [207.65, 261.63, 311.13, 392.00], // Ab7
    ]
    const melody = [554.37, 622.25, 698.46, 831.31, 698.46, 622.25, 554.37, 466.16]
    const barMs = 3100

    const playBar = () => {
      if (!this.ctx || !this.musicEnabled) return
      const chord = chords[this.musicStep % chords.length]
      const t = this.ctx.currentTime

      // Soft pad through lowpass
      chord.forEach((f, i) => {
        const osc = this.ctx.createOscillator()
        const lp = this.ctx.createBiquadFilter()
        const g = this.ctx.createGain()
        osc.type = i === 0 ? 'sine' : 'triangle'
        osc.frequency.value = f
        osc.detune.value = (i - 1.5) * 5
        lp.type = 'lowpass'
        lp.frequency.value = 900
        g.gain.setValueAtTime(0.0001, t)
        g.gain.linearRampToValueAtTime(0.055, t + 0.55)
        g.gain.setValueAtTime(0.05, t + 2.2)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.0)
        osc.connect(lp)
        lp.connect(g)
        g.connect(this.musicBus)
        osc.start(t)
        osc.stop(t + 3.05)
      })

      // Gentle bass note
      this.tone({ freq: chord[0] / 2, type: 'sine', dur: 2.4, gain: 0.08, bus: 'music', attack: 0.05 })

      // Sparse music-box melody
      const note = melody[this.musicStep % melody.length]
      this.tone({ freq: note, type: 'sine', dur: 1.1, gain: 0.045, delay: 0.35, bus: 'music', attack: 0.02 })
      if (this.musicStep % 2 === 0) {
        this.tone({ freq: melody[(this.musicStep + 2) % melody.length], type: 'sine', dur: 0.9, gain: 0.035, delay: 1.65, bus: 'music', attack: 0.02 })
      }

      // Subtle lo-fi vinyl texture
      this.noise({ dur: 0.35, gain: 0.012, filterFreq: 2600, q: 0.4, bus: 'music' })
      this.musicStep++
    }

    playBar()
    this.musicTimer = window.setInterval(playBar, barMs)
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer)
      this.musicTimer = null
    }
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15)
    }
  }
}

export const sound = new SoundEngine()
