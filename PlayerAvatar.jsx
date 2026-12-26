import React from 'react'

export default function PlayerAvatar({ avatar, size = 'md', glow = false, className = '' }) {
  return (
    <span className={`avatar ${size} ${glow ? 'glow' : ''} ${className}`} aria-hidden="true">
      {avatar}
    </span>
  )
}
