import { canDraw, pixelText, pixelWidth } from './font'
import { LINES, PIXELS } from './icons'
import type { IconName } from './icons'
import type { Skin } from './skins'

// Цеглинки панелі. Повна ширина малюнка — 480 точок, далі він сам тягнеться під вікно.
export const WIDE = 480

const FAMILY = {
  sans: "'Segoe UI',system-ui,sans-serif", serif: "Cambria,'Times New Roman',serif",
  pixel: "'Cascadia Mono',Consolas,monospace",
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

type Seat = 'start' | 'middle' | 'end'

// Приблизна ширина напису: застосунок не дає її виміряти.
export const widthOf = (skin: Skin, text: string, size: number) =>
  skin.letters === 'pixel' && canDraw(text) ? (pixelWidth(text) * size) / 7 : text.length * size * 0.78

export const fit = (skin: Skin, text: string, size: number, room: number) => {
  const one = text.replace(/\s+/g, ' ').trim()

  if (widthOf(skin, one, size) <= room) {
    return one
  }
  let end = one.length

  while (end > 1 && widthOf(skin, `${one.slice(0, end)}…`, size) > room) {
    end -= 1
  }

  return `${one.slice(0, end).trimEnd()}…`
}

// size — висота великої літери, y — її верхній край.
export const words = (skin: Skin, text: string, x: number, y: number, size: number, color: string, seat: Seat = 'start', isBold = false) => {
  if (skin.letters === 'pixel' && canDraw(text)) {
    const wide = (pixelWidth(text) * size) / 7

    return pixelText(text, Math.round(seat === 'start' ? x : seat === 'middle' ? x - wide / 2 : x - wide), y, size, color)
  }

  return (
    `<text x="${x}" y="${y + size}" font-family="${FAMILY[skin.letters]}" font-size="${Math.round(size * 13.9) / 10}"` +
    `${isBold ? ' font-weight="600"' : ''}${seat === 'start' ? '' : ` text-anchor="${seat}"`} fill="${color}">${escape(text)}</text>`
  )
}

export const icon = (skin: Skin, name: IconName, x: number, y: number, size: number, color: string) =>
  skin.letters === 'pixel'
    ? `<path transform="translate(${x} ${y}) scale(${size / 20})" fill="${color}" shape-rendering="crispEdges" d="${PIXELS[name]}"/>`
    : `<path transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="${skin.shape === 'deco' ? 1.5 : 1.9}" stroke-linecap="round" stroke-linejoin="round" d="${LINES[name]}"/>`

const round = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`

// Обрис плашки: у кожної теми свої кути.
export const outline = (skin: Skin, x: number, y: number, w: number, h: number, isSmall = false): string => {
  const c = isSmall ? 0.7 : 1

  switch (skin.shape) {
    case 'round': return round(x, y, w, h, 13 * c)
    case 'neon': return round(x, y, w, h, 7 * c)
    case 'brass': return round(x, y, w, h, 9 * c)
    case 'stone': {
      const k = 7 * c

      return `M${x + k} ${y}h${w - 2 * k}l${k} ${k}v${h - 2 * k}l${-k} ${k}h${2 * k - w}l${-k} ${-k}v${2 * k - h}z`
    }
    case 'tech': {
      const k = 12 * c

      return `M${x} ${y}h${w - k}l${k} ${k}v${h - k}h${k - w}l${-k} ${-k}z`
    }
    case 'deco': {
      const k = 7 * c

      return `M${x + k} ${y}h${w - 2 * k}v${k}h${k}v${h - 2 * k}h${-k}v${k}h${2 * k - w}v${-k}h${-k}v${2 * k - h}h${k}z`
    }
    default: {
      const k = isSmall ? 3 : 4

      return `M${x + 2 * k} ${y}h${w - 4 * k}v${k}h${k}v${k}h${k}v${h - 4 * k}h${-k}v${k}h${-k}v${k}h${4 * k - w}v${-k}h${-k}v${-k}h${-k}v${4 * k - h}h${k}v${-k}h${k}z`
    }
  }
}

const edge = (skin: Skin) => (skin.shape === 'pixel' ? 3 : skin.shape === 'tech' ? 2 : 1.6)

export const plate = (skin: Skin, x: number, y: number, w: number, h: number, fill: string, stroke: string, isSmall = false) => {
  const s = edge(skin)
  const d = outline(skin, x + s / 2, y + s / 2, w - s, h - s, isSmall)
  const glow = skin.shape === 'neon' && stroke === skin.hot ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="5" opacity=".25"/>` : ''

  return `${glow}<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${s}"${skin.shape === 'pixel' ? ' shape-rendering="crispEdges"' : ''}/>`
}

