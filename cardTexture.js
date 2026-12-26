import * as THREE from 'three'
import { COLOR_HEX, isWild } from './unoLogic'

const W = 512
const H = 736
const cache = new Map()

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function heartPath(ctx, cx, cy, s) {
  ctx.beginPath()
  ctx.moveTo(cx, cy + s * 0.42)
  ctx.bezierCurveTo(cx - s * 1.1, cy - s * 0.25, cx - s * 0.62, cy - s * 1.05, cx, cy - s * 0.42)
  ctx.bezierCurveTo(cx + s * 0.62, cy - s * 1.05, cx + s * 1.1, cy - s * 0.25, cx, cy + s * 0.42)
  ctx.closePath()
}

function makeTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

function drawCorner(ctx, label, color, flipped = false) {
  ctx.save()
  if (flipped) {
    ctx.translate(W, H)
    ctx.rotate(Math.PI)
  }
  ctx.fillStyle = color
  ctx.font = '800 56px Outfit, Arial, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.lineWidth = 7
  ctx.strokeStyle = '#201636'
  ctx.strokeText(label, 30, 22)
  ctx.fillText(label, 30, 22)
  // tiny oval behind corner glyph
  ctx.restore()
}

function drawCenterGlyph(ctx, card) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  if (card.type === 'number') {
    ctx.font = '800 232px Outfit, Arial, sans-serif'
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 8
    ctx.lineWidth = 14
    ctx.strokeStyle = '#1a1230'
    ctx.strokeText(card.value, 0, 12)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(card.value, 0, 12)
  } else if (card.value === 'skip') {
    ctx.lineWidth = 26
    ctx.strokeStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.arc(0, 0, 88, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-64, 64)
    ctx.lineTo(64, -64)
    ctx.stroke()
  } else if (card.value === 'reverse') {
    ctx.strokeStyle = '#ffffff'
    ctx.fillStyle = '#ffffff'
    ctx.lineWidth = 22
    ctx.lineCap = 'round'
    ctx.shadowColor = 'rgba(0,0,0,0.3)'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.arc(0, -8, 78, Math.PI * 0.85, Math.PI * 1.92)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(64, -88)
    ctx.lineTo(92, -34)
    ctx.lineTo(32, -44)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 8, 78, Math.PI * -0.08, Math.PI * 0.92)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-64, 88)
    ctx.lineTo(-92, 34)
    ctx.lineTo(-32, 44)
    ctx.closePath()
    ctx.fill()
  } else if (card.value === 'draw2') {
    ctx.save()
    ctx.rotate(-0.18)
    roundedRect(ctx, -92, -100, 108, 156, 14)
    ctx.fillStyle = '#fff3c4'
    ctx.strokeStyle = '#1a1230'
    ctx.lineWidth = 10
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.rotate(0.16)
    roundedRect(ctx, -16, -76, 108, 156, 14)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#1a1230'
    ctx.lineWidth = 10
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    ctx.font = '800 74px Outfit, Arial, sans-serif'
    ctx.lineWidth = 10
    ctx.strokeStyle = '#1a1230'
    ctx.fillStyle = '#ff3d6e'
    ctx.strokeText('+2', 0, 6)
    ctx.fillText('+2', 0, 6)
  } else if (card.type === 'wild') {
    const quad = [
      ['#ff4d6d', -170, -220],
      ['#3a9dff', 0, -220],
      ['#34d399', -170, 0],
      ['#ffc93c', 0, 0],
    ]
    quad.forEach(([c, x, y]) => {
      ctx.fillStyle = c
      ctx.fillRect(x, y, 172, 222)
    })
    ctx.font = '800 68px Outfit, Arial, sans-serif'
    ctx.lineWidth = 12
    ctx.strokeStyle = '#19112b'
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 14
    const label = card.value === 'wild4' ? '+4' : 'WILD'
    ctx.strokeText(label, 0, 6)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(label, 0, 6)
  }
  ctx.restore()
}

