import React, { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'

export default function HeartBurst() {
  const { celebrateTick } = useApp()
  const [hearts, setHearts] = useState([])

  useEffect(() => {
    if (!celebrateTick) return
    const batch = Array.from({ length: 18 }, (_, i) => ({
      id: `${celebrateTick}-${i}`,
      left: `${44 + Math.random() * 12}%`,
      top: `${40 + Math.random() * 14}%`,
      dx: `${(Math.random() - 0.5) * 620}px`,
      dy: `${-160 - Math.random() * 340}px`,
      rot: `${(Math.random() - 0.5) * 540}deg`,
      dur: `${1.2 + Math.random() * 0.9}s`,
      color: i % 2 ? '#ff7eb6' : '#b58cff',
      glyph: i % 3 ? '💖' : '✨',
    }))
    setHearts(batch)
    const t = window.setTimeout(() => setHearts([]), 2300)
    return () => window.clearTimeout(t)
  }, [celebrateTick])

  return (
    <div className="heart-burst-layer" aria-hidden="true">
      {hearts.map((h) => (
        <span
          key={h.id}
          className="burst-heart"
          style={{
            left: h.left,
            top: h.top,
            color: h.color,
            '--dx': h.dx,
            '--dy': h.dy,
            '--rot': h.rot,
            '--dur': h.dur,
          }}
        >
          {h.glyph}
        </span>
      ))}
    </div>
  )
}
