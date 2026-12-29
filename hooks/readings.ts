import type { Day, FocusTimer, Happening, Language, PlaceName, Task, Turn, Usage, Work } from '../types'
import { clockText } from './journal'
import type { Words } from './words'

// Прилади обабіч чату малює сама сцена, а вона бере від мода лише вісім чисел. Тому показники складено по кілька в кожне.
export type Known = {
  now: number; place: number; today: Day; timer: FocusTimer; usage: Usage; work: Work; turns: Turn[]; tasks: Task[]; events: Happening[]; language: Language
}
export type Gauges = { a: number; b: number; c: number; d: number; e: number; f: number; g: number; h: number }

const HOUR = 3_600_000
const within = (value: number, most: number) => Math.max(0, Math.min(most, value))

// Токени двома цифрами: 24К, 240К, 2.4М, 24М, 240М.
export const tokenCode = (count: number) => {
  const steps = [1000, 10_000, 100_000, 1_000_000, 10_000_000]
  const at = steps.findIndex(step => count < step * 100)

  return at < 0 ? 499 : Math.floor(count / steps[at]!) + 100 * at
}

// Де середина чату: відстань від правого краю вікна кроками по 8 точок, по колу. 79 — ще невідомо.
// У широкому вікні чат має сталу ширину, і поле збоку каже точніше, ніж ширина всієї панелі.
export const placeOf = (pane: number, gutter: number, side = 0) =>
  (pane <= 0 ? 79 : Math.round((side + (pane - 2 * gutter > 600 ? gutter + 320 : pane / 2)) / 8) % 79)

// Скільки годин чи днів до оновлення ліміту: 0 на приладі виглядає як «менше одиниці», 10 — невідомо.
const ahead = (known: Known, kind: string, unit: number) => {
  const at = known.usage.limits.find(one => one.kind === kind)?.at ?? 0

  return at <= known.now ? 10 : within(Math.round((at - known.now) / unit), 9)
}

export const gauges = (known: Known): Gauges => {
  const { now, today, timer, usage, work, tasks, language } = known
  const time = new Date(now)
  const bit = (one: number) => Math.floor(known.place / one) % 2
  // Ліміт, що вже оновився, порожній, доки застосунок не скаже іншого.
  const spent = (kind: string, unit: number) => {
    const away = ahead(known, kind, unit)

    return 101 * away + (away > 9 ? 0 : within(Math.round(usage.limits.find(one => one.kind === kind)?.percent ?? 0), 100))
  }
  const open = tasks.filter(one => one.doneDay === '').length
  const total = Math.min(7, tasks.length)
  const done = Math.max(0, total - open)
  const left = timer.phase === 'idle' ? 0 : within(Math.ceil((timer.endsAt - now) / (timer.minutes * 60_000) * 9), 9) || 1

  return {
    a: bit(1) + 2 * (time.getMinutes() + 60 * ((work.isOn ? 1 : 0) + (language === 'en' ? 2 : 0) + (timer.phase === 'break' ? 4 : 0))),
    b: time.getHours() + 24 * (total * (total + 1) / 2 + done),
    c: spent('five_hour', HOUR),
    d: spent('seven_day', 24 * HOUR),
    e: bit(2) + 2 * (Math.floor(within(usage.context, 100) / 2) + 51 * left),
    f: Math.floor(known.place / 16) + 5 * within(Math.floor(today.active / 300_000), 203),
    g: bit(8) + 2 * within(today.prompts, 510),
    h: bit(4) + 2 * tokenCode(today.tokens),
  }
}

// Пульти «Сигналу» показують ще й станцію: 0 — музику вимкнено, далі 1–6. Окремого числа для неї немає, тож вона ділить два:
// запити після сотні йдуть десятками, а робота після п'яти годин — чвертями години.
export const signalGauges = (known: Known, station: number): Gauges => {
  const { prompts, active } = known.today
  const steps = Math.floor(active / 300_000)
  const asked = Math.floor(prompts < 100 ? prompts : within(90 + prompts / 10, 127))
  const worked = Math.floor(steps < 60 ? steps : within(40 + steps / 3, 101))
  const all = gauges(known)

  return { ...all, f: Math.floor(known.place / 16) + 5 * (worked + 102 * Math.floor(station / 4)), g: all.g % 2 + 2 * (asked + 128 * (station % 4)) }
}

// ---------- роздруківка на паперовій стрічці праворуч ----------

export type Live = { kind: 'since' | 'passed'; at: number }
export type Row = { left: string; right?: string; tone?: 'dim' | 'hot'; live?: Live }

export const TALL = 4
// Найвужча стрічка, на якій ще є що прочитати, і найширша, що вміщається на папері.
export const SLIM = 18
export const BROAD = 33

