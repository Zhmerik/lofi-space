import type { Phase } from '../types'
import { svg, words, gauge } from './draw'
import { digitPath } from './font'
import type { Skin } from './skins'

// Годинники рахують самі, тож панель не перемальовується щомиті.
// at — мить, від якої малюнок веде відлік; endsAt — коли таймер скінчиться.
export type Face = { phase: Phase; at: number; endsAt: number; minutes: number }

type Digit = (value: number) => string

// Стрічка знаків, що сама зсувається: past — скільки секунд її кола вже минуло.
const roll = (x: number, y: number, w: number, h: number, marks: string[], every: number, past: number) => {
  const step = Math.ceil(h * 1.4)
  const strip = marks.map((one, i) => `<g transform="translate(0 ${i * step})">${one}</g>`).join('')
  const whole = marks.length * every

  return (
    `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden"><style>@keyframes r${marks.length}{to{transform:translateY(-${marks.length * step}px)}}</style>` +
    `<g style="animation:r${marks.length} ${whole}s steps(${marks.length}) infinite;animation-delay:-${Math.floor(past) % whole}s">${strip}</g></svg>`
  )
}

const range = (count: number) => Array.from({ length: count }, (_, i) => i)
const pair = (value: number) => [Math.floor(value / 10) % 10, value % 10] as const

type Box = { x: number; y: number; w: number; h: number; gap: number; colon: number }

const seats = ({ x, w, gap, colon }: Box) => [x, x + w + gap, x + 2 * w + 2 * gap + colon, x + 3 * w + 3 * gap + colon] as const

const counting = (box: Box, digit: Digit, left: number) => {
  const seconds = Math.max(0, Math.min(5999, Math.round(left)))
  const [a, b, c, d] = seats(box)
  const down = (count: number) => range(count).map(i => digit(count - 1 - i))
  const at = (x: number, count: number, every: number, past: number) => roll(x, box.y, box.w, box.h, down(count), every, past)

  return at(a, 10, 600, 5999 - seconds) + at(b, 10, 60, 599 - (seconds % 600)) + at(c, 6, 10, 59 - (seconds % 60)) + at(d, 10, 1, 9 - (seconds % 10))
}

const telling = (box: Box, digit: Digit, date: Date) => {
  const past = date.getMinutes() * 60 + date.getSeconds()
  const [a, b, c, d] = seats(box)
  const hours = range(24).map(one => `${digit(pair(one)[0])}<g transform="translate(${b - a} 0)">${digit(pair(one)[1])}</g>`)

  return (
    roll(a, box.y, b - a + box.w, box.h, hours, 3600, date.getHours() * 3600 + past) +
    roll(c, box.y, box.w, box.h, range(6).map(digit), 600, past) + roll(d, box.y, box.w, box.h, range(10).map(digit), 60, past % 600)
  )
}

const still = (box: Box, digit: Digit, minutes: number) =>
  [...pair(minutes), 0, 0].map((one, i) => `<g transform="translate(${seats(box)[i]} ${box.y})">${digit(one)}</g>`).join('')

// Сім смужок на цифру, як на справжньому будильнику.
const BARS = ['M1 0h5v2h-5z', 'M5 1h2v5h-2z', 'M5 6h2v5h-2z', 'M1 10h5v2h-5z', 'M0 6h2v5h-2z', 'M0 1h2v5h-2z', 'M1 5h5v2h-5z']
const LIT = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011']
const small: Digit = value => `<path d="${BARS.filter((_, i) => LIT[value]![i] === '1').join('')}"/>`

const DOTS = '@keyframes dots{0%{opacity:1}50%{opacity:.2}}.dots{animation:dots 2s steps(1) infinite}'

// Будильник на столі в шапці, у клітинках шапки.
export const deskClock = (color: string, face: Face) => {
  const box: Box = { x: 94, y: 47, w: 7, h: 12, gap: 1, colon: 5 }
  const digits = face.phase === 'idle' ? telling(box, small, new Date(face.at)) : counting(box, small, (face.endsAt - face.at) / 1000)

  return (
    `<style>${DOTS}</style><g fill="${color}" opacity=".13"><path d="${seats(box).map(x => BARS.map(one => one.replace(/^M(\d+) (\d+)/, (_, a, b) => `M${Number(a) + x} ${Number(b) + box.y}`)).join('')).join('')}"/></g>` +
    `<g fill="${color}">${digits}<path class="dots" d="M111 50h2v2h-2zM111 55h2v2h-2z"/></g>`
  )
}

// Великий час на вкладці «Робота».
export const bigTime = (skin: Skin, face: Face, preset: number) => {
  const isPixel = skin.letters === 'pixel'
  const box: Box = isPixel ? { x: 17, y: 20, w: 45, h: 63, gap: 6, colon: 19 } : { x: 8, y: 14, w: 50, h: 76, gap: 0, colon: 20 }
  const color = face.phase === 'break' ? skin.second : skin.text
  const digit: Digit = isPixel
    ? value => `<path transform="scale(4.5)" d="${digitPath(value)}" stroke="${color}" stroke-width="2"/>`
    : value => words(skin, String(value), 25, 8, 60, color, 'middle', true)
  const isRunning = face.phase !== 'idle'
  const left = (face.endsAt - face.at) / 1000
  const whole = Math.max(1, face.minutes * 60)
  const share = Math.max(0, Math.min(1, left / whole))
  const dots = isPixel ? 'M125 36h9v9h-9zM125 60h9v9h-9z' : 'M114 36h9v9h-9zM114 62h9v9h-9z'
  const bar = isRunning
    ? `${gauge(skin, 16, 100, 224, 8, 0)}<style>@keyframes go{to{clip-path:inset(0 100% 0 0)}}</style><g style="clip-path:inset(0 ${Math.round((1 - share) * 1000) / 10}% 0 0);animation:go ${Math.max(1, Math.round(left))}s linear forwards">${gauge(skin, 16, 100, 224, 8, 1, face.phase === 'break' ? skin.second : skin.hot)}</g>`
    : gauge(skin, 16, 100, 224, 8, 0)

  return svg(256, 116, (
    `<style>${DOTS}</style>${isRunning ? counting(box, digit, left) : still(box, digit, preset)}` +
    `<path class="${isRunning ? 'dots' : ''}" fill="${color}" d="${dots}"/>${bar}`
  ))
}
