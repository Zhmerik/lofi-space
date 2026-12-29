import type { ClientModule } from 'claude-code'

export type Zone = { station: number; from: number; to: number; top: number; bottom: number }
export type Station = { khz: number; label: string; off: string; wave: string }
type Props = { zones: Zone[]; stations: Station[]; station: number; isOn: boolean; knob: string; silent: string; columns: number; rows: number }
type Hint = { label: string; x: number; y: number }
type Grip = { x: number; y: number; khz: number; station: number; isTurned: boolean }

// Смуга поверх намальованого приймача: сам фон кліків майже не чує, а вона чує їх точно.
// Застосунок пропускає курсор крізь усе без тла, рамки й літер, тож кожна кнопка має тло, якого око не бачить.
// Зовсім прозоре (…00) він за тло не вважає. А невидима крапка всередині потрібна, щоб після кожного перемальовування
// він глянув на кнопки знову: позначку «тут є тло» він знімає щоразу, а повертає, лише коли змінився текст.
export const TOUCH = '#00000001'

// Ручку тягнуть убік або вгору й униз: стільки кілогерців на колонку, а рядок удвічі вищий за колонку.
const PER_COLUMN = 7
const PER_ROW = 14
const DRAG = 0.6

let now: Props | undefined
let grip: Grip | undefined
let pressed: number | undefined
let isHeard = false

const nearest = (stations: Station[], khz: number) =>
  stations.reduce((best, one, i) => (Math.abs(one.khz - khz) < Math.abs(stations[best]!.khz - khz) ? i : best), 0)

const Dial: ClientModule<Props, Hint | null> = (props, surface) => {
  const { Box, Text } = surface.elements
  now = props

  if (surface.state === undefined) {
    surface.setState(null)
    surface.onPointer(e => {
      if (now === undefined) {
        return
      }
      const { zones, stations, station, isOn, knob, silent } = now
      const x = e.fine?.x ?? e.x + 0.5
      const y = e.fine?.y ?? e.y + 0.5
      const over = e.type === 'leave' ? undefined : zones.find(one => x >= one.from && x < one.to && y >= one.top && y < one.bottom)

      if (!isHeard) {
        isHeard = true
        surface.post({ heard: true })
      }

      if (e.type === 'down') {
        pressed = e.button === 'left' ? over?.station : undefined
        grip = pressed === -1 ? { x, y, khz: stations[station]?.khz ?? 0, station, isTurned: false } : undefined
      }

      // Вимкнений приймач мовчить: його вмикає лише клік по ручці.
      if (grip !== undefined && isOn && e.type === 'move') {
        const far = x - grip.x
        const high = grip.y - y
        grip.isTurned ||= Math.abs(far) > DRAG || Math.abs(high) > DRAG

        if (grip.isTurned) {
          const khz = Math.max(50, Math.min(250, Math.round(grip.khz + far * PER_COLUMN + high * PER_ROW)))
          const found = nearest(stations, khz)

          if (found !== grip.station) {
            grip.station = found
            surface.post({ station: found })
          }
          surface.setState({ label: `${khz} ${stations[found]!.wave}`, x: grip.x, y: grip.y })

          return
        }
      }

      if (e.type === 'up') {
        // Відпущена ручка стає рівно на найближчу станцію.
        if (grip !== undefined) {
          surface.post(grip.isTurned ? { station: grip.station } : { knob: true })
        } else if (isOn && over !== undefined && over.station === pressed) {
          surface.post({ key: over.station })
        }
        grip = undefined
        pressed = undefined
      }

      if (grip !== undefined) {
        return
      }
      const was = surface.state
      const label = over === undefined ? '' : over.station < 0 ? knob : !isOn ? silent : over.station === station ? stations[over.station]!.off : stations[over.station]!.label

      if (label !== (was?.label ?? '') || (was && (Math.abs(was.x - x) > 0.4 || Math.abs(was.y - y) > 0.4))) {
        surface.setState(over ? { label, x, y } : null)
      }
    })
  }
  const hint = surface.state
  const width = (hint?.label.length ?? 0) + 2

  return (
    <Box width={props.columns} height={props.rows}>
      {props.zones.map(one => (
        <Box position="absolute" left={one.from} top={one.top} width={one.to - one.from} height={one.bottom - one.top} backgroundColor={TOUCH}>
          <Text color={TOUCH}>·</Text>
        </Box>
      ))}
      {hint && (
        <Box
          position="absolute" left={Math.max(0, Math.min(props.columns - width, hint.x - width / 2))} top={Math.max(0, hint.y - 2)}
          width={width} height={1} paddingX={1} backgroundColor="#120d0de6"
        >
          <Text color="#ff6a4d" wrap="clip">{hint.label}</Text>
        </Box>
      )}
    </Box>
  )
}

export default Dial