const big = (text: string) => text.replace(/\s+/g, ' ').trim().toUpperCase()

// Скільки тривала відповідь: 42 С, 3 ХВ, 1 ГОД 05 ХВ.
export const tookText = (ms: number, say: Words['screen']) => {
  const seconds = Math.max(0, Math.round(ms / 1000))
  const minutes = Math.round(seconds / 60)

  return seconds < 60
    ? `${seconds} ${say.second}`
    : minutes < 60 ? `${minutes} ${say.minute}` : `${Math.floor(minutes / 60)} ${say.hour} ${String(minutes % 60).padStart(2, '0')} ${say.minute}`
}

// Відповіді цієї сесії й решта подій, від найновішої.
const logged = ({ turns, events }: Known, say: Words): Row[] => {
  const { screen } = say
  const first = Math.min(...turns.map(one => one.at))
  const rows = [
    ...turns.map(one => ({ at: one.at, text: one.isStopped ? screen.stopped : screen.answered, tag: one.took > 0 ? tookText(one.took, screen) : '' })),
    ...events.filter(one => one.icon !== 'chat' || one.at < first).map(one => ({ at: one.at, text: big(one.text), tag: big(one.tag) })),
  ]

  return rows.sort((a, b) => b.at - a.at).map(one => ({ left: `${clockText(one.at)} /${one.text}`, right: one.tag, tone: 'dim' }))
}

// Перший рядок — чи працює Claude, далі дві найближчі справи, решту займає журнал.
export const slipRows = (known: Known, say: Words): Row[] => {
  const { screen } = say
  const last = known.turns.reduce((most, one) => Math.max(most, one.at), 0) || known.events.find(one => one.icon === 'chat')?.at || 0
  const open = known.tasks.filter(one => one.doneDay === '').slice(0, 2)
  const top: Row = known.work.isOn
    ? { left: `///${screen.thinks}`, live: { kind: 'passed', at: known.work.at }, tone: 'hot' }
    : last > 0 ? { left: `///${screen.last}`, live: { kind: 'since', at: last }, tone: 'hot' } : { left: `///${screen.ready}`, tone: 'hot' }

  return [top, ...open.map((one): Row => ({ left: `[ ] ${big(one.text)}` })), ...logged(known, say)].slice(0, TALL)
}

// ---------- приймач під курсором ----------
// Де сцена малює ручку й клавіші, у точках екрана: вбік — від середини чату, вгору — від низу вікна. Прилади в усіх трьох місцях
// стоять на сталій висоті, тож вікно може бути якої завгодно висоти. keys — середини трьох колонок, press — низ нижнього ряду, межа й верх верхнього.
type Panel = { knob: [number, number]; turn: [number, number]; keys: number[]; press: [number, number, number] }
export const PANELS: Record<PlaceName, Panel> = {
  bridge: { knob: [-660, -540], turn: [40, 152], keys: [-512, -466, -420], press: [54, 99, 146] },
  post: { knob: [-630, -503], turn: [118, 242], keys: [-476, -436, -396], press: [145, 189, 236] },
  room: { knob: [-668, -528], turn: [106, 230], keys: [-501, -452, -403], press: [108, 160, 210] },
}
// Поле вводу завширшки 640 точок, і біля нього застосунок лічить клітинки від місця за десять точок праворуч. Низ його шару — на 12 точок
// вище за край вікна. Рядок там не звичайний, а 1,2 розміру шрифту коду: 13 точок, а літера завширшки 6,5.
const START = 330
const FOOT = 12
const ROW = 13
const LETTER = 6.5

export const dialOf = (place: PlaceName) => {
  const { knob: [from, to], turn: [under, over], keys, press: [low, cut, high] } = PANELS[place]
  const half = (keys[1]! - keys[0]!) / 2
  const base = Math.min(under, low)
  // Висоту застосунок приймає лише цілими рядками.
  const rows = Math.ceil((Math.max(over, high) - base) / ROW)
  const roof = base + rows * ROW
  const across = (x: number) => (x - from) / LETTER
  const down = (y: number) => (roof - y) / ROW

  return {
    left: (from - START) / LETTER, low: (base - FOOT) / ROW, rows, columns: across(keys[2]! + half),
    zones: [
      { station: -1, from: 0, to: across(to), top: down(over), bottom: down(under) },
      ...[0, 1, 2, 3, 4, 5].map(i => ({
        station: i, from: across(keys[i % 3]! - half), to: across(keys[i % 3]! + half), top: down(i < 3 ? high : cut), bottom: down(i < 3 ? cut : low),
      })),
    ],
  }
}
