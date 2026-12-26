import React, { useMemo } from 'react'

const GLYPHS = ['♥', '✦', '♡', '✧', '♥', '⋆']

export default function AmbientBackground() {
  const particles = useMemo(() =>
    Array.from({ length: 26 }, (_, i) => ({
      id: i,
      glyph: GLYPHS[i % GLYPHS.length],
      left: `${(i * 37 + 7) % 100}%`,
      size: `${12 + (i * 7) % 15}px`,
      dur: `${12 + (i * 3) % 13}s`,
      delay: `${-(i * 1.37) % 18}s`,
      drift: `${(i % 2 ? 1 : -1) * (25 + (i * 11) % 65)}px`,
      color: i % 3 === 0 ? '#ff7eb6' : i % 3 === 1 ? '#b58cff' : '#6cd4ff',
    })), [])

  return (
    <div className="ambient-root" aria-hidden="true">
      <div className="ambient-grid" />
      <div className="ambient-orb a" />
      <div className="ambient-orb b" />
      <div className="ambient-orb c" />
      {particles.map((p) => (
        <span
          key={p.id}
          className="float-particle"
          style={{
            left: p.left,
            fontSize: p.size,
            color: p.color,
            '--dur': p.dur,
            '--delay': p.delay,
            '--drift': p.drift,
          }}
        >
          {p.glyph}
        </span>
      ))}
      <div className="ambient-vignette" />
    </div>
  )
}
