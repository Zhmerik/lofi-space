import type { ClientModule } from 'claude-code'

import type { Row } from './readings'

type Units = { minute: string; hour: string; ago: string; now: string }
type Props = { rows: Row[]; columns: number; tall: number; units: Units }

const INK = { hot: '#86290c', dim: '#6b5434', plain: '#33200f' }
const two = (value: number) => String(value).padStart(2, '0')
const cut = (text: string, room: number) => (text.length > room ? `${text.slice(0, Math.max(1, room - 1)).trimEnd()}…` : text)

const span = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(seconds / 3600)

  return `${hours > 0 ? `${hours}:` : ''}${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`
}

// Друк на паперовій стрічці: сам папір малює сцена, а час у рядках іде тут.
// Коли рядки з часом справді зміняться: під час відповіді щосекунди, інакше раз на хвилину.
let isCounting = false
let shown = 0

const Readout: ClientModule<Props, number> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { rows, columns, tall, units } = props
  const now = Date.now()

  isCounting = rows.some(row => row.live?.kind === 'passed')
  shown = Math.floor(now / 60_000)

  if (surface.state === undefined) {
    surface.setState(0)
    surface.every(1000, () => {
      if (isCounting || Math.floor(Date.now() / 60_000) !== shown) {
        surface.setState(Date.now())
      }
    })
  }

  const told = ({ live, right }: Row): string => {
    if (live === undefined) {
      return right ?? ''
    }

    if (live.kind === 'passed') {
      return span(now - live.at)
    }
    const minutes = Math.floor((now - live.at) / 60_000)

    return minutes < 1 ? units.now : minutes < 60 ? `${minutes} ${units.minute} ${units.ago}` : `${Math.floor(minutes / 60)} ${units.hour} ${units.ago}`
  }

  return (
    <Box flexDirection="column" width={columns} height={tall} overflow="hidden">
      {rows.map(row => {
        const right = cut(told(row), columns - 6)
        const color = INK[row.tone ?? 'plain']

        return (
          <Box height={1} width={columns} justifyContent="space-between">
            <Text color={color} wrap="clip">{cut(row.left, columns - (right === '' ? 0 : right.length + 1))}</Text>
            {right !== '' && <Text color={color} wrap="clip">{right}</Text>}
          </Box>
        )
      })}
    </Box>
  )
}

export default Readout
