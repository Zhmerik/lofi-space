import type { ClientModule, RenderElement } from 'claude-code'

import type { Link, Note } from '../types'
import type { Skin } from './skins'

type Props = { cards: Note[]; links: Link[]; picked: string; look: Skin['board']; hot: string }
type Held = { kind: 'card' | 'wire'; id: string; dx: number; dy: number; x: number; y: number; hasMoved: boolean }
type State = { held?: Held; placed?: { id: string; x: number; y: number } }

const TALL = 5

// Дошка детектива: картки тягнуться мишкою, стрічка — від шпильки до іншої картки.
const Board: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { columns, rows, state } = surface
  const { back, grain, edge, papers, ink, pattern } = props.look
  const wide = Math.max(10, Math.min(17, columns * 0.3))
  const roomX = Math.max(1, columns - wide)
  const roomY = Math.max(1, rows - TALL - 0.5)

  const seatOf = (card: Note) => {
    const at = state?.placed?.id === card.id ? state.placed : card

    return { left: at.x * roomX, top: 0.5 + at.y * roomY }
  }
  const pinOf = (card: Note) => {
    const { left, top } = seatOf(card)

    return { x: left + wide / 2, y: top + 0.2 }
  }
  const under = (x: number, y: number) =>
    [...props.cards].reverse().find(card => {
      const { left, top } = seatOf(card)

      return x >= left && x <= left + wide && y >= top - 0.5 && y <= top + TALL
    })
  const share = (value: number, room: number) => Math.max(0, Math.min(1, value / room))

  surface.onPointer(event => {
    const x = event.fine?.x ?? event.x + 0.5
    const y = event.fine?.y ?? event.y + 0.5
    const held = state?.held

    if (event.type === 'down' && event.button === 'left') {
      const card = under(x, y)

      if (!card) {
        surface.post({ kind: 'pick', id: '' })

        return
      }
      const pin = pinOf(card)
      const { left, top } = seatOf(card)
      const isPin = Math.abs(x - pin.x) < 1.8 && y - pin.y < 0.9
      surface.setState({ ...state, held: { kind: isPin ? 'wire' : 'card', id: card.id, dx: x - left, dy: y - top, x, y, hasMoved: false } })
    }

    if (event.type === 'move' && held) {
      const next = { ...held, x, y, hasMoved: held.hasMoved || Math.abs(x - held.x) + Math.abs(y - held.y) > 0.3 }
      const placed = { id: held.id, x: share(x - held.dx, roomX), y: share(y - held.dy - 0.5, roomY) }
      surface.setState(held.kind === 'card' && next.hasMoved ? { held: next, placed } : { ...state, held: next })
    }

    if (event.type === 'up' && held) {
      const target = under(x, y)

      if (held.kind === 'wire' && target && target.id !== held.id) {
        surface.post({ kind: 'link', from: held.id, to: target.id })
      } else if (held.kind === 'card' && held.hasMoved && state?.placed) {
        surface.post({ kind: 'move', id: held.id, x: state.placed.x, y: state.placed.y })
      } else {
        surface.post({ kind: 'pick', id: held.id })
      }
      surface.setState(state?.placed ? { placed: state.placed } : {})
    }
  })

  // Стрічка складається з коротких відрізків і трохи провисає.
  const ribbon = (from: { x: number; y: number }, to: { x: number; y: number }, name: string): RenderElement[] => {
    const far = Math.hypot(to.x - from.x, (to.y - from.y) * 2)
    const count = Math.max(4, Math.min(44, Math.round(far * 1.6)))

    return Array.from({ length: count + 1 }, (_, i) => {
      const t = i / count
      const sag = Math.sin(Math.PI * t) * Math.min(1.4, far * 0.05)

      return (
        <Box
          key={`${name}-${i}`}
          position="absolute"
          left={from.x + (to.x - from.x) * t - 0.4}
          top={from.y + (to.y - from.y) * t + sag}
          width={0.85}
          height={0.24}
          backgroundColor={i % 5 === 2 ? '#ff6b70' : '#d8283a'}
        />
      )
    })
  }
  const byId = new Map(props.cards.map(card => [card.id, card]))
  const wires = props.links.flatMap(([a, b]) => {
    const from = byId.get(a)
    const to = byId.get(b)

    return from && to ? ribbon(pinOf(from), pinOf(to), `${a}-${b}`) : []
  })
  const held = state?.held
  const start = held?.kind === 'wire' ? byId.get(held.id) : undefined

  const strip = (name: string, left: number, top: number, width: number, height: number, color: string) => (
    <Box key={name} position="absolute" left={left} top={top} width={Math.max(0, width)} height={Math.max(0, height)} backgroundColor={color} />
  )

  // Поверхня дошки: корок, дерево, клітинка чи камінь.
  const texture = (): RenderElement[] => {
    if (pattern === 'grid') {
      return [
        ...Array.from({ length: Math.ceil(rows / 2) }, (_, i) => strip(`grid-y${i}`, 0, i * 2, columns, 0.07, grain[0])),
        ...Array.from({ length: Math.ceil(columns / 5) }, (_, i) => strip(`grid-x${i}`, i * 5, 0, 0.17, rows, grain[0])),
      ]
    }

    if (pattern === 'wood') {
      return Array.from({ length: Math.ceil(rows / 4) }, (_, i) => [
        strip(`plank-${i}`, 0, i * 4, columns, 0.14, grain[1]), strip(`shine-${i}`, 0, i * 4 + 0.14, columns, 0.1, grain[0]),
        ...[0, 1, 2].map(k => strip(`vein-${i}-${k}`, ((i * 31 + k * 47) % 83) / 100 * columns, i * 4 + 1 + k * 0.9, 6 + ((i + k) % 4) * 3, 0.1, k % 2 ? grain[0] : grain[1])),
      ]).flat()
    }

    if (pattern === 'stone') {
      return Array.from({ length: Math.ceil(rows / 3) }, (_, i) => [
        strip(`course-${i}`, 0, i * 3, columns, 0.12, grain[1]),
        ...Array.from({ length: Math.ceil(columns / 12) + 1 }, (_unused, k) => strip(`joint-${i}-${k}`, k * 12 + (i % 2) * 6, i * 3, 0.3, 3, grain[1])),
        strip(`light-${i}`, ((i * 41) % 70) / 100 * columns, i * 3 + 0.3, 5, 0.12, grain[0]),
      ]).flat()
    }

    if (pattern === 'plain') {
      return [strip('inner-top', 1.6, 0.7, columns - 3.2, 0.06, edge), strip('inner-low', 1.6, rows - 0.76, columns - 3.2, 0.06, edge), strip('inner-left', 1.6, 0.7, 0.15, rows - 1.4, edge), strip('inner-right', columns - 1.75, 0.7, 0.15, rows - 1.4, edge)]
    }

    return Array.from({ length: 60 }, (_, i) => strip(`cork-${i}`, ((i * 37) % 97) / 97 * columns, ((i * 53) % 89) / 89 * rows, 0.7 + (i % 3) * 0.5, 0.2, grain[i % 2]!))
  }
  const frame = () => [
    strip('edge-top', 0, 0, columns, 0.22, edge), strip('edge-low', 0, rows - 0.22, columns, 0.22, edge),
    strip('edge-left', 0, 0, 0.55, rows, edge), strip('edge-right', columns - 0.55, 0, 0.55, rows, edge),
  ]

  return (
    <Box width={columns} height={rows} backgroundColor={back} overflow="hidden">
      {texture()}
      {props.cards.map(card => {
        const { left, top } = seatOf(card)

        return (
          <Box key={`shade-${card.id}`} position="absolute" left={left} top={top} width={wide} height={TALL}>
            <Box position="absolute" left={0.5} top={0.25} width={wide} height={TALL} backgroundColor="#00000066" />
            <Box
              position="absolute" left={0} top={0} width={wide} height={TALL} overflow="hidden" paddingX={1} paddingTop={1}
              backgroundColor={papers[card.color % papers.length]!}
            >
              <Text color={ink} wrap="wrap">{card.text.length > 46 ? `${card.text.slice(0, 45).trimEnd()}…` : card.text}</Text>
            </Box>
            {props.picked === card.id && <Box position="absolute" left={0} top={TALL - 0.35} width={wide} height={0.35} backgroundColor={props.hot} />}
          </Box>
        )
      })}
      {/* Нитка лежить поверх карток, а шпильки тримають її згори. */}
      {wires}
      {held && start ? ribbon(pinOf(start), held, 'live') : []}
      {props.cards.map(card => {
        const pin = pinOf(card)

        return (
          <Box key={`pin-${card.id}`} position="absolute" left={pin.x - 0.8} top={pin.y - 0.35} width={1.6} height={0.75} backgroundColor="#e23b46">
            <Box position="absolute" left={0.3} top={0.12} width={0.5} height={0.2} backgroundColor="#ffc2c0" />
          </Box>
        )
      })}
      {frame()}
    </Box>
  )
}

export default Board
