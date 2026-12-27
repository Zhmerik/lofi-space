import type { Chat, Day, Happening, Usage } from '../types'
import { card, divider, fit, gauge, icon, metric, STRIP, WIDE, words } from './draw'
import type { IconName } from './icons'
import { LINES } from './icons'
import { clockText, countText, dayKey, plural, spanText } from './journal'
import type { Skin } from './skins'

// Картки, які лише показують: день, події, ліміти, шлях.

export const todayCard = (skin: Skin, day: Day, goal: number) => {
  const share = day.focus / (goal * 3_600_000)

  return card(skin, 138, 'bars', 'Сьогодні', '', (
    metric(skin, 20, 58, 'target', spanText(day.focus), 'фокусу') + divider(skin, 198, 56, 38) +
    metric(skin, 214, 58, 'chat', String(day.prompts), plural(day.prompts, 'запит', 'запити', 'запитів')) + divider(skin, 326, 56, 38) +
    metric(skin, 342, 58, 'layers', countText(day.tokens), 'токенів') +
    gauge(skin, 20, 112, 262, 8, share) + words(skin, `ціль ${goal} год`, WIDE - 20, 111, 9.4, skin.dim, 'end')
  ))
}

export const eventsCard = (skin: Skin, events: Happening[], today: string) => {
  const rows = events.slice(0, 4)

  if (rows.length === 0) {
    return card(skin, STRIP + 46, 'clock', 'Останні події', '', words(skin, 'Тут з’являтиметься все, що ви робите.', 20, STRIP + 17, 10.5, skin.dim))
  }

  return card(skin, STRIP + 10 + rows.length * 34, 'clock', 'Останні події', '', rows.map((one, i) => {
    const y = STRIP + 5 + i * 34
    const name = (one.icon in LINES ? one.icon : 'check') as IconName
    const when = dayKey(one.at) === today ? clockText(one.at) : `${one.at > 0 ? dayKey(one.at).slice(8) : ''}.${dayKey(one.at).slice(5, 7)}`

    return (
      (i > 0 ? `<path stroke="${skin.line}" opacity=".5" d="M20 ${y}h${WIDE - 40}"/>` : '') + words(skin, when, 20, y + 12, 10.5, skin.dim) + divider(skin, 82, y + 9, 16) +
      icon(skin, name, 96, y + 8, 18, skin.hot) + words(skin, fit(skin, one.text, 10.5, one.tag === '' ? 330 : 236), 126, y + 12, 10.5, skin.text) +
      (one.tag === '' ? '' : words(skin, one.tag, WIDE - 20, y + 12, 9.8, skin.second, 'end'))
    )
  }).join(''))
}

const LIMITS: Record<string, string> = { five_hour: '5 годин', seven_day: 'Тиждень' }

export const limitsCard = (skin: Skin, { limits, context }: Usage) => {
  const rows = [
    ...limits.map(one => ({ label: LIMITS[one.kind] ?? one.kind, percent: one.percent, note: one.resets === '' ? '' : `оновиться через ${one.resets}` })),
    { label: 'Ця розмова', percent: context, note: context >= 70 ? 'майже повна' : 'заповнено' },
  ]

  return card(skin, STRIP + 12 + rows.length * 50, 'layers', 'Ліміти', '', rows.map((one, i) => {
    const y = STRIP + 14 + i * 50

    return (
      words(skin, one.label, 20, y, 11, skin.text, 'start', true) + words(skin, one.note, 150, y + 1, 9.4, skin.dim) +
      words(skin, `${one.percent}%`, WIDE - 20, y, 12, one.percent >= 80 ? skin.second : skin.hot, 'end', true) +
      gauge(skin, 20, y + 21, WIDE - 40, 11, one.percent / 100, one.percent >= 80 ? skin.second : skin.hot)
    )
  }).join(''))
}

// streak — дні поспіль, all — усі дні, heat — останні тридцять днів.
export type Path = { day: Day; chat: Chat; streak: number; all: number; heat: number[] }

export const pathCard = (skin: Skin, { day, chat, streak, all, heat }: Path) => {
  const cells = heat.map((level, i) => {
    const x = 20 + (i % 15) * 29.6
    const y = 212 + Math.floor(i / 15) * 21

    return `<path fill="${skin.heat[level]}" d="M${x} ${y}h25v16h-25z"/>${i === 29 ? `<path fill="none" stroke="${skin.text}" stroke-width="1.6" d="M${x} ${y}h25v16h-25z"/>` : ''}`
  }).join('')
  const row = (y: number, label: string, time: number, prompts: number, tokens: number) =>
    words(skin, label, 20, y, 10.5, skin.dim) + words(skin, spanText(time), 158, y, 11, skin.text, 'start', true) +
    words(skin, `${prompts} ${plural(prompts, 'запит', 'запити', 'запитів')}`, 366, y, 10, skin.text, 'end') + words(skin, countText(tokens), WIDE - 20, y, 10, skin.hot, 'end')

  return card(skin, 264, 'flame', 'Мій шлях у коді', '', (
    metric(skin, 20, 58, 'flame', `${streak} ${plural(streak, 'день', 'дні', 'днів')}`, 'поспіль') + divider(skin, 240, 56, 38) +
    metric(skin, 258, 58, 'calendar', `${all} ${plural(all, 'день', 'дні', 'днів')}`, 'з кодом загалом') +
    `<path stroke="${skin.line}" d="M20 110h440M20 142h440M20 174h440"/>` + row(121, 'Сьогодні', day.active, day.prompts, day.tokens) + row(153, 'Цей чат', chat.active, chat.prompts, chat.tokens) +
    words(skin, 'Останні 30 днів', 20, 191, 10, skin.dim) + words(skin, 'тихо', 322, 191, 9, skin.dim, 'end') +
    skin.heat.map((color, i) => `<path fill="${color}" d="M${334 + i * 17} 190h13v11h-13z"/>`).join('') + words(skin, 'жваво', WIDE - 20, 191, 9, skin.dim, 'end') + cells
  ))
}
