// Pure UNO game logic — 108-card deck, full classic rules, local hot-seat play.

export const COLORS = ['red', 'blue', 'green', 'yellow']

export const COLOR_HEX = {
  red: '#ff4d6d',
  blue: '#3a9dff',
  green: '#34d399',
  yellow: '#ffc93c',
}

export const COLOR_LABEL = {
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
  yellow: 'Yellow',
}

export const ACTION_LABEL = {
  skip: 'Skip',
  reverse: 'Reverse',
  draw2: '+2',
  wild: 'Wild',
  wild4: 'Wild +4',
}

export function createDeck() {
  const deck = []
  let uid = 0
  for (const color of COLORS) {
    deck.push({ id: `c${uid++}`, color, value: '0', type: 'number' })
    for (let n = 1; n <= 9; n++) {
      deck.push({ id: `c${uid++}`, color, value: String(n), type: 'number' })
      deck.push({ id: `c${uid++}`, color, value: String(n), type: 'number' })
    }
    for (const value of ['skip', 'reverse', 'draw2']) {
      deck.push({ id: `c${uid++}`, color, value, type: 'action' })
      deck.push({ id: `c${uid++}`, color, value, type: 'action' })
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `c${uid++}`, color: 'wild', value: 'wild', type: 'wild' })
    deck.push({ id: `c${uid++}`, color: 'wild', value: 'wild4', type: 'wild' })
  }
  return deck // 100 color cards + 8 wilds = 108
}

export function shuffle(arr) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function cardPoints(card) {
  if (card.type === 'number') return Number(card.value)
  if (card.type === 'wild') return 50
  return 20
}

export function handPoints(hand) {
  return hand.reduce((sum, c) => sum + cardPoints(c), 0)
}

export function isWild(card) {
  return card.type === 'wild'
}

export function matchesColor(card, activeColor) {
  return card.color === activeColor
}

export function isPlayable(card, topCard, activeColor) {
  if (!card || !topCard) return false
  if (isWild(card)) return true
  if (card.color === activeColor) return true
  return card.type === topCard.type && card.value === topCard.value
}

export function hasPlayableCard(hand, topCard, activeColor) {
  return hand.some((c) => isPlayable(c, topCard, activeColor))
}

export function nextIndex(current, direction, steps = 1) {
  const len = 2
  return ((current + direction * steps) % len + len) % len
}

export function createGame(now = performance.now()) {
  const deck = shuffle(createDeck())
  const hands = [[], []]
  for (let round = 0; round < 7; round++) {
    for (let p = 0; p < 2; p++) {
      const card = deck.pop()
      hands[p].push({ ...card, spawnAt: now + 120 + (round * 2 + p) * 85 })
    }
  }
  // Classic rule: opening discard is a number card
  let firstIdx = deck.findIndex((c) => c.type === 'number')
  if (firstIdx === -1) firstIdx = deck.length - 1
  const [first] = deck.splice(firstIdx, 1)
  return {
    deck,
    discard: [{ ...first, spawnAt: 0 }],
    hands,
    turn: 0,
    direction: 1,
    activeColor: first.color,
    calledUno: [false, false],
    pendingDraw: false,
    winner: null,
    winPoints: 0,
    moveCount: 0,
    lastDrawnId: null,
  }
}

// Replenish the draw pile by reshuffling the discard pile (keeping the top card).
function ensureDeck(state, now) {
  if (state.deck.length > 0) return { deck: [...state.deck], discard: [...state.discard], reshuffled: false }
  if (state.discard.length <= 1) return { deck: [...state.deck], discard: [...state.discard], reshuffled: false }
  const top = state.discard[state.discard.length - 1]
  const recycled = shuffle(state.discard.slice(0, -1)).map((c, i) => ({
    ...c,
    spawnAt: now + i * 18,
  }))
  return { deck: recycled, discard: [top], reshuffled: true }
}

export function drawCards(state, playerIndex, count, now = performance.now()) {
  let deck = [...state.deck]
  let discard = [...state.discard]
  let reshuffled = false
  const drawn = []

  for (let i = 0; i < count; i++) {
    if (deck.length === 0) {
      if (discard.length <= 1) break
      const top = discard[discard.length - 1]
      deck = shuffle(discard.slice(0, -1))
      discard = [top]
      reshuffled = true
    }
    const card = deck.pop()
    if (!card) break
    drawn.push({ ...card, spawnAt: now + 60 + i * 95 })
  }

  const hands = state.hands.map((h, idx) =>
    idx === playerIndex ? [...h, ...drawn] : h
  )

  return {
    state: { ...state, deck, discard, hands, lastDrawnId: drawn[drawn.length - 1]?.id ?? null },
    drawn,
    reshuffled,
  }
}

