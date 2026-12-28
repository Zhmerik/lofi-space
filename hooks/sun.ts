import type { Daytime, Language } from '../types'

export const DAYTIMES: { name: Daytime | 'auto'; label: Record<Language, string> }[] = [
  { name: 'auto', label: { uk: 'Як за вікном', en: 'Real time' } },
  { name: 'dawn', label: { uk: 'Ранок', en: 'Morning' } },
  { name: 'day', label: { uk: 'День', en: 'Day' } },
  { name: 'dusk', label: { uk: 'Вечір', en: 'Evening' } },
  { name: 'night', label: { uk: 'Ніч', en: 'Night' } },
]

export type Light = { light: number; warm: number }

const FIXED: Record<Daytime, Light> = {
  dawn: { light: 0.6, warm: 1 },
  day: { light: 1, warm: 0 },
  dusk: { light: 0.4, warm: 1 },
  night: { light: 0, warm: 0 },
}

const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

// Висота сонця на широті України: узимку темніє рано, улітку пізно. Рівні округлено, щоб фон не перемальовувався щохвилини.
export const lightAt = (date: Date): Light => {
  const start = new Date(date.getFullYear(), 0, 1)
  const day = (date.getTime() - start.getTime()) / 86_400_000
  const isSummer = start.getTimezoneOffset() - date.getTimezoneOffset() > 0
  const noon = isSummer ? 13 : 12
  const turn = ((date.getHours() + date.getMinutes() / 60 - noon) / 12) * Math.PI
  const tilt = -0.409 * Math.cos(((day + 10) / 365.25) * 2 * Math.PI)
  const place = 0.855
  const height = Math.sin(place) * Math.sin(tilt) + Math.cos(place) * Math.cos(tilt) * Math.cos(turn)
  const round = (x: number) => Math.round(x * 20) / 20

  return { light: round(step(-0.13, 0.12, height)), warm: round(Math.max(0, 1 - Math.abs(height - 0.02) / 0.15)) }
}

export const lightFor = (choice: Daytime | 'auto', date: Date): Light => (choice === 'auto' ? lightAt(date) : FIXED[choice])
