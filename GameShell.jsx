import React from 'react'

export default function GameShell({ icon, title, subtitle, right, children }) {
  return (
    <div className="page-wrap">
      <div className="game-header">
        <div className="game-header-left">
          <div
            className="game-card-icon"
            style={{ '--card-accent': 'var(--pink)', '--card-icon-bg': 'rgba(255,126,182,0.16)', fontSize: '1.5rem' }}
          >
            {icon}
          </div>
          <div>
            <h1 className="game-title">{title}</h1>
            {subtitle && <span className="section-subtitle" style={{ fontSize: '0.85rem' }}>{subtitle}</span>}
          </div>
        </div>
        {right && <div className="action-row">{right}</div>}
      </div>
      <div className="game-stage">{children}</div>
    </div>
  )
}