export const svg = (w: number, h: number, inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}">${inside}</svg>`

// Маленька прикраса на рамці, за якою видно тему.
const trim = (skin: Skin, h: number) => {
  const w = WIDE

  switch (skin.shape) {
    case 'stone': {
      // Снігова шапка на верхньому краї.
      const drops = [[8, 5], [46, 9], [88, 4], [128, 7], [190, 4], [246, 8], [300, 4], [352, 9], [404, 5], [440, 7]]
      const low = drops.map(([x, y]) => `L${x! + 10} ${y! + 1}Q${x! + 18} ${y! + 5} ${x! + 26} ${y! - 1}`).join('')

      return `<path fill="#e9f3fd" d="M6 0H474L470 3${''}L8 3z"/><path fill="#e9f3fd" d="M6 2${low}L474 2z"/><path fill="#b9d2ee" opacity=".7" d="M52 9h8v2h-8zM358 9h8v2h-8zM252 8h7v2h-7z"/>`
    }
    case 'round': {
      const leaf = (x: number, y: number, a: number, c: string) => `<path transform="translate(${x} ${y}) rotate(${a})" fill="${c}" d="M0 0C5-7 14-8 19 0 13 6 5 6 0 0z"/>`

      return (
        `<path fill="none" stroke="#3f8f52" stroke-width="2" d="M${w - 118} 2C${w - 84} 13 ${w - 44} 1 ${w - 16} 10S${w - 5} 34 ${w - 8} 46"/>` +
        leaf(w - 96, 7, 35, '#4fa85c') + leaf(w - 72, 7, -30, '#79c96c') + leaf(w - 50, 5, 40, '#4fa85c') + leaf(w - 26, 6, -20, '#8fd878') + leaf(w - 10, 20, 105, '#4fa85c') + leaf(w - 7, 36, 70, '#79c96c')
      )
    }
    case 'deco':
      return (
        `<path fill="none" stroke="${skin.line}" stroke-width="1" d="${outline(skin, 5, 5, w - 10, h - 10, true)}"/>` +
        `<path fill="none" stroke="${skin.hot}" stroke-width="1.2" d="M${w - 74} 5l12 14M${w - 62} 5l7 14M${w - 50} 5v14M${w - 38} 5l-7 14M${w - 26} 5l-12 14M${w - 66} 21h32"/>`
      )
    case 'tech':
      return (
        `<path stroke="${skin.hot}" stroke-width="5" d="M14 1h46"/><path stroke="${skin.line}" stroke-width="3" stroke-dasharray="3 5" d="M${w - 90} ${h - 6}h78"/>` +
        `<path fill="${skin.hot}" d="M${w - 30} 14h4v4h-4zM${w - 22} 14h4v4h-4z"/>`
      )
    case 'brass':
      return [[11, 11], [w - 11, 11], [11, h - 11], [w - 11, h - 11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#caa050"/><path stroke="#6a4a1c" d="M${x! - 2} ${y! + 1}l4-2"/>`).join('')
    case 'pixel':
      return (
        `<path fill="#ffffff" opacity=".16" shape-rendering="crispEdges" d="M8 4h${w - 16}v3h-${w - 16}z"/><path fill="#000" opacity=".28" shape-rendering="crispEdges" d="M8 ${h - 7}h${w - 16}v3h-${w - 16}z"/>` +
        `<path fill="${skin.hot}" shape-rendering="crispEdges" d="M${w - 34} 17h4v-4h4v4h4v4h-4v4h-4v-4h-4z"/>`
      )
    case 'neon':
      return `<path stroke="${skin.second}" stroke-width="2.5" d="M${w - 84} 1.500h60"/><path stroke="${skin.second}" stroke-width="7" opacity=".22" d="M${w - 84} 2h60"/>`
    default:
      return ''
  }
}

export const STRIP = 42

const title = (skin: Skin, name: IconName, label: string, tag: string) =>
  icon(skin, name, 18, 10, 23, skin.hot) + words(skin, label, 54, skin.letters === 'pixel' ? 14 : 15, skin.letters === 'pixel' ? 14 : 12.5, skin.text, 'start', true) +
  (tag === '' ? '' : words(skin, tag, WIDE - (['round', 'deco', 'tech', 'pixel'].includes(skin.shape) ? 126 : 20), skin.letters === 'pixel' ? 16 : 16, skin.letters === 'pixel' ? 10.5 : 10, skin.dim, 'end'))

// Картка цілком: рамка, смужка із заголовком і вміст.
export const card = (skin: Skin, h: number, name: IconName, label: string, tag: string, inside: string) =>
  svg(WIDE, h, (
    plate(skin, 0, 0, WIDE, h, skin.card, skin.line) +
    `<clipPath id="c"><path d="${outline(skin, 2, 2, WIDE - 4, h - 4)}"/></clipPath><path clip-path="url(#c)" fill="${skin.strip}" d="M0 0h${WIDE}v${STRIP}h-${WIDE}z"/>` +
    `<path stroke="${skin.line}" d="M2 ${STRIP}h${WIDE - 4}"/>${trim(skin, h)}${title(skin, name, label, tag)}${inside}`
  ))

// Лише заголовок: під ним стоять кнопки.
export const heading = (skin: Skin, name: IconName, label: string, tag = '') =>
  svg(WIDE, STRIP, plate(skin, 0, 0, WIDE, STRIP, skin.strip, skin.line) + trim(skin, STRIP) + title(skin, name, label, tag))

export const tab = (skin: Skin, w: number, name: IconName, label: string, isOn: boolean) => {
  const size = skin.letters === 'pixel' ? 12.25 : 11.5
  const color = isOn ? skin.text : skin.dim
  const left = label === '' ? (w - 24) / 2 : Math.max(8, (w - 30 - widthOf(skin, label, size)) / 2)

  return svg(w, 46, (
    plate(skin, 1, 0, w - 2, 46, isOn ? skin.strip : skin.bg, isOn ? skin.hot : skin.line, true) + icon(skin, name, left, 11, 24, isOn ? skin.hot : skin.dim) +
    (label === '' ? '' : words(skin, label, left + 32, 17, size, color, 'start', isOn)) + (isOn ? `<path stroke="${skin.hot}" stroke-width="4" d="M12 43h${w - 24}"/>` : '')
  ))
}

export const chip = (skin: Skin, w: number, h: number, name: IconName | '', label: string, isOn: boolean) => {
  const size = skin.letters === 'pixel' ? 10.5 : 10.8
  const color = isOn ? skin.onHot : skin.text
  const mark = name === '' ? 0 : 24
  const text = label === '' ? '' : fit(skin, label, size, w - mark - 14)
  const left = label === '' ? (w - 18) / 2 : Math.max(7, (w - mark - widthOf(skin, text, size)) / 2)

  return svg(w, h, (
    plate(skin, 1, 1, w - 2, h - 2, isOn ? skin.hot : skin.card, isOn ? skin.hot : skin.line, true) +
    (name === '' ? '' : icon(skin, name, left, (h - 18) / 2, 18, isOn ? skin.onHot : skin.hot)) +
    (name === '' ? words(skin, text, w / 2, (h - size) / 2, size, color, 'middle') : words(skin, text, left + mark, (h - size) / 2, size, color))
  ))
}

// Рядок списку справ: квадратик, а в зробленої — галочка й риска по тексту.
export const taskRow = (skin: Skin, w: number, label: string, isDone: boolean) => {
  const size = skin.letters === 'pixel' ? 10.5 : 10.8
  const text = fit(skin, label, size, w - 62)
  const long = skin.letters === 'pixel' && canDraw(text) ? widthOf(skin, text, size) : widthOf(skin, text, size) * 0.9
  const color = isDone ? skin.dim : skin.text

  return svg(w, 42, (
    plate(skin, 1, 1, w - 2, 40, isDone ? skin.bg : skin.card, skin.line, true) +
    `<path d="M14 12h18v18h-18z" fill="${isDone ? skin.hot : 'none'}" stroke="${skin.hot}" stroke-width="2"/>` +
    (isDone ? `<path d="M18 21l4 4 7-8" fill="none" stroke="${skin.onHot}" stroke-width="2.6"/>` : '') +
    words(skin, text, 44, 15.5, size, color) + (isDone ? `<path stroke="${skin.dim}" stroke-width="1.6" d="M44 21.500h${Math.round(long)}"/>` : '')
  ))
}

export const tile = (skin: Skin, name: IconName, label: string) => {
  const size = skin.letters === 'pixel' ? 9.8 : 10.4

  return svg(156, 68, (
    plate(skin, 1, 1, 154, 66, skin.card, skin.line, true) + icon(skin, name, 66, 9, 25, skin.hot) +
    words(skin, fit(skin, label, size, 146), 78, 46, size, skin.text, 'middle')
  ))
}

export const longButton = (skin: Skin, name: IconName, label: string) =>
  svg(WIDE, 42, plate(skin, 1, 1, WIDE - 2, 40, skin.card, skin.line, true) + icon(skin, name, 14, 11, 20, skin.hot) + words(skin, fit(skin, label, 10.5, 400), 46, 15.5, 10.5, skin.text))

export const bigButton = (skin: Skin, w: number, name: IconName, label: string) => {
  const size = 14
  const left = (w - 34 - widthOf(skin, label, size)) / 2

  return svg(w, 58, (
    plate(skin, 1, 1, w - 2, 56, skin.hot, skin.hot, true) + (skin.shape === 'pixel' ? `<path fill="#000" opacity=".25" d="M7 47h${w - 14}v5h-${w - 14}z"/>` : '') +
    icon(skin, name, left, 17, 24, skin.onHot) + words(skin, label, left + 34, 22, size, skin.onHot, 'start', true)
  ))
}

export const gauge = (skin: Skin, x: number, y: number, w: number, h: number, share: number, color = skin.hot) => {
  const full = Math.max(0, Math.min(1, share))

  if (skin.bar === 'smooth') {
    return (
      `<path fill="${skin.heat[0]}" d="${round(x, y, w, h, h / 2)}"/>` +
      (full > 0 ? `<path fill="${color}" d="${round(x, y, Math.max(h, w * full), h, h / 2)}"/>` : '')
    )
  }
  const count = Math.round(w / 15)
  const step = w / count
  const cells = Array.from({ length: count }, (_, i) => `<path fill="${i < Math.round(full * count) || (i === 0 && full > 0) ? color : skin.heat[0]}" d="M${Math.round(x + i * step)} ${y}h${Math.round(step) - 3}v${h}h-${Math.round(step) - 3}z"/>`)

  return `<g shape-rendering="crispEdges">${cells.join('')}</g>`
}

export const metric = (skin: Skin, x: number, y: number, name: IconName, value: string, label: string) =>
  icon(skin, name, x, y + 5, 25, skin.hot) + words(skin, value, x + 36, y, skin.letters === 'pixel' ? 14 : 14.5, skin.text, 'start', true) +
  words(skin, label, x + 36, y + 25, skin.letters === 'pixel' ? 8.75 : 9.4, skin.dim)

export const divider = (skin: Skin, x: number, y: number, h: number) => `<path stroke="${skin.line}" d="M${x} ${y}v${h}"/>`

export const volumeBar = (skin: Skin, level: number, isOn: boolean) => {
  const tall = 8 + level * 4.4

  return svg(29, 40, `<path fill="${isOn ? skin.hot : skin.heat[1]}" d="${skin.shape === 'round' || skin.shape === 'brass' ? round(8, 34 - tall, 13, tall, 4) : `M8 ${34 - tall}h13v${tall}h-13z`}"/>`)
}