export function validatePlay(state, card) {
  const top = state.discard[state.discard.length - 1]
  if (state.winner !== null) return 'The game is already over.'
  if (!isPlayable(card, top, state.activeColor)) {
    return `Play a ${COLOR_LABEL[state.activeColor]} card, or a ${top.value} / matching action.`
  }
  if (card.value === 'wild4') {
    const hasColor = state.hands[state.turn].some(
      (c) => c.type !== 'wild' && c.color === state.activeColor
    )
    if (hasColor) return 'Wild +4 is only allowed when you have no card of the active color.'
  }
  return null
}

/**
 * Play a card for the current player. Returns { state, events } or { error }.
 */
export function playCard(state, cardId, chosenColor = null, now = performance.now()) {
  const player = state.turn
  const hand = state.hands[player]
  const idx = hand.findIndex((c) => c.id === cardId)
  if (idx === -1) return { error: 'Card not found in your hand.' }

  const card = hand[idx]
  const error = validatePlay(state, card)
  if (error) return { error }

  const events = []
  let activeColor = card.type === 'wild' ? chosenColor || COLORS[0] : card.color
  let hands = state.hands.map((h) => [...h])
  let deck = [...state.deck]
  let discard = [...state.discard, { ...card, spawnAt: 0 }]
  hands[player].splice(idx, 1)

  // Deal cards while keeping deck + discard in sync if the pile reshuffles mid-draw.
  const deal = (target, count) => {
    const res = drawCards({ ...state, hands, deck, discard }, target, count, now)
    hands = res.state.hands
    deck = res.state.deck
    discard = res.state.discard
    return res
  }

  let direction = state.direction
  let nextTurn = nextIndex(player, direction)
  let winner = null
  let winPoints = 0

  switch (card.value) {
    case 'skip':
      nextTurn = player
      events.push({ type: 'skip', text: `${card.color.toUpperCase()} Skip! Turn comes right back.` })
      break
    case 'reverse':
      direction *= -1
      nextTurn = nextIndex(player, direction)
      events.push({ type: 'reverse', text: 'Reverse! Direction flipped — you play again.' })
      break
    case 'draw2': {
      nextTurn = player
      const opp = nextIndex(player, direction)
      deal(opp, 2)
      events.push({ type: 'draw2', text: `+2 cards dealt — ${opp === player ? 'partner' : 'opponent'} loses a turn!` })
      break
    }
    case 'wild4': {
      nextTurn = player
      const opp = nextIndex(player, direction)
      deal(opp, 4)
      events.push({ type: 'wild4', text: `Wild +4! Four cards drawn, ${COLOR_LABEL[activeColor]} is active.` })
      break
    }
    case 'wild':
      events.push({ type: 'wild', text: `Wild! Color changed to ${COLOR_LABEL[activeColor]}.` })
      break
    default:
      events.push({ type: 'number', text: `${COLOR_LABEL[activeColor]} ${card.value} played.` })
  }

  // Classic UNO call rule: declare UNO before playing your second-to-last card.
  let calledUno = [...state.calledUno]
  if (hands[player].length === 1) {
    if (!calledUno[player]) {
      deal(player, 2)
      events.push({ type: 'penalty', text: 'Forgot to call UNO! +2 penalty cards.' })
    } else {
      events.push({ type: 'uno', text: 'UNO! One card left!' })
    }
  }
  calledUno = [false, false]

  if (hands[player].length === 0) {
    winner = player
    winPoints = handPoints(hands[nextIndex(player, direction)])
    events.push({ type: 'win', text: `${player} wins the round! +${winPoints} points` })
  } else if (!events.some((e) => e.type === 'penalty')) {
    events.push({ type: 'turn', text: nextTurn === player ? 'Your turn again!' : 'Turn passed.' })
  }

  return {
    state: {
      ...state,
      deck,
      hands,
      discard,
      activeColor,
      direction,
      turn: winner !== null ? player : nextTurn,
      calledUno,
      pendingDraw: false,
      winner,
      winPoints,
      moveCount: state.moveCount + 1,
      lastDrawnId: null,
    },
    events,
    playedCard: card,
  }
}

export function drawFromDeck(state, now = performance.now()) {
  if (state.winner !== null) return { error: 'The game is already over.' }
  const res = drawCards(state, state.turn, 1, now)
  const drawn = res.drawn[0]
  if (!drawn) return { error: 'No cards left to draw.' }
  const top = res.state.discard[res.state.discard.length - 1]
  const playable = isPlayable(drawn, top, state.activeColor) &&
    !(drawn.value === 'wild4' && state.hands[state.turn].some((c) => c.type !== 'wild' && c.color === state.activeColor))
  return {
    state: { ...res.state, pendingDraw: playable },
    drawn,
    playable,
    reshuffled: res.reshuffled,
  }
}

export function passTurn(state) {
  if (!state.pendingDraw || state.winner !== null) return state
  const nextTurn = nextIndex(state.turn, state.direction)
  return {
    ...state,
    turn: nextTurn,
    pendingDraw: false,
    calledUno: [false, false],
    lastDrawnId: null,
  }
}

export function callUno(state, playerIndex) {
  if (state.winner !== null) return state
  const calledUno = [...state.calledUno]
  calledUno[playerIndex] = true
  return { ...state, calledUno }
}