export function getCardTexture(card) {
  const key = isWild(card) ? card.value : `${card.color}-${card.value}`
  if (cache.has(key)) return cache.get(key)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, W, H)

  // Ivory card body with rounded corners
  roundedRect(ctx, 6, 6, W - 12, H - 12, 44)
  const base = ctx.createLinearGradient(0, 0, W, H)
  base.addColorStop(0, '#fffdfa')
  base.addColorStop(1, '#f2ecf7')
  ctx.fillStyle = base
  ctx.fill()
  ctx.lineWidth = 8
  ctx.strokeStyle = '#211735'
  ctx.stroke()

  // Inner subtle sheen
  ctx.save()
  roundedRect(ctx, 14, 14, W - 28, H - 28, 38)
  ctx.clip()
  const sheen = ctx.createLinearGradient(0, 0, W * 0.8, H)
  sheen.addColorStop(0, 'rgba(255,255,255,0.85)')
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)')
  sheen.addColorStop(1, 'rgba(180,160,220,0.16)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  // Center tilted oval
  ctx.save()
  ctx.translate(W / 2, H / 2 - 6)
  ctx.rotate(-0.34)
  ctx.beginPath()
  ctx.ellipse(0, 0, 158, 222, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 16
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  ctx.save()
  ctx.clip()
  if (isWild(card)) {
    const colors = ['#ff4d6d', '#3a9dff', '#34d399', '#ffc93c']
    colors.forEach((c, i) => {
      const col = i % 2
      const row = Math.floor(i / 2)
      ctx.fillStyle = c
      ctx.fillRect(-170 + col * 170, -230 + row * 230, 172, 232)
    })
  } else {
    const hex = COLOR_HEX[card.color] || '#ff7eb6'
    const grad = ctx.createLinearGradient(-150, -220, 150, 220)
    grad.addColorStop(0, hex)
    grad.addColorStop(1, shade(hex, -24))
    ctx.fillStyle = grad
    ctx.fillRect(-180, -240, 360, 480)
  }
  drawCenterGlyph(ctx, card)
  ctx.restore()
  ctx.restore()

  // Corner labels
  const corner = card.value === 'skip' ? '⊘' : card.value === 'reverse' ? '⇄' : card.value === 'draw2' ? '+2' : card.value === 'wild4' ? '+4' : card.value === 'wild' ? 'W' : card.value
  const cornerColor = card.type === 'wild' ? '#201636' : COLOR_HEX[card.color]
  drawCorner(ctx, corner, cornerColor)
  drawCorner(ctx, corner, cornerColor, true)

  // Branding
  ctx.fillStyle = 'rgba(38, 24, 66, 0.65)'
  ctx.font = '700 22px Outfit, Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('P L A Y D A T E  ♥', W / 2, H - 34)

  const tex = makeTexture(canvas)
  cache.set(key, tex)
  return tex
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.max(0, Math.min(255, (n >> 16) + amt))
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt))
  const b = Math.max(0, Math.min(255, (n & 255) + amt))
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

export function getBackTexture() {
  if (cache.has('BACK')) return cache.get('BACK')
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  roundedRect(ctx, 4, 4, W - 8, H - 8, 44)
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#1d103a')
  bg.addColorStop(0.5, '#120b29')
  bg.addColorStop(1, '#241144')
  ctx.fillStyle = bg
  ctx.fill()

  // Neon gradient rim
  const rim = ctx.createLinearGradient(0, 0, W, H)
  rim.addColorStop(0, '#ff7eb6')
  rim.addColorStop(0.5, '#9b6bff')
  rim.addColorStop(1, '#6cd4ff')
  ctx.lineWidth = 14
  ctx.strokeStyle = rim
  ctx.stroke()

  // Inner dashed frame
  ctx.save()
  roundedRect(ctx, 34, 34, W - 68, H - 68, 28)
  ctx.setLineDash([10, 12])
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.stroke()
  ctx.restore()

  // Glowing heart emblem
  ctx.save()
  ctx.shadowColor = 'rgba(255, 126, 182, 0.85)'
  ctx.shadowBlur = 36
  heartPath(ctx, W / 2, H / 2 - 20, 108)
  const hg = ctx.createLinearGradient(W / 2 - 100, H / 2 - 120, W / 2 + 100, H / 2 + 80)
  hg.addColorStop(0, '#ff9ec5')
  hg.addColorStop(1, '#a46bff')
  ctx.fillStyle = hg
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = '#ffd7e9'
  ctx.font = '700 34px Outfit, Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('PLAYDATE', W / 2, H / 2 + 152)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.font = '600 20px Outfit, Arial, sans-serif'
  ctx.fillText('♥  FOR TWO  ♥', W / 2, H / 2 + 190)

  const tex = makeTexture(canvas)
  cache.set('BACK', tex)
  return tex
}
