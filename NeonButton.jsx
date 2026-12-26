import React from 'react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'

export default function NeonButton({
  children,
  variant = 'primary',
  size = '',
  glow = false,
  soundName = 'click',
  className = '',
  ...rest
}) {
  const { play } = useApp()
  return (
    <motion.button
      whileHover={rest.disabled ? undefined : { scale: 1.025 }}
      whileTap={rest.disabled ? undefined : { scale: 0.96 }}
      onPointerDown={() => play(soundName)}
      className={`btn btn-${variant} ${size ? `btn-${size}` : ''} ${glow ? 'glow-cta' : ''} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  )
}
