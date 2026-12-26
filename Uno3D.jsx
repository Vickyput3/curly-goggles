import React, { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { getBackTexture, getCardTexture } from './cardTexture'
import { isPlayable } from './unoLogic'

const CARD_W = 1.22
const CARD_H = 1.76
const CARD_D = 0.045
const DECK_POS = [-1.12, 0.12, -0.38]
const DISCARD_POS = [1.12, 0.12, -0.38]
const PILE_ROT = [-1.16, 0, 0]
const SPAWN_DURATION = 620

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function CardFaces({ card, faceUp, playable = false, dimmed = false }) {
  const front = useMemo(() => getCardTexture(card), [card])
  const back = useMemo(() => getBackTexture(), [])
  return (
    <>
      <RoundedBox args={[CARD_W, CARD_H, CARD_D]} radius={0.05} smoothness={3} castShadow>
        <meshPhysicalMaterial
          color={dimmed ? '#b9aec9' : '#fbf8ff'}
          roughness={0.32}
          clearcoat={0.55}
          clearcoatRoughness={0.24}
        />
      </RoundedBox>
      <mesh position={[0, 0, CARD_D / 2 + 0.003]}>
        <planeGeometry args={[CARD_W - 0.012, CARD_H - 0.012]} />
        <meshPhysicalMaterial
          map={front}
          transparent
          alphaTest={0.06}
          roughness={0.22}
          clearcoat={0.85}
          clearcoatRoughness={0.15}
          emissive={playable ? '#ff7eb6' : '#000000'}
          emissiveIntensity={playable ? 0.16 : 0}
          color={dimmed ? '#9f93b2' : '#ffffff'}
        />
      </mesh>
      <mesh position={[0, 0, -CARD_D / 2 - 0.003]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[CARD_W - 0.012, CARD_H - 0.012]} />
        <meshPhysicalMaterial
          map={back}
          transparent
          alphaTest={0.06}
          roughness={0.28}
          clearcoat={0.7}
          clearcoatRoughness={0.2}
        />
      </mesh>
    </>
  )
}

function CardMesh({
  card,
  position,
  rotation,
  scale = 1,
  faceUp,
  spawnAt = 0,
  playable = false,
  dimmed = false,
  interactive = false,
  onPlay,
  onHover,
  onReject,
}) {
  const outer = useRef()
  const inner = useRef()
  const [hovered, setHovered] = useState(false)
  const hoverT = useRef(0)

  useFrame((_, delta) => {
    if (!outer.current || !inner.current) return
    const now = performance.now()
    // Ignore spawn timestamps from the other phone's clock (different performance.now() epoch).
    const activeSpawn = spawnAt > 0 && spawnAt <= now + 80 ? spawnAt : 0
    const raw = activeSpawn > 0 ? Math.min(1, Math.max(0, (now - activeSpawn) / SPAWN_DURATION)) : 1
    const p = easeOutCubic(raw)

    const lift = interactive && hovered && raw >= 1 ? 1 : 0
    hoverT.current = THREE.MathUtils.lerp(hoverT.current, lift, Math.min(1, delta * 12))
    const h = hoverT.current

    const tx = THREE.MathUtils.lerp(DECK_POS[0], position[0], p)
    const ty = THREE.MathUtils.lerp(DECK_POS[1], position[1] + h * 0.36 + Math.sin(p * Math.PI) * 0.85, p)
    const tz = THREE.MathUtils.lerp(DECK_POS[2], position[2] + h * 0.18, p)

    outer.current.position.set(tx, ty, tz)
    outer.current.rotation.set(
      THREE.MathUtils.lerp(PILE_ROT[0], rotation[0] + h * 0.12, p),
      THREE.MathUtils.lerp(Math.PI, rotation[1], p),
      THREE.MathUtils.lerp(0, rotation[2] * (1 - h * 0.3), p)
    )
    const s = scale * THREE.MathUtils.lerp(0.9, 1 + h * 0.13, p)
    outer.current.scale.setScalar(s)

    // Flip from face-down at the deck to the target orientation
    const startFlip = Math.PI
    const endFlip = faceUp ? 0 : Math.PI
    inner.current.rotation.y = THREE.MathUtils.lerp(startFlip, endFlip, p)
  })

  return (
    <group
      ref={outer}
      onPointerOver={(e) => {
        if (!interactive) return
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = playable ? 'pointer' : 'not-allowed'
        onHover?.(playable)
      }}
      onPointerOut={(e) => {
        if (!interactive) return
        e.stopPropagation()
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
      onClick={(e) => {
        if (!interactive) return
        e.stopPropagation()
        if (playable) onPlay?.(card)
        else onReject?.(card)
      }}
    >
      <group ref={inner}>
        <CardFaces card={card} faceUp={faceUp} playable={playable && hovered} dimmed={dimmed || (interactive && !playable)} />
      </group>
    </group>
  )
}

function Pile({ position, count, card, faceUp, rotation = PILE_ROT, onClick, interactive = false }) {
  const [hovered, setHovered] = useState(false)
  const back = useMemo(() => getBackTexture(), [])
  const front = useMemo(() => (card ? getCardTexture(card) : null), [card])
  const layers = Math.min(5, Math.max(1, Math.ceil(count / 9)))

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        if (!interactive) return
        e.stopPropagation()
        onClick?.()
      }}
      onPointerOver={(e) => {
        if (!interactive) return
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={(e) => {
        if (!interactive) return
        e.stopPropagation()
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      {Array.from({ length: layers }, (_, i) => (
        <group key={i} position={[(i - layers / 2) * 0.012, 0.012 * (layers - i), 0]}>
          <RoundedBox args={[CARD_W, CARD_H, CARD_D]} radius={0.05} smoothness={2} castShadow receiveShadow>
            <meshPhysicalMaterial color="#f6f1ff" roughness={0.35} />
          </RoundedBox>
          <mesh position={[0, 0, CARD_D / 2 + 0.003]}>
            <planeGeometry args={[CARD_W - 0.012, CARD_H - 0.012]} />
            <meshPhysicalMaterial map={faceUp && i === layers - 1 && front ? front : back} transparent alphaTest={0.06} roughness={0.25} clearcoat={0.7} />
          </mesh>
        </group>
      ))}
      {interactive && (
        <mesh position={[0, 0, -0.06]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.08 + (hovered ? 0.08 : 0), 1.15 + (hovered ? 0.08 : 0), 48]} />
          <meshBasicMaterial color={hovered ? '#ff9ec5' : '#9b6bff'} transparent opacity={hovered ? 0.85 : 0.38} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

function FlyingCard({ flight, onDone }) {
  const outer = useRef()
  const inner = useRef()
  const done = useRef(false)
  const start = useRef(performance.now())

  useFrame(() => {
    if (!outer.current || !inner.current) return
    const t = Math.min(1, Math.max(0, (performance.now() - start.current) / (flight.duration || 520)))
    const p = easeInOutCubic(t)
    outer.current.position.set(
      THREE.MathUtils.lerp(flight.from[0], flight.to[0], p),
      THREE.MathUtils.lerp(flight.from[1], flight.to[1], p) + Math.sin(p * Math.PI) * 0.95,
      THREE.MathUtils.lerp(flight.from[2], flight.to[2], p)
    )
    outer.current.rotation.set(
      THREE.MathUtils.lerp(flight.fromRotation[0], flight.toRotation[0], p),
      THREE.MathUtils.lerp(flight.fromRotation[1], flight.toRotation[1], p),
      THREE.MathUtils.lerp(flight.fromRotation[2], flight.toRotation[2], p)
    )
    inner.current.rotation.y = flight.flip === false ? 0 : p * Math.PI * 2
    outer.current.scale.setScalar(THREE.MathUtils.lerp(1, 0.96, p))
    if (t >= 1 && !done.current) {
      done.current = true
      onDone?.()
    }
  })

  return (
    <group ref={outer}>
      <group ref={inner}>
        <CardFaces card={flight.card} faceUp />
      </group>
    </group>
  )
}

function TableSurface() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 768
    const g = c.getContext('2d')
    const bg = g.createRadialGradient(512, 340, 60, 512, 384, 620)
    bg.addColorStop(0, '#33205d')
    bg.addColorStop(0.55, '#211442')
    bg.addColorStop(1, '#120a28')
    g.fillStyle = bg
    g.fillRect(0, 0, 1024, 768)

    // Felt texture speckle
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)'
      g.fillRect(Math.random() * 1024, Math.random() * 768, 2, 2)
    }
    // Glowing lounge rings
    g.strokeStyle = 'rgba(255, 126, 182, 0.16)'
    g.lineWidth = 4
    g.beginPath()
    g.ellipse(512, 350, 320, 210, 0, 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = 'rgba(155, 107, 255, 0.14)'
    g.lineWidth = 2
    g.beginPath()
    g.ellipse(512, 350, 355, 235, 0, 0, Math.PI * 2)
    g.stroke()
    // Watermark
    g.fillStyle = 'rgba(255, 255, 255, 0.05)'
    g.font = '700 64px Georgia, serif'
    g.textAlign = 'center'
    g.fillText('PLAYDATE  ♥', 512, 380)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, -0.1]} receiveShadow>
        <planeGeometry args={[8.6, 6.6]} />
        <meshStandardMaterial map={tex} roughness={0.9} metalness={0.05} />
      </mesh>
      {/* Neon rim on table edges */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -0.1]}>
        <ringGeometry args={[4.35, 4.42, 64]} />
        <meshBasicMaterial color="#ff7eb6" transparent opacity={0.16} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function layoutHand(n, baseZ, baseY, maxWidth, spacingCap, rotFactor) {
  const spacing = Math.min(spacingCap, maxWidth / Math.max(n, 1))
  return Array.from({ length: n }, (_, i) => {
    const norm = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
    return {
      position: [(i - (n - 1) / 2) * spacing, baseY - Math.abs(norm) * 0.05, baseZ + Math.abs(norm) * 0.13],
      rotation: [-0.72, 0, -norm * rotFactor],
    }
  })
}

function UnoScene({ game, viewPlayer = 0, revealed, flying, onPlayCard, onDraw, onReject, onFlightDone, canDraw }) {
  const { size } = useThree()
  const aspect = size.width / Math.max(1, size.height)
  const scale = Math.min(1, Math.max(0.52, aspect / 1.28))
  const top = game.discard[game.discard.length - 1]
  const isMyTurn = game.turn === viewPlayer
  const activeHand = game.hands[viewPlayer]
  const opponentHand = game.hands[1 - viewPlayer]
  const showHand = revealed || game.winner !== null

  const handLayout = useMemo(() => layoutHand(activeHand.length, 2.25, 0.12, 5.5, 0.64, 0.15), [activeHand.length])
  const oppLayout = useMemo(() => layoutHand(opponentHand.length, -2.35, 0.26, 3.4, 0.32, 0.09), [opponentHand.length])

  const discardCards = flying ? game.discard.slice(0, -1) : game.discard
  const discardTop = discardCards[discardCards.length - 1]

  return (
    <>
      <color attach="background" args={['#0c071b']} />
      <ambientLight intensity={1.15} />
      <hemisphereLight args={['#ffd9ef', '#1a0e33', 0.55]} />
      <directionalLight position={[3.5, 9, 5]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} />
      <pointLight position={[-4, 3.2, 2.5]} color="#ff7eb6" intensity={24} distance={13} decay={2} />
      <pointLight position={[4, 3.2, -3]} color="#9b6bff" intensity={22} distance={13} decay={2} />
      <pointLight position={[0, 4.5, 1]} color="#6cd4ff" intensity={9} distance={11} decay={2} />

      <group scale={scale}>
        <TableSurface />

        <Pile
          position={DECK_POS}
          count={game.deck.length}
          card={null}
          faceUp={false}
          interactive={canDraw}
          onClick={onDraw}
        />
        <Pile
          position={DISCARD_POS}
          count={discardCards.length}
          card={discardTop}
          faceUp
          rotation={[PILE_ROT[0], 0, 0.06]}
        />

        {/* Opponent cards: always face-down */}
        {opponentHand.map((card, i) => (
          <CardMesh
            key={card.id}
            card={card}
            position={oppLayout[i].position}
            rotation={oppLayout[i].rotation}
            scale={0.78}
            faceUp={false}
            spawnAt={card.spawnAt}
          />
        ))}

        {/* This phone's own hand */}
        {activeHand.map((card, i) => {
          const wild4Blocked = card.value === 'wild4' &&
            activeHand.some((c) => c.type !== 'wild' && c.color === game.activeColor)
          const playable = showHand && isMyTurn && game.winner === null &&
            isPlayable(card, top, game.activeColor) && !wild4Blocked
          const interactive = showHand && isMyTurn && game.winner === null
          return (
            <CardMesh
              key={card.id}
              card={card}
              position={handLayout[i].position}
              rotation={handLayout[i].rotation}
              faceUp={showHand}
              spawnAt={card.spawnAt}
              playable={playable}
              dimmed={showHand && game.winner === null && (!interactive || !playable)}
              interactive={interactive}
              onPlay={(c) => onPlayCard(c, handLayout[i].position, handLayout[i].rotation, i)}
              onReject={onReject}
            />
          )
        })}

        {flying && (
          <FlyingCard
            flight={flying}
            onDone={onFlightDone}
          />
        )}
      </group>
    </>
  )
}

export default function Uno3D(props) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      camera={{ position: [0, 6.8, 7.4], fov: 40, near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.12
      }}
    >
      <UnoScene {...props} />
    </Canvas>
  )
}
