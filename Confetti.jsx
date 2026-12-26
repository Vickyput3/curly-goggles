import React, { useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext'

const COLORS = ['#ff7eb6', '#9b6bff', '#6cd4ff', '#ffd58a', '#5be3b1', '#fff0f7']

export default function Confetti() {
  const { celebrateTick } = useApp()
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!celebrateTick) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let w, h
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.width = window.innerWidth * dpr
      h = canvas.height = window.innerHeight * dpr
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const parts = Array.from({ length: 130 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.7
      const speed = 5 + Math.random() * 11
      return {
        x: window.innerWidth * (0.25 + Math.random() * 0.5),
        y: window.innerHeight * (0.35 + Math.random() * 0.15),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.25,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        life: 1,
        shape: Math.random() > 0.4 ? 'rect' : 'heart',
      }
    })

    let raf
    const drawHeart = (x, y, s, rot, color) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rot)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, s * 0.35)
      ctx.bezierCurveTo(-s, -s * 0.25, -s * 0.55, -s, 0, -s * 0.4)
      ctx.bezierCurveTo(s * 0.55, -s, s, -s * 0.25, 0, s * 0.35)
      ctx.fill()
      ctx.restore()
    }

    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      let alive = false
      for (const p of parts) {
        p.vy += 0.24
        p.vx *= 0.992
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vrot
        p.life -= 0.007
        if (p.life > 0 && p.y < window.innerHeight + 40) {
          alive = true
          ctx.globalAlpha = Math.min(1, p.life * 1.6)
          if (p.shape === 'heart') drawHeart(p.x, p.y, p.size, p.rot, p.color)
          else {
            ctx.save()
            ctx.translate(p.x, p.y)
            ctx.rotate(p.rot)
            ctx.fillStyle = p.color
            ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66)
            ctx.restore()
          }
        }
      }
      ctx.globalAlpha = 1
      if (alive) raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [celebrateTick])

  return <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />
}
