import type { Chat, Day, Journal } from '../types'

const MINUTE = 60_000

// Перерва довша за цю вже не рахується як робота.
export const PAUSE = 15 * MINUTE

export const NO_DAY: Day = { active: 0, focus: 0, prompts: 0, tokens: 0 }

const two = (value: number) => String(value).padStart(2, '0')

export const dayKey = (at: number) => {
  const date = new Date(at)

  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export const clockText = (at: number) => `${two(new Date(at).getHours())}:${two(new Date(at).getMinutes())}`

// Скільки дійсно працювали від минулої події: довгі паузи відкидаються, довга відповідь Claude рахується лише частково.
export const workedSince = (last: number, now: number, isAnswer: boolean) => {
  const gap = Math.max(0, now - last)

  return last === 0 ? 0 : gap <= PAUSE ? gap : isAnswer ? PAUSE : 0
}

export const added = <T extends Day | Chat>(one: T, more: Partial<Day>): T => ({
  ...one,
  active: one.active + (more.active ?? 0),
  prompts: one.prompts + (more.prompts ?? 0),
  tokens: one.tokens + (more.tokens ?? 0),
  ...('focus' in one && { focus: one.focus + (more.focus ?? 0) }),
})

const before = (key: string, days: number) => {
  const [year, month, day] = key.split('-').map(Number) as [number, number, number]

  return dayKey(new Date(year, month - 1, day - days, 12).getTime())
}

const isLively = (day: Day | undefined) => day !== undefined && (day.prompts > 0 || day.focus > 0)

// Дні поспіль. Якщо сьогодні ще тихо, рахунок тримається за вчора.
export const streakOf = (days: Journal['days'], today: string) => {
  let count = 0
  let at = isLively(days[today]) ? 0 : 1

  while (isLively(days[before(today, at)])) {
    count += 1
    at += 1
  }

  return count
}

export const totalDays = (days: Journal['days']) => Object.values(days).filter(isLively).length

// Останні тридцять днів, від давнього до сьогодні: 0 — тихо, 4 — найжвавіше.
export const heatOf = (days: Journal['days'], today: string) =>
  Array.from({ length: 30 }, (_, i) => {
    const day = days[before(today, 29 - i)]
    const minutes = ((day?.active ?? 0) + (day?.focus ?? 0)) / MINUTE

    return !isLively(day) ? 0 : minutes < 30 ? 1 : minutes < 90 ? 2 : minutes < 180 ? 3 : 4
  })

export const spanText = (ms: number, hour: string, minute: string) => {
  const minutes = Math.floor(ms / MINUTE)
  const hours = Math.floor(minutes / 60)

  return hours > 0 ? `${hours} ${hour} ${two(minutes % 60)} ${minute}` : `${minutes} ${minute}`
}

export const countText = (value: number, millions: string, thousands: string, point: string) =>
  value >= 999_500 ? `${(value / 1_000_000).toFixed(1).replace('.', point)}${millions}` : value >= 1000 ? `${Math.round(value / 1000)}${thousands}` : String(value)

// один день, два дні, п'ять днів
export const plural = (value: number, one: string, few: string, many: string) => {
  const tail = value % 100

  return tail >= 11 && tail <= 14 ? many : value % 10 === 1 ? one : value % 10 >= 2 && value % 10 <= 4 ? few : many
}
