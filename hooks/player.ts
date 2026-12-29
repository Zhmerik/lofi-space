import type { EngineInterface } from 'claude-code'

import type { Language, PieceName } from '../types'
import { PARTS } from './pieces'

// Станції приймача: справжні вільні записи, клавіші 1–6. Дограла одна — стрілка сама йде до наступної.
export const PIECES: { name: PieceName; title: Record<Language, string> }[] = [
  { name: 'nocturne', title: { uk: 'Шопен, Ноктюрн, ор. 9 № 2', en: 'Chopin, Nocturne, Op. 9 No. 2' } },
  { name: 'gymnopedie', title: { uk: 'Саті, Гімнопедія № 1', en: 'Satie, Gymnopédie No. 1' } },
  { name: 'raindrop', title: { uk: 'Шопен, прелюдія «Краплі дощу»', en: 'Chopin, “Raindrop” Prelude' } },
  { name: 'moonlight', title: { uk: 'Бетховен, «Місячна соната»', en: 'Beethoven, “Moonlight” Sonata' } },
  { name: 'prelude', title: { uk: 'Рахманінов, Прелюдія, ор. 32 № 10', en: 'Rachmaninoff, Prelude, Op. 32 No. 10' } },
  { name: 'summer', title: { uk: 'Вівальді, «Літо», гроза', en: 'Vivaldi, “Summer”, the storm' } },
]

// Хвиля станції на шкалі від 50 до 250 кілогерців; за тією самою лічбою стрілку малюють сцени.
export const khzOf = (station: number) => 68 + 31 * station

// Застосунок бере шматки до мегабайта. Наступний готується заздалегідь і вступає рівно тоді, коли в попередньому лишився сам відзвук.
const AHEAD = 9000
const FETCH = 6000
const OVERLAP = 1400
const TUNING = 550
const REST = 5000

type Wanted = { station: number; gain: number }
type Timer = { cancel: () => void }

let playing: Wanted | undefined
let at = { piece: 0, part: 0 }
let isLost = false
let stops: AbortController[] = []
let timers: Timer[] = []

const hush = () => {
  timers.forEach(one => one.cancel())
  stops.forEach(one => one.abort())
  timers = []
  stops = []
}

const fileOf = (piece: number, part: number) => `sounds/${PIECES[piece]!.name}-${part + 1}.wav`

const after = (piece: number, part: number) =>
  part + 1 < PARTS[PIECES[piece]!.name]!.length ? { piece, part: part + 1 } : { piece: (piece + 1) % PIECES.length, part: 0 }

// Петля замість одного разу: якщо вікно згорнути й відкрити, застосунок сам почне цей шматок знову.
function loop($: EngineInterface, asset: string, gain: number, lost: () => void) {
  const stop = new AbortController()
  stops.push(stop)
  $.audio.play({ asset }, { shouldLoop: true, gain, signal: stop.signal }).then(
    () => !stop.signal.aborted && lost(),
    (why: unknown) => {
      if (!stop.signal.aborted) {
        $.ui.log(`music: ${String(why)}`)
        lost()
      }
    },
  )

  return stop
}

function later($: EngineInterface, ms: number, run: () => void) {
  timers = [...timers.slice(-8), $.clock.after(ms, run)]
}

function start($: EngineInterface, gain: number, tell: (name: PieceName | '') => void) {
  const { piece, part } = at
  const long = PARTS[PIECES[piece]!.name]![part]! * 1000
  const next = after(piece, part)
  const isLast = next.part === 0
  isLost = false
  const stop = loop($, fileOf(piece, part), gain, () => { isLost = true })
  playing = { station: piece, gain }
  tell(PIECES[piece]!.name)
  later($, long - AHEAD, () => {
    const early = loop($, fileOf(next.piece, next.part), 0, () => undefined)
    later($, FETCH, () => early.abort())
  })
  later($, long + (isLast ? REST : 0), () => {
    at = next
    start($, gain, tell)
  })
  later($, long + OVERLAP, () => {
    stop.abort()
    stops = stops.filter(one => !one.signal.aborted)
  })
}

// want немає — тиша. isTurned: людина щойно сама перемкнула, тож приймач коротко шукає хвилю.
// Саме function: рушій простежує $ в інший файл лише так.
export function syncMusic($: EngineInterface, want: Wanted | undefined, isTurned: boolean, tell: (name: PieceName | '') => void) {
  if (want === undefined) {
    if (playing !== undefined) {
      hush()
      playing = undefined
      tell('')
    }

    return
  }
  const isSame = playing?.station === want.station

  if (isSame && playing?.gain === want.gain && !isLost) {
    return
  }
  hush()
  at = isSame ? at : { piece: want.station, part: 0 }
  playing = want
  isLost = false

  if (isTurned && !isSame) {
    $.audio.play({ asset: 'sounds/tune.wav' }, { gain: want.gain }).catch((why: unknown) => $.ui.log(`music: ${String(why)}`))
    later($, TUNING, () => start($, want.gain, tell))
  } else {
    start($, want.gain, tell)
  }
}
