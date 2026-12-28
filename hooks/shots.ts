import type { Day, Happening, Language, LookName, Usage } from '../types'
import { eventsCard, limitsCard, pathCard, todayCard } from './cards'
import type { Path } from './cards'
import { bigTime } from './clock'
import type { Face } from './clock'
import { sceneHead } from './head'
import { SKINS } from './skins'
import { WORDS } from './words'

// Великі малюнки панелі, описані самими числами.
export type Shot =
  | { kind: 'head'; look: LookName; face: Face }
  | { kind: 'time'; look: LookName; face: Face; preset: number }
  | { kind: 'today'; look: LookName; language: Language; day: Day; goal: number }
  | { kind: 'events'; look: LookName; language: Language; events: Happening[]; today: string }
  | { kind: 'limits'; look: LookName; language: Language; usage: Usage }
  | { kind: 'path'; look: LookName; language: Language; path: Path }

const draw = (shot: Shot): string => {
  const skin = SKINS[shot.look]

  switch (shot.kind) {
    case 'head': return sceneHead(shot.look, skin, shot.face)
    case 'time': return bigTime(skin, shot.face, shot.preset)
    case 'today': return todayCard(skin, WORDS[shot.language], shot.day, shot.goal)
    case 'events': return eventsCard(skin, WORDS[shot.language], shot.events, shot.today)
    case 'limits': return limitsCard(skin, WORDS[shot.language], shot.usage)
    case 'path': return pathCard(skin, WORDS[shot.language], shot.path)
  }
}

const made = new Map<string, { key: string; source: string }>()

// Застосунок просить панель наново на кожен рух коліщатка, тож незмінний малюнок не складається двічі.
export const drawShot = (shot: Shot): string => {
  const key = JSON.stringify(shot)
  const held = made.get(shot.kind)

  if (held?.key === key) {
    return held.source
  }
  const source = draw(shot)
  made.set(shot.kind, { key, source })

  return source
}
