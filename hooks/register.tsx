import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement, ThemeSetArgs } from 'claude-code'

import type { BlockName, Chat, Day, Daytime, FocusTimer, Happening, Journal, Language, Limit, Link, LookName, ModeName, Note, Phase, PlaceName, Prompt, Choices, SoundName, Tab, Task, Turn, Usage, Work } from '../types'
import { placeCard, themeCard } from './card'
import type { Face } from './clock'
import { BLOCKS, MODES, PLACES, PROMPTS } from './content'
import { bigButton, blank, chip, heading, longButton, tab as tabButton, taskRow, tile, volumeBar } from './draw'
import { told as translated } from './events'
import type { IconName } from './icons'
import { added, clockText, dayKey, heatOf, NO_DAY, PAUSE, streakOf, totalDays, workedSince } from './journal'
import { isOurs, LOOKS, placeBackdrop, SCENE, sceneOf, VIEWS } from './looks'
import { BROAD, dialOf, gauges, placeOf, signalGauges, SLIM, slipRows, TALL } from './readings'
import type { Known } from './readings'
import { khzOf, PIECES, syncMusic } from './player'
import { gather, groupOf, isLink, placed, toggled } from './notes'
import { drawShot } from './shots'
import type { Shot } from './shots'
import { SKINS } from './skins'
import { hasWriting, loudOf, soundOf, SOUNDS } from './sounds'
import { NIGHTS, STILLS } from './stills'
import { DAYTIMES, lightFor } from './sun'
import { homeLanguage, LANGUAGES, WORDS } from './words'
import type { Words } from './words'

// Ці сцени міняються за годинником; в інших завжди ніч.
const SUNLIT: LookName[] = ['waterfall', 'castle']

const PANE = 'lofi-space'
const TITLE = 'Lofi Space'
const MINUTE = 60_000
const MOST_TASKS = 20
const IDLE: FocusTimer = { phase: 'idle', endsAt: 0, minutes: 0, left: 0 }

const TABS: { name: Tab; icon: IconName; share: number }[] = [
  { name: 'work', icon: 'code', share: 28 },
  { name: 'notes', icon: 'notes', share: 30 },
  { name: 'look', icon: 'look', share: 28 },
  { name: 'settings', icon: 'gear', share: 13 },
]

const NO_CHAT: Chat = { at: 0, active: 0, prompts: 0, tokens: 0 }
const PLAIN: Choices = { hidden: [], hours: 2, isRestTold: true, volume: 3, language: 'uk' }

const notes = atom({ plugin: 'lofi-space', key: 'notes' } as const, [], { shape: 'notes-2' })
const links = atom({ plugin: 'lofi-space', key: 'links' } as const, [], { shape: 'links-1' })
const picked = atom({ plugin: 'lofi-space', key: 'picked' } as const, '', { shape: 'picked-1' })
const prompts = atom({ plugin: 'lofi-space', key: 'prompts' } as const, [], { shape: 'prompts-1' })
const modes = atom({ plugin: 'lofi-space', key: 'modes' } as const, [], { shape: 'modes-1' })
const dropping = atom({ plugin: 'lofi-space', key: 'dropping' } as const, '', { shape: 'dropping-1' })
const look = atom({ plugin: 'lofi-space', key: 'look' } as const, 'waterfall', { shape: 'look-3' })
const timer = atom({ plugin: 'lofi-space', key: 'timer' } as const, IDLE, { shape: 'timer-1' })
const tab = atom({ plugin: 'lofi-space', key: 'tab' } as const, 'work', { shape: 'tab-1' })
const answer = atom({ plugin: 'lofi-space', key: 'answer' } as const, '', { shape: 'answer-1' })
const usage = atom({ plugin: 'lofi-space', key: 'usage' } as const, { context: 0, limits: [] }, { shape: 'usage-3' })
const backdrop = atom({ plugin: 'lofi-space', key: 'backdrop' } as const, '', { shape: 'backdrop-1' })

const daytime = atom({ plugin: 'lofi-space', key: 'daytime' } as const, 'auto', { shape: 'daytime-1' })
const minute = atom({ plugin: 'lofi-space', key: 'minute' } as const, 720, { shape: 'minute-1' })
const sound = atom({ plugin: 'lofi-space', key: 'sound' } as const, 'music', { shape: 'sound-1' })
const preset = atom({ plugin: 'lofi-space', key: 'preset' } as const, 25, { shape: 'preset-1' })
const anchor = atom({ plugin: 'lofi-space', key: 'anchor' } as const, 0, { shape: 'anchor-1' })
const journal = atom({ plugin: 'lofi-space', key: 'journal' } as const, { days: {}, chat: NO_CHAT, events: [] }, { shape: 'journal-1' })
const spot = atom({ plugin: 'lofi-space', key: 'place' } as const, 'bridge', { shape: 'place-1' })
const piece = atom({ plugin: 'lofi-space', key: 'piece' } as const, '', { shape: 'piece-1' })
const station = atom({ plugin: 'lofi-space', key: 'station' } as const, 0, { shape: 'station-1' })
const tasks = atom({ plugin: 'lofi-space', key: 'tasks' } as const, [], { shape: 'tasks-1' })
const settings = atom({ plugin: 'lofi-space', key: 'tuning' } as const, PLAIN, { shape: 'tuning-2' })
const room = atom({ plugin: 'lofi-space', key: 'room' } as const, { pane: 0, gutter: 0, side: 0 }, { shape: 'room-2' })

const work = atom({ plugin: 'lofi-space', key: 'work' } as const, { isOn: false, at: 0 }, { shape: 'work-1' })
const turns = atom({ plugin: 'lofi-space', key: 'turns' } as const, [], { shape: 'turns-1' })

// Ширина однієї клітинки біля поля вводу, у точках екрана.
const CELL = 6.6

// Відступ роздруківки від чату й від низу, у клітинках тексту: так вона лягає на папір, який малює сцена.
const ASIDE = 7.5
const LIFT = 2.6
// Вужче поле збоку від чату вже не вміщає клавіш приймача.
const KEYS = 30

// Слова тією мовою, яку людина вибрала в налаштуваннях.
const words = async ($: EngineInterface) => WORDS[(await read($, settings)).language]

// ---------- збережене між сесіями ----------

const isPrompt = (one: unknown): one is Prompt =>
  typeof one === 'object' && one !== null && 'id' in one && typeof one.id === 'string' && 'text' in one && typeof one.text === 'string'

const heldList = async ($: EngineInterface, key: 'notes' | 'prompts') => {
  const held = await $.store.get(key)

  return Array.isArray(held) ? held.filter(isPrompt) : []
}

// Сховище спільне для всіх сесій, тож кожна зміна починається з нього.
const changePrompts = async ($: EngineInterface, edit: (list: Prompt[]) => Prompt[]) => {
  const list = edit(await heldList($, 'prompts'))
  await $.store.set('prompts', list)
  await update($, prompts, () => list)
}

const changeNotes = async ($: EngineInterface, edit: (list: Note[]) => Note[]) => {
  const list = edit((await heldList($, 'notes')).map(placed))
  await $.store.set('notes', list)
  await update($, notes, () => list)
}

const heldLinks = async ($: EngineInterface): Promise<Link[]> => {
  const held = await $.store.get('links')

  return Array.isArray(held) ? held.filter(isLink) : []
}

const changeLinks = async ($: EngineInterface, edit: (list: Link[]) => Link[]) => {
  const list = edit(await heldLinks($))
  await $.store.set('links', list)
  await update($, links, () => list)
}

const addPrompt = async ($: EngineInterface, value: string) => {
  const text = value.trim()

  if (text !== '') {
    await changePrompts($, all => [{ id: crypto.randomUUID(), text }, ...all])
  }
}

const addNote = async ($: EngineInterface, value: string) => {
  const text = value.trim()

  if (text !== '') {
    const id = crypto.randomUUID()
    await changeNotes($, all => [...all, placed({ id, text }, all.length)])
    await update($, picked, () => id)
    await remember($, 'pin', (await words($)).events.note)
  }
}

const dropNote = async ($: EngineInterface, id: string) => {
  await changeNotes($, all => all.filter(one => one.id !== id))
  await changeLinks($, all => all.filter(one => !one.includes(id)))
  await update($, picked, () => '')
  await update($, dropping, () => '')
}

const pickNote = ($: EngineInterface, id: string) => update($, picked, () => id)

const field = (data: unknown, name: string): unknown =>
  typeof data === 'object' && data !== null && name in data ? (data as Record<string, unknown>)[name] : undefined

// Що людина зробила мишкою на дошці.
const onBoard = async ($: EngineInterface, data: unknown) => {
  const kind = field(data, 'kind')
  const id = field(data, 'id')
  const from = field(data, 'from')
  const to = field(data, 'to')
  const x = field(data, 'x')
  const y = field(data, 'y')

  if (kind === 'pick' && typeof id === 'string') {
    await pickNote($, id)
  } else if (kind === 'link' && typeof from === 'string' && typeof to === 'string') {
    await changeLinks($, all => toggled(all, from, to))
  } else if (kind === 'move' && typeof x === 'number' && typeof y === 'number') {
    // Пересунута картка лягає поверх інших.
    await changeNotes($, all => {
      const moved = all.find(one => one.id === id)

      return moved ? [...all.filter(one => one.id !== id), { ...moved, x, y }] : all
    })
  }
}

const toggleMode = async ($: EngineInterface, name: ModeName) => {
  const now = await read($, modes)
  const list = now.includes(name) ? now.filter(one => one !== name) : [...now, name]
  await $.store.set('modes', list)
  await update($, modes, () => list)
}

// ---------- облік часу й подій ----------

const isBag = (one: unknown): one is Record<string, unknown> => typeof one === 'object' && one !== null && !Array.isArray(one)
const amount = (one: unknown) => (typeof one === 'number' && Number.isFinite(one) ? one : 0)

const heldDays = async ($: EngineInterface): Promise<Record<string, Day>> => {
  const held = await $.store.get('days')

  return isBag(held)
    ? Object.fromEntries(Object.entries(held).filter(([, one]) => isBag(one)).map(([name, one]) => {
      const day = one as Record<string, unknown>

      return [name, { active: amount(day['active']), focus: amount(day['focus']), prompts: amount(day['prompts']), tokens: amount(day['tokens']) }]
    }))
    : {}
}

const heldChats = async ($: EngineInterface): Promise<Record<string, Chat>> => {
  const held = await $.store.get('chats')

  return isBag(held)
    ? Object.fromEntries(Object.entries(held).filter(([, one]) => isBag(one)).map(([name, one]) => {
      const chat = one as Record<string, unknown>

      return [name, { at: amount(chat['at']), active: amount(chat['active']), prompts: amount(chat['prompts']), tokens: amount(chat['tokens']) }]
    }))
    : {}
}

const heldEvents = async ($: EngineInterface): Promise<Happening[]> => {
  const held = await $.store.get('events')

  return Array.isArray(held)
    ? held.filter(isBag).map(one => ({ at: amount(one['at']), icon: String(one['icon'] ?? 'check'), text: String(one['text'] ?? ''), tag: String(one['tag'] ?? '') })).filter(one => one.text !== '')
    : []
}

const syncJournal = async ($: EngineInterface) => {
  const chat = (await heldChats($))[await $.session.id()] ?? NO_CHAT
  const next: Journal = { days: await heldDays($), chat, events: await heldEvents($) }
  await update($, journal, () => next)
}

// Та сама подія кілька разів поспіль стоїть одним рядком з числом.
const remember = async ($: EngineInterface, icon: IconName, text: string, tag = '') => {
  const { language } = await read($, settings)
  const all = await heldEvents($)
  const at = await $.clock.now()
  const again = all[0] && translated(all[0], language).text === text && tag === '' ? all[0] : undefined
  const count = again ? Number(/^×(\d+)$/.exec(again.tag)?.[1] ?? 1) + 1 : 1
  const next = [{ at, icon, text, tag: again ? `×${count}` : tag }, ...(again ? all.slice(1) : all)].slice(0, 20)
  await $.store.set('events', next)
  await update($, journal, was => ({ ...was, events: next }))
}

const credit = async ($: EngineInterface, more: Partial<Day>) => {
  const now = await $.clock.now()
  const days = await heldDays($)
  const today = dayKey(now)
  days[today] = added(days[today] ?? NO_DAY, more)
  await $.store.set('days', Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-400)))
  const id = await $.session.id()
  const chats = await heldChats($)
  chats[id] = added(chats[id] ?? { ...NO_CHAT, at: now }, more)
  await $.store.set('chats', Object.fromEntries(Object.entries(chats).sort(([, a], [, b]) => b.at - a.at).slice(0, 80)))
  await syncJournal($)
}

// Кожне повідомлення й кожна відповідь додають час від попередньої події.
const onActivity = async ($: EngineInterface, more: Partial<Day>, isAnswer: boolean) => {
  const now = await $.clock.now()
  const held = await $.store.get('pace')
  const pace = isBag(held) ? held : {}
  const last = amount(pace['last'])
  const isFresh = last === 0 || (now - last > PAUSE && !isAnswer)
  const since = isFresh ? now : amount(pace['since'])
  const told = isFresh ? 0 : amount(pace['told'])
  const isTired = !isAnswer && (await read($, settings)).isRestTold && now - since >= 90 * MINUTE && now - Math.max(told, since) >= 60 * MINUTE
  await $.store.set('pace', { last: now, since, told: isTired ? now : told })
  await credit($, { ...more, active: workedSince(last, now, isAnswer) })

  if (isTired) {
    const say = await words($)
    $.ui.toast(say.tired(say.span(now - since)))
  }
}

const changeSettings = async ($: EngineInterface, edit: (was: Choices) => Choices) => {
  // Мову чи блоки могли змінити в іншому відкритому чаті, тож основа завжди береться зі сховища.
  const next = edit(await heldSettings($))
  await $.store.set('settings', next)
  await update($, settings, () => next)
}

const heldSettings = async ($: EngineInterface): Promise<Choices> => {
  const held = await $.store.get('settings')

  if (!isBag(held)) {
    // До вибору мови плагін був лише українським, тож давні користувачі лишаються з нею.
    const marks = await Promise.all(['look', 'days', 'notes', 'tasks', 'prompts', 'sound', 'daytime'].map(one => $.store.get(one)))
    const isKnown = marks.some(one => one !== undefined)

    return { ...PLAIN, language: isKnown ? 'uk' : homeLanguage() }
  }
  const hidden = held['hidden']
  const inside = (value: unknown, most: number, plain: number) => (typeof value === 'number' && value >= 1 && value <= most ? Math.round(value) : plain)

  return {
    hidden: BLOCKS.map(one => one.name).filter(one => Array.isArray(hidden) && hidden.includes(one)),
    hours: inside(held['hours'], 4, PLAIN.hours),
    isRestTold: held['isRestTold'] !== false,
    volume: inside(held['volume'], 5, PLAIN.volume),
    language: LANGUAGES.find(one => one.name === held['language'])?.name ?? 'uk',
  }
}

const isTask = (one: unknown): one is Task => isPrompt(one) && 'doneDay' in one && typeof one.doneDay === 'string'

const heldTasks = async ($: EngineInterface): Promise<Task[]> => {
  const held = await $.store.get('tasks')

  if (Array.isArray(held)) {
    return held.filter(isTask)
  }
  // Раніше була одна «головна справа»; незроблена стає першою в списку.
  const old = await $.store.get('goal')
  const text = isBag(old) && old['isDone'] !== true ? String(old['text'] ?? '') : ''

  return text === '' ? [] : [{ id: 'goal', text, doneDay: '' }]
}

// Зроблене видно до кінця дня, незроблене чекає скільки треба.
const changeTasks = async ($: EngineInterface, change: (all: Task[], today: string) => Task[]) => {
  const today = dayKey(await $.clock.now())
  const next = change(await heldTasks($), today).filter(one => one.doneDay === '' || one.doneDay === today)
  await $.store.set('tasks', next)
  await update($, tasks, () => next)
  await update($, dropping, () => '')
}

const addTask = async ($: EngineInterface, value: string) => {
  const text = value.trim()

  if (text === '') {
    return
  }
  const now = await $.clock.now()

  if ((await heldTasks($)).filter(one => one.doneDay === '').length >= MOST_TASKS) {
    $.ui.toast((await words($)).tooMany(MOST_TASKS))

    return
  }
  await changeTasks($, all => [...all, { id: `task-${now}-${all.length}`, text, doneDay: '' }])
}

const toggleTask = async ($: EngineInterface, id: string) => {
  const was = (await heldTasks($)).find(one => one.id === id)
  await changeTasks($, (all, today) => all.map(one => (one.id === id ? { ...one, doneDay: one.doneDay === '' ? today : '' } : one)))

  if (was?.doneDay === '') {
    await remember($, 'check', (await words($)).events.done)
  }
}

// ---------- панель і тема ----------

// Мить, від якої годинники на малюнках ведуть відлік.
const settle = async ($: EngineInterface) => {
  const now = await $.clock.now()
  await update($, anchor, () => now)
}

const openTab = async ($: EngineInterface, name: Tab) => {
  if ((await read($, timer)).phase !== 'idle') {
    await settle($)
  }
  await update($, tab, () => name)
}

// Короткий журнал фону: що відповів застосунок і чи просив він сцену.
let log: string[] = []
let isSceneAsked = false
// Сцена, що стоїть зараз, і номер останньої зміни теми: лише остання має право попереджати.
let standing = ''
let themeTurn = 0
let isWriting = false

const note = (line: string) => {
  log = [...log, line].slice(-40)
}

const openPane = async ($: EngineInterface) => {
  const opened = await $.ui.open({ id: PANE, title: TITLE })
  note(`pane: ${opened.isPlaced ? 'placed' : opened.reason}`)
  let isPlaced = opened.isPlaced

  // Вікно могло саме перемальовуватись: перш ніж казати, що місця нема, дивимось ще раз.
  if (!isPlaced) {
    await $.clock.sleep(700)
    isPlaced = (await $.ui.panes().catch(() => [])).some(one => one.id === PANE && one.isPlaced)
  }
  await settle($)
  await syncJournal($)

  return isPlaced
}

// Пульт друкує, поки Claude відповідає: звук теми міняється, картинка лишається. Коротких пауз між ходами не чути.
const syncWriting = ($: EngineInterface) => {
  $.clock.after(700, async () => {
    const isOn = (await read($, work)).isOn
    const name = await read($, look)

    if (isOn !== isWriting) {
      isWriting = isOn

      if (hasWriting(name) && (await read($, sound)) !== 'off' && !((await read($, sound)) === 'music' && await isRecorded($, name)) && (await read($, backdrop)) !== 'hidden') {
        await setTheme($, name)
      }
    }
  })
}

// На Mac застосунок грав би записи з усіх відкритих чатів одразу, тож там лишається музика з чисел.
let isMac: boolean | undefined

const isRecorded = async ($: EngineInterface, name: LookName) => {
  if (name !== 'signal') {
    return false
  }
  isMac ??= await $.session.info().then(one => one.platform === 'macos', () => false)

  return !isMac
}

// Ручку чи клавішу щойно зрушили, а нова станція ще не вступила.
let isTuning = false

const playStation = async ($: EngineInterface, isOn: boolean, isTurned: boolean) => {
  const { volume } = await read($, settings)
  const chosen = await read($, station)
  syncMusic($, isOn ? { station: chosen, gain: loudOf(volume) } : undefined, isTurned, now => {
    void update($, piece, () => now)
    // Дограла станція — стрілка переходить на наступну разом із музикою.
    // Поки людина вибирає іншу, стара не має її перебити.
    void update($, station, was => (now === '' || isTuning ? was : PIECES.findIndex(one => one.name === now)))
  })
}

const setTheme = async ($: EngineInterface, name: LookName, isTurned = false) => {
  const { theme: plainTheme, label } = LOOKS.find(one => one.name === name) ?? LOOKS[0]!
  const { language, volume } = await read($, settings)
  const chosen = await read($, spot)
  const scene = sceneOf(name, chosen)
  const base: ThemeSetArgs = {
    ...plainTheme,
    ...(name === 'signal' && { backdrop: placeBackdrop(chosen) }),
    ...(plainTheme.colors && { colors: { ...plainTheme.colors, label: label[language] } }),
  }
  themeTurn += 1
  const turn = themeTurn

  // Коли міняється лише звук, сцена та сама, і застосунок не мусить питати про неї знову.
  if (standing !== scene) {
    isSceneAsked = false
    standing = scene
  }
  await update($, backdrop, () => '')

  const heard = await read($, sound)
  const isTaped = await isRecorded($, name)
  const audible = soundOf(name, heard, volume, isWriting, isTaped)
  const theme = audible ? { ...base, sound: audible } : base
  let reason = ''

  try {
    const set = await $.theme.set(theme)
    reason = set.isDrawn ? '' : set.reason
  } catch (error) {
    // Старіша збірка може не знати звуку чи стилю: лишаються кольори й фон.
    $.ui.log(String(error))
    reason = String(error)
    const { style: _, ...plain } = base
    await $.theme.set(plain)
  }
  note(`theme ${name}: ${reason === '' ? 'drawn' : reason}`)

  // Поки тема ставилась, могли вибрати вже іншу: музику веде лише остання.
  if (turn === themeTurn) {
    await playStation($, isTaped && heard === 'music' && reason === '', isTurned)
  }
  $.clock.after(3000, async () => {
    if (!isSceneAsked && turn === themeTurn) {
      note(`theme ${name}: scene not asked`)
      await update($, backdrop, () => 'hidden')
    }
    void $.store.set('background-log', log)
  })
}

const chooseLook = async ($: EngineInterface, name: LookName) => {
  // Спершу сцена, далі панель, а запис на диск останнім: чекати на нього нема чого.
  const drawn = setTheme($, name, true)
  await update($, look, () => name)
  await drawn

  // Поки тема ставилась, людина могла вибрати вже іншу.
  if ((await read($, look)) !== name) {
    return
  }
  await $.store.set('look', name)
  await remember($, 'look', (await words($)).themeEvent(LOOKS.find(one => one.name === name)!.label[(await read($, settings)).language]))
}

const choosePlace = async ($: EngineInterface, name: PlaceName) => {
  await update($, spot, () => name)
  await setTheme($, 'signal', true)

  // Поки сцена ставилась, людина могла вибрати вже іншу.
  if ((await read($, spot)) === name) {
    await $.store.set('place', name)
  }
}

const chooseLanguage = async ($: EngineInterface, language: Language) => {
  await changeSettings($, was => ({ ...was, language }))
  await $.command.register({ name: 'lofi', description: WORDS[language].command })
  await refreshUsage($)
}

const chooseSound = async ($: EngineInterface, name: SoundName, isTurned = false) => {
  await update($, sound, () => name)
  await setTheme($, await read($, look), isTurned)
  await $.store.set('sound', name)
}

let tuneTurn = 0

// Стрілка їде одразу, а музика вступає, щойно ручка спинилась: інакше кожна станція на шляху починала б грати.
const tune = async ($: EngineInterface, chosen: number) => {
  // Вимкнене радіо станцій не ловить: спершу його треба ввімкнути.
  if ((await read($, sound)) !== 'music' || (await read($, station)) === chosen) {
    return
  }
  tuneTurn += 1
  const turn = tuneTurn
  isTuning = true
  await update($, station, () => chosen)
  $.clock.after(300, async () => {
    if (turn !== tuneTurn) {
      return
    }
    isTuning = false
    await $.store.set('station', chosen)
    await playStation($, (await read($, sound)) === 'music' && (await read($, backdrop)) !== 'hidden' && await isRecorded($, await read($, look)), true)
  })
}

const switchRadio = async ($: EngineInterface) => {
  const isOn = (await read($, sound)) === 'music'
  await chooseSound($, isOn ? 'nature' : 'music', !isOn)
}

// Клавіша станції, що вже грає, вимикає радіо, як на справжньому приймачі.
const pressStation = async ($: EngineInterface, chosen: number) =>
  (await read($, sound)) === 'music' && (await read($, station)) === chosen ? switchRadio($) : tune($, chosen)

const onDial = async ($: EngineInterface, data: unknown) => {
  const told = typeof data === 'object' && data !== null ? data : {}
  void $.clock.after(1000, () => void $.store.set('background-log', log))
  note(`dial: ${JSON.stringify(told)}`)

  if ('station' in told && typeof told.station === 'number' && PIECES[told.station] !== undefined) {
    await tune($, told.station)
  } else if ('key' in told && typeof told.key === 'number' && PIECES[told.key] !== undefined) {
    await pressStation($, told.key)
  } else if ('knob' in told) {
    await switchRadio($)
  }
}

const chooseVolume = async ($: EngineInterface, volume: number) => {
  await changeSettings($, was => ({ ...was, volume }))
  await chooseSound($, (await read($, sound)) === 'off' ? 'nature' : await read($, sound))
}

const chooseDaytime = async ($: EngineInterface, name: Daytime | 'auto') => {
  await update($, daytime, () => name)
  await $.store.set('daytime', name)
}

// ---------- таймер і ліміти ----------

const startTimer = async ($: EngineInterface, phase: Exclude<Phase, 'idle'>, minutes: number) => {
  const endsAt = (await $.clock.now()) + minutes * MINUTE
  await settle($)
  await update($, timer, () => ({ phase, endsAt, minutes, left: minutes }))
  $.clock.after(minutes * MINUTE + 100, () => void tick($))
}

// Зупинений раніше фокус теж рахується, якщо тривав хоч хвилину.
const stopTimer = async ($: EngineInterface) => {
  const was = await read($, timer)
  await update($, timer, () => IDLE)
  const spent = was.minutes * MINUTE - Math.max(0, was.endsAt - (await $.clock.now()))

  if (was.phase === 'focus' && spent >= MINUTE) {
    const say = await words($)
    await credit($, { focus: spent })
    await remember($, 'target', say.events.focusStopped, say.minutes(Math.floor(spent / MINUTE)))
  }
}

const syncMinute = async ($: EngineInterface) => {
  const date = new Date(await $.clock.now())
  const now = date.getHours() * 60 + date.getMinutes()

  if ((await read($, minute)) !== now) {
    await update($, minute, () => now)

    // Ліміти оновлюються й тоді, коли людина просто дивиться на екран.
    if (now % 5 === 0) {
      await refreshUsage($)
    }
  }
}

// Панель перемальовується раз на хвилину, а не щосекунди.
const tick = async ($: EngineInterface) => {
  await syncMinute($)

  // Комп'ютер міг спати, тож раз на десять хвилин годинники звіряються.
  if ((await $.clock.now()) - (await read($, anchor)) > 10 * MINUTE) {
    await settle($)
  }
  const now = await read($, timer)

  if (now.phase === 'idle') {
    return
  }
  const left = Math.ceil((now.endsAt - (await $.clock.now())) / MINUTE)

  if (left <= 0) {
    const say = await words($)
    await update($, timer, () => IDLE)

    if (now.phase === 'focus') {
      await credit($, { focus: now.minutes * MINUTE })
      await remember($, 'target', say.events.focusDone, say.minutes(now.minutes))
    } else {
      await remember($, 'cup', say.events.breakDone, say.minutes(now.minutes))
    }
    const text = now.phase === 'focus' ? say.focusOver(now.minutes) : say.breakOver
    $.ui.toast(text)
    await $.ui.notify(text, { title: TITLE, key: 'timer' })
  } else if (left !== now.left) {
    await update($, timer, one => ({ ...one, left }))
  }
}

const untilText = (ms: number, say: Words) => {
  const minutes = Math.max(0, Math.round(ms / MINUTE))
  const hours = Math.floor(minutes / 60)

  if (hours >= 24) {
    return say.until(Math.floor(hours / 24), hours % 24)
  }

  return hours > 0 ? `${say.hours(hours)} ${say.minutes(minutes % 60)}` : say.minutes(minutes)
}

const limitsFrom = (held: unknown): Limit[] =>
  Array.isArray(held)
    ? held.filter((one): one is Limit => typeof one?.kind === 'string' && typeof one.percent === 'number' && typeof one.at === 'number' && typeof one.resets === 'string')
    : []

const refreshUsage = async ($: EngineInterface) => {
  const { context, rateLimits } = await $.session.usage()
  const before = await read($, usage)
  const now = await $.clock.now()
  const say = await words($)
  // До першої відповіді застосунок лімітів ще не знає: тоді лишаються останні відомі.
  const old = before.limits.length > 0 ? before.limits : limitsFrom(await $.store.get('limits'))
  const next: Usage = {
    context: Math.round(context.percent ?? 0),
    limits: rateLimits.length === 0 ? old.map(one => (one.at > now ? { ...one, resets: untilText(one.at - now, say) } : { ...one, percent: 0, resets: '', at: 0 })) : rateLimits.filter(one => one.kind in say.limitFull).map(one => ({
      kind: one.kind,
      percent: Math.round(one.percentUsed),
      resets: one.resetsAt === undefined ? '' : untilText(Date.parse(one.resetsAt) - now, say),
      at: one.resetsAt === undefined ? 0 : Date.parse(one.resetsAt),
    })),
  }

  if (JSON.stringify(before) !== JSON.stringify(next)) {
    await update($, usage, () => next)

    if (rateLimits.length > 0) {
      await $.store.set('limits', next.limits)
    }
  }
}

// Усе, що показують прилади й роздруківка теми корабля.
const knownNow = async ($: EngineInterface): Promise<Known> => {
  const now = await $.clock.now()
  const { days, events } = await read($, journal)
  const { language } = await read($, settings)
  const { pane, gutter, side } = await read($, room)

  return {
    now, language, place: placeOf(pane, gutter, side), today: days[dayKey(now)] ?? NO_DAY, timer: await read($, timer), usage: await read($, usage), work: await read($, work),
    turns: await read($, turns), tasks: await read($, tasks), events: events.map(one => translated(one, language)),
  }
}

// Що показує приймач: 0 — музику вимкнено, далі номер станції.
const tunedTo = async ($: EngineInterface) => ((await read($, sound)) === 'music' ? (await read($, station)) + 1 : 0)

// ---------- малюнки ----------

const shorten = (text: string, most: number) => (text.length > most ? `${text.slice(0, most).trimEnd()}…` : text)

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // Фон має з'явитися першим: спершу читається лише те, від чого він залежить, а решта вже після нього.
    const [mySettings, isTold, heldTime, heldSound, heldLook, heldPlace, heldStation] = await Promise.all([
      heldSettings($), $.store.get('settings'), $.store.get('daytime'), $.store.get('sound'), $.store.get('look'), $.store.get('place'), $.store.get('station'),
    ])
    const mine = LOOKS.find(one => one.name === heldLook) ?? LOOKS[0]!
    await update($, settings, () => mySettings)
    await update($, sound, () => SOUNDS.find(one => one === heldSound) ?? 'music')
    await update($, daytime, () => DAYTIMES.find(one => one.name === heldTime)?.name ?? 'auto')
    await update($, spot, () => VIEWS.find(one => one.name === heldPlace)?.name ?? 'bridge')
    await update($, station, () => (typeof heldStation === 'number' && PIECES[heldStation] !== undefined ? heldStation : 0))
    await update($, look, () => mine.name)
    await syncMinute($)
    await setTheme($, mine.name)
    const [heldNotes, strings, heldPrompts, heldModes, myTasks] = await Promise.all([
      heldList($, 'notes'), heldLinks($), heldList($, 'prompts'), $.store.get('modes'), heldTasks($),
    ])
    const known = MODES.map(one => one.name).filter(one => Array.isArray(heldModes) && heldModes.includes(one))

    // Вибрану вперше мову слід записати одразу: далі сховище вже не порожнє, і новий користувач здавався б давнім.
    if (isTold === undefined) {
      await $.store.set('settings', mySettings).catch(error => $.ui.log(String(error)))
    }
    await $.command.register({ name: 'lofi', description: WORDS[mySettings.language].command })
    await update($, notes, () => heldNotes.map(placed))
    await update($, links, () => strings)
    await update($, prompts, () => heldPrompts)
    await update($, modes, () => known)
    await update($, tasks, () => myTasks)
    await settle($)
    $.clock.every(5000, () => void tick($))
    await syncJournal($)
    await refreshUsage($)

    return next(e)
  })

  // Вікно може під'єднатися вже після старту мода: тоді тему треба ввімкнути заново.
  on('session.attach', async ($, e, next) => {
    const attached = await next(e)
    note(`attach: ${e.surface}, ${e.viewport?.columns ?? '?'} columns`)
    $.clock.after(300, async () => {
      await setTheme($, await read($, look))
    })

    return attached
  })

  on('command.run', { command: 'lofi' }, async $ => {
    const isPlaced = await openPane($)

    const say = await words($)

    // Розповідь лише для людини: у запити до Claude вона не йде й токенів не витрачає.
    return { text: [say.about, isPlaced ? say.opened : say.waiting, say.guide].join('\n\n'), isTextDisplayOnly: true }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command !== undefined || e.isMeta) {
      return next(e)
    }
    await onActivity($, { prompts: 1 }, false)
    const active = await read($, modes)

    if (active.length === 0) {
      return next(e)
    }
    const { language } = await read($, settings)
    const lines = MODES.filter(one => active.includes(one.name)).map(one => `- ${one.text[language]}`)
    const mine = `${WORDS[language].modesIntro(TITLE)}\n${lines.join('\n')}`

    return next({ ...e, context: [...(e.context ?? []), mine] })
  })

  // Застосунок сам каже, коли ліміти чи пам'ять розмови зрушили.
  on('session.measure', async ($, e, next) => {
    await refreshUsage($)

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const tokens = e.usage ? e.usage.input_tokens + e.usage.output_tokens + e.usage.cache_creation_input_tokens : 0

    if (e.agentId !== undefined) {
      if (tokens > 0) {
        await credit($, { tokens })
      }
    } else {
      await onActivity($, { tokens }, true)
      const { events } = await words($)
      await remember($, 'chat', e.isAborted ? events.answerStopped : events.answered)
      const at = await $.clock.now()
      const since = await read($, work)
      const turn: Turn = { at, took: since.isOn ? at - since.at : 0, isStopped: e.isAborted === true }
      await update($, turns, all => [turn, ...all].slice(0, 12))

      if (e.answer !== '') {
        await update($, answer, () => e.answer.slice(0, 20_000))
      }
      await refreshUsage($)
    }

    return next(e)
  })

  // Тема в застосунку одна на всіх: остання перемагає, хоч би який плагін її поставив.
  on('theme.set', async ($, e, next) => {
    const set = await next(e)

    if (!isOurs(e)) {
      themeTurn += 1
      standing = ''
      isSceneAsked = false
      note('theme: another plugin set its own')
      await update($, backdrop, () => 'hidden')
    }

    return set
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const asked = e.props.scene.startsWith(SCENE) ? e.props.scene.slice(SCENE.length) : ''
    // Стара назва сцени могла лишитися з попередньої версії.
    const scene = asked === 'signal' ? sceneOf('signal', await read($, spot)) : asked
    const still = STILLS[scene]
    note(`backdrop asked: ${e.surface}, ${e.props.scene}`)

    // Чужу сцену малює той плагін, чия вона.
    if (still === undefined || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    if (!isSceneAsked) {
      isSceneAsked = true
      $.clock.after(30, () => void update($, backdrop, () => ''))
    }
    const { Shader, Svg } = $.ui.resolve(e)
    await read($, minute)
    const { pane, gutter } = await read($, room)
    const place = { pane, gutter }
    const sunny = { ...place, ...lightFor(await read($, daytime), new Date(await $.clock.now())) }
    // Поки відеокарта готує сцену, видно її ж картину, а там, де сцени не рухаються, картина й лишається.
    const calm = <Svg source={sunny.light < 0.5 ? NIGHTS[scene] ?? still : still} alt={(await words($)).scene} />

    switch (scene) {
      case 'waterfall': return <Shader module="./waterfall.ts" values={sunny}>{calm}</Shader>
      case 'castle': return <Shader module="./castle.ts" values={sunny}>{calm}</Shader>
      case 'signal-bridge': return <Shader module="./signal-bridge.ts" values={signalGauges(await knownNow($), await tunedTo($))}>{calm}</Shader>
      case 'signal-post': return <Shader module="./signal-post.ts" values={signalGauges(await knownNow($), await tunedTo($))}>{calm}</Shader>
      case 'signal-room': return <Shader module="./signal-room.ts" values={signalGauges(await knownNow($), await tunedTo($))}>{calm}</Shader>
      case 'noir': return <Shader module="./noir.ts" values={place}>{calm}</Shader>
      case 'eternal': return <Shader module="./eternal.ts" values={place}>{calm}</Shader>
      case 'pixel-night': return <Shader module="./pixel-night.ts" values={place}>{calm}</Shader>
      case 'midnight': return <Shader module="./midnight.ts" values={place}>{calm}</Shader>
      case 'train': return <Shader module="./train.ts" values={place}>{calm}</Shader>
      case 'deep': return <Shader module="./deep.ts" values={place}>{calm}</Shader>
      case 'cruiser': return <Shader module="./cruiser.ts" values={gauges(await knownNow($))}>{calm}</Shader>
      default: return calm
    }
  })

  // Звідси мод дізнається, де в чаті стоять повідомлення. А в темі корабля тут друкується стрічка зі справами й журналом.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const now = { pane: Math.round(e.props.floatColumns * CELL), gutter: Math.round(e.props.maxColumns * CELL + 8) }
    const was = await read($, room)

    if (e.surface === 'desktop' && now.pane > 0 && (was.pane !== now.pane || was.gutter !== now.gutter)) {
      const size = `room: ${e.props.floatColumns} columns, ${e.props.maxColumns} beside, ${e.viewport?.columns ?? '?'} by ${e.viewport?.rows ?? '?'}`
      note(size)
      void $.store.set('background-room', size)
      // Чат поширшав якраз на ширину панелі — отже, її сховали.
      const grown = (now.pane - was.pane) / Math.max(1, was.side)
      $.clock.after(30, () => void update($, room, old => ({ ...now, side: was.pane > 0 && grown > 0.85 && grown < 1.2 ? 0 : old.side })))
    }
    const { isWorking, maxColumns, floatRows } = e.props
    const at = await $.clock.now()

    if ((await read($, work)).isOn !== isWorking) {
      $.clock.after(30, async () => {
        await update($, work, was => (was.isOn === isWorking ? was : { isOn: isWorking, at }))
        syncWriting($)
      })
    }
    const columns = Math.min(BROAD, Math.floor(maxColumns - ASIDE - 1))

    // У «Сигналі» клавіші й ручка намальованого приймача справді натискаються.
    if (e.surface === 'desktop' && maxColumns >= KEYS && (await read($, look)) === 'signal' && (await read($, backdrop)) !== 'hidden') {
      const { language } = await read($, settings)
      const say = WORDS[language]
      const dial = dialOf(await read($, spot))
      const stations = PIECES.map(({ title }, i) => ({
        khz: khzOf(i), label: `${i + 1} ${title[language]}`, off: `${i + 1} ${title[language]} · ${say.keyOff}`, wave: `${say.khz} · ${title[language].split(',')[0]!}`,
      }))
      const isOn = (await read($, sound)) === 'music'
      const { Box, Client } = $.ui.resolve(e)

      return (
        <Box width={0} height={1}>
          <Box position="absolute" left={dial.left} bottom={dial.low} width={dial.columns} height={dial.rows}>
            <Client
              key="dial" module="./dial.tsx" width={dial.columns} height={dial.rows}
              props={{ zones: dial.zones, stations, station: await read($, station), isOn, knob: isOn ? say.knobOff : say.knobOn, silent: say.silent, columns: dial.columns, rows: dial.rows }}
            />
          </Box>
        </Box>
      )
    }

    if (e.surface !== 'desktop' || columns < SLIM || floatRows < 10 || (await read($, look)) !== 'cruiser' || (await read($, backdrop)) === 'hidden') {
      return next(e)
    }
    await read($, minute)
    const say = await words($)
    const { minute: minuteWord, hour, ago, now: justNow } = say.screen
    const sheet = { rows: slipRows(await knownNow($), say), columns, tall: TALL, units: { minute: minuteWord, hour, ago, now: justNow } }
    const { Box, Client } = $.ui.resolve(e)

    // Відлік іде від правого краю поля вводу. Тла немає: папір під літерами намальовано в сцені.
    return (
      <Box width={0} height={1}>
        <Box position="absolute" left={ASIDE} bottom={LIFT} width={columns} height={TALL}>
          <Client key="slip" module="./readout.tsx" props={sheet} width={columns} height={TALL} />
        </Box>
      </Box>
    )
  })

  // Виділений текст можна приколоти на дошку правою кнопкою миші.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const chosen = e.props.selection?.text ?? ''

    if (chosen === '') {
      return next(e)
    }
    const { Button } = $.ui.resolve(e)

    return <Button key="pin-selection" onPress={() => addNote($, chosen)}>{(await words($)).pinSelection}</Button>
  })

  on('ui.message', async ($, e, next) => {
    if (e.element === 'board') {
      await onBoard($, e.data)
    }

    if (e.element === 'dial') {
      await onDial($, e.data)
    }

    return next(e)
  })

  on('ui.close', { id: PANE }, async ($, e, next) => {
    note(`pane closed: ${typeof e.origin === 'string' ? e.origin : JSON.stringify(e.origin)}`)
    await update($, room, old => (old.side === 0 ? old : { ...old, side: 0 }))

    return next(e)
  })

  // Прокрутку мод не перехоплює: з гачком на ui.scroll рушій іноді повертає панель на старе місце.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    // Панель забирає місце праворуч від чату, і сцена має це знати.
    const side = e.surface === 'desktop' && e.props.placement === 'dock' ? Math.round(e.props.bodyColumns * CELL + 24) : 0

    if (Math.abs((await read($, room)).side - side) > 6) {
      $.clock.after(30, () => void update($, room, old => ({ ...old, side })))
    }
    const drop = await read($, dropping)
    const chosenLook = await read($, look)
    const clock = await read($, timer)
    const open = await read($, tab)
    const own = await read($, settings)
    const since = await read($, anchor)
    const now = await $.clock.now()
    const skin = SKINS[chosenLook]
    const { language } = own
    const say = WORDS[language]
    const face: Face = { phase: clock.phase, at: since === 0 ? now : since, endsAt: clock.endsAt, minutes: clock.minutes }
    const isShown = (name: BlockName) => !own.hidden.includes(name)

    // Змінений малюнок застосунок замінює новим, і поки той вантажиться, місця під ним немає: панель коротшає й прокрутка стрибає.
    // Тому місце тримає порожній малюнок такого самого розміру, який ніколи не змінюється, а справжній лежить поверх нього.
    const steady = (source: string, item: RenderElement) => {
      if (e.surface !== 'desktop') {
        return item
      }
      const { Svg } = $.ui.resolve(e)

      return (
        <Box flexDirection="column" position="relative">
          <Svg source={blank(source)} alt=" " />
          <Box position="absolute" left={0} top={0} width="100%" flexDirection="column">{item}</Box>
        </Box>
      )
    }

    // Малюнок там, де їх видно; у терміналі замість нього стоять ті самі слова.
    const image = (source: string, alt: string) => {
      if (e.surface === 'terminal') {
        return <Text>{alt}</Text>
      }
      const { Svg } = $.ui.resolve(e)

      return steady(source, <Svg source={source} alt={alt} />)
    }

    const shown = (shot: Shot, alt: string) => image(drawShot(shot), alt)

    const key = (name: string, label: string, source: string, onPress: () => unknown) => {
      const press = async () => void (await onPress())

      if (e.surface === 'terminal') {
        return <Button key={name} label={label} onPress={press} />
      }
      const { Svg } = $.ui.resolve(e)

      return steady(source, (
        <Button key={name} label={label} plain onPress={press}>
          <Svg source={source} alt={label} />
        </Button>
      ))
    }

    // Ряд, де кожна кнопка займає свою частку ширини.
    const row = (parts: { share: number; item: RenderElement | null }[]) => (
      <Box justifyContent="space-between" alignItems="flex-start">
        {parts.map(({ share, item }) => <Box flexDirection="column" width={`${share}%`}>{item}</Box>)}
      </Box>
    )

    const inRows = (each: number, share: number, items: RenderElement[]) =>
      Array.from({ length: Math.ceil(items.length / each) }, (_, i) =>
        row(Array.from({ length: each }, (_, k) => ({ share, item: items[i * each + k] ?? null }))))

    const block = (name: BlockName, content: RenderElement[]) => (isShown(name) ? <Box flexDirection="column" gap="xs">{content}</Box> : null)

    const fill = async (text: string) => void (await $.prompt.fill({ text, mode: 'insert' }))

    // Видалення завжди перепитує: повернути запис уже не можна.
    const remover = (id: string, remove: () => Promise<void>) =>
      drop === id
        ? row([
          { share: 49, item: key(`keep-${id}`, say.keep, chip(skin, 235, 38, 'check', say.keep, false), () => update($, dropping, () => '')) },
          { share: 49, item: key(`drop-${id}`, say.removeForever, chip(skin, 235, 38, '', say.removeForever, true), remove) },
        ])
        : null

    const sounds = async () => {
      const heard = await read($, sound)
      const place = PLACES[chosenLook][language]

      const isLoud = heard !== 'off'
      const now = await read($, piece)
      const tuned = await read($, station)
      const title = PIECES.find(one => one.name === now)?.title[language]
      const bars = [1, 2, 3, 4, 5].map(level => ({
        share: 6,
        item: key(`volume-${level}`, say.volume(level), volumeBar(skin, level, isLoud && level <= own.volume), () => chooseVolume($, level)),
      }))

      return block('sound', [
        row([
          { share: 39, item: image(chip(skin, 187, 40, 'ear', place, false), say.soundsOf(place)) },
          { share: 9, item: key('sound-off', isLoud ? say.soundOff : say.soundOn, chip(skin, 43, 40, isLoud ? 'loud' : 'mute', '', false), () => chooseSound($, isLoud ? 'off' : 'nature')) },
          ...bars,
          { share: 21, item: key('sound-music', chosenLook === 'signal' ? say.radio : say.music, chip(skin, 101, 40, 'tune', chosenLook === 'signal' ? say.radio : say.music, heard === 'music'), () => chooseSound($, heard === 'music' ? 'nature' : 'music')) },
        ]),
        ...(chosenLook === 'signal' && heard === 'music' ? [row(PIECES.map((one, i) => ({
          share: 16,
          item: key(`station-${i + 1}`, `${i + 1} ${one.title[language]}`, chip(skin, 72, 38, '', String(i + 1), i === tuned), () => pressStation($, i)),
        })))] : []),
        ...(isLoud && title !== undefined ? [<Text dimColor size="caption">{say.playing(title)}</Text>] : []),
        ...(isLoud ? [<Text dimColor size="caption">{say.speaker}</Text>] : []),
      ])
    }

    const alarm = async () => {
      const minutes = await read($, preset)
      const isRunning = clock.phase !== 'idle'
      const says = isRunning ? say.timerLeft(clock.phase === 'focus', clock.left) : say.timerFor(minutes)
      const choices = ([[25, say.minutes(25)], [50, say.minutes(50)], [5, say.pause]] as const).map(([value, label]) => ({
        share: 33,
        item: key(`preset-${value}`, value === 5 ? say.pauseFull : label, chip(skin, 72, 38, '', label, value === minutes), () => update($, preset, () => value)),
      }))

      return block('timer', [
        image(heading(skin, 'timer', say.timer, isRunning ? say.timerState(clock.phase === 'focus') : ''), say.timer),
        <Box justifyContent="space-between" alignItems="center">
          <Box flexDirection="column" width="52%">{shown({ kind: 'time', look: chosenLook, face, preset: minutes }, says)}</Box>
          <Box flexDirection="column" gap="xs" width="46%">
            {row(choices)}
            {isRunning
              ? key('stop', say.stop, bigButton(skin, 222, 'stop', say.stop), () => stopTimer($))
              : key('start', say.start, bigButton(skin, 222, 'play', say.start), () => startTimer($, minutes === 5 ? 'break' : 'focus', minutes))}
          </Box>
        </Box>,
      ])
    }

    const chores = async () => {
      const today = dayKey(now)
      const mine = (await read($, tasks)).filter(one => one.doneDay === '' || one.doneDay === today)
      const done = mine.filter(one => one.doneDay !== '')
      const sorted = [...mine.filter(one => one.doneDay === ''), ...done]

      return block('goal', [
        image(heading(skin, 'list', say.tasks, mine.length > 0 ? say.tasksDone(done.length, mine.length) : ''), say.tasksFull(done.length, mine.length)),
        ...sorted.map(one => {
          const isDone = one.doneDay !== ''

          return (
            <Box flexDirection="column" gap="xs">
              {row([
                { share: 76, item: key(`task-${one.id}`, isDone ? say.taskDone(one.text) : one.text, taskRow(skin, 365, one.text, isDone), () => toggleTask($, one.id)) },
                { share: 11, item: key(`task-ask-${one.id}`, say.insert, chip(skin, 53, 42, 'chat', '', false), () => fill(one.text)) },
                { share: 11, item: key(`ask-drop-${one.id}`, say.remove, chip(skin, 53, 42, 'cut', '', drop === one.id), () => update($, dropping, () => (drop === one.id ? '' : one.id))) },
              ])}
              {remover(one.id, () => changeTasks($, all => all.filter(other => other.id !== one.id)))}
            </Box>
          )
        }),
        <Input key="new-task" placeholder={say.newTask} submitLabel={say.add} value="" onSubmit={value => addTask($, value)} />,
      ])
    }

    const styles = async () => {
      const active = await read($, modes)
      const lit = MODES.filter(one => active.includes(one.name))

      return block('modes', [
        image(heading(skin, 'chat', say.style, lit.length > 0 ? say.styleOn(lit.length) : ''), say.style),
        ...inRows(3, 33, MODES.map(one => {
          const isOn = active.includes(one.name)

          return key(`mode-${one.name}`, isOn ? `${one.label[language]}, ${say.isOn}` : one.label[language], chip(skin, 156, 40, one.icon, one.label[language], isOn), () => toggleMode($, one.name))
        })),
        <Text size="caption" color={skin.dim}>{lit.length > 0 ? lit.map(one => one.text[language]).join(' ') : say.styleHint}</Text>,
      ])
    }

    const quick = () => block('actions', [
      image(heading(skin, 'bolt', say.actions), say.actions),
      ...inRows(3, 33, PROMPTS.map(one => key(`prompt-${one.icon}`, one.label[language], tile(skin, one.icon, one.label[language]), async () => {
        await fill(one.text[language])
        await remember($, one.icon, one.label[language])
      }))),
      <Text size="caption" color={skin.dim}>{say.actionsHint}</Text>,
    ])

    const saved = async () => {
      const mine = await read($, prompts)

      return block('mine', [
        image(heading(skin, 'star', say.mine, mine.length > 0 ? String(mine.length) : ''), say.mine),
        ...mine.map(one => (
          <Box flexDirection="column" gap="xs">
            {row([
              { share: 88, item: key(`mine-${one.id}`, shorten(one.text, 60), chip(skin, 422, 40, 'star', one.text, false), () => fill(one.text)) },
              { share: 11, item: key(`ask-drop-${one.id}`, say.remove, chip(skin, 53, 40, 'cut', '', drop === one.id), () => update($, dropping, () => (drop === one.id ? '' : one.id))) },
            ])}
            {remover(one.id, () => changePrompts($, all => all.filter(other => other.id !== one.id)))}
          </Box>
        )),
        <Input key="new-prompt" placeholder={say.minePlaceholder} submitLabel={say.save} value="" onSubmit={value => addPrompt($, value)} />,
      ])
    }

    const work = async () => {
      // Журнал міняється з кожним повідомленням, тож слухає його лише ця вкладка.
      const kept = await read($, journal)
      const used = await read($, usage)
      const today = kept.days[dayKey(now)] ?? NO_DAY
      const path = { day: today, chat: kept.chat, streak: streakOf(kept.days, dayKey(now)), all: totalDays(kept.days), heat: heatOf(kept.days, dayKey(now)) }
      const latest = kept.events.slice(0, 4).map(one => translated(one, language))
      const limitWords = used.limits.map(one => `${say.limitFull[one.kind] ?? one.kind}: ${one.percent}%${one.resets === '' ? '' : `, ${say.resets(one.resets)}`}.`)

      return (
        <Box flexDirection="column" gap="md">
          {await sounds()}
          {await alarm()}
          {block('today', [shown({ kind: 'today', look: chosenLook, language, day: today, goal: own.hours }, say.todayFull(say.span(today.focus), today.prompts, say.count(today.tokens)))])}
          {await chores()}
          {await styles()}
          {quick()}
          {await saved()}
          {block('events', [shown({ kind: 'events', look: chosenLook, language, events: latest, today: dayKey(now) }, `${say.recent}: ${latest.map(one => `${clockText(one.at)} ${one.text}`).join('; ')}`)])}
          {block('limits', [
            shown({ kind: 'limits', look: chosenLook, language, usage: used }, [...limitWords, say.talkFull(used.context)].join(' ')),
            ...(used.context >= 70 ? [key('compact', say.compact, longButton(skin, 'layers', say.compactLong), () => fill('/compact'))] : []),
          ])}
          {block('path', [shown({ kind: 'path', look: chosenLook, language, path }, (
            `${say.pathFull(path.streak, path.all, say.span(today.active))} ${say.chatFull(say.span(kept.chat.active), kept.chat.prompts, say.count(kept.chat.tokens))}`
          ))])}
        </Box>
      )
    }

    const notebook = async () => {
      const list = await read($, notes)
      const strings = await read($, links)
      const pickedId = await read($, picked)
      const last = await read($, answer)
      const current = list.find(one => one.id === pickedId)
      const group = current ? groupOf(list, strings, current.id) : []

      const cork = () => {
        if (e.surface !== 'desktop' && e.surface !== 'terminal') {
          return (
            <Box flexDirection="column" gap="xs">
              {list.map(one => key(`pick-${one.id}`, shorten(one.text, 40), longButton(skin, 'notes', one.text), () => pickNote($, one.id)))}
            </Box>
          )
        }
        const { Client } = $.ui.resolve(e)
        const cards = list.map(one => ({ ...one, text: shorten(one.text, 60) }))

        return <Client key="board" module="./board.tsx" props={{ cards, links: strings, picked: current?.id ?? '', look: skin.board, hot: skin.hot }} width="100%" height={24} />
      }

      return (
        <Box flexDirection="column" gap="md">
          <Box flexDirection="column" gap="xs">
            {image(heading(skin, 'pin', say.board, list.length > 0 ? say.cards(list.length) : ''), say.board)}
            {cork()}
            <Text size="caption" color={skin.dim}>
              {list.length === 0 ? say.boardEmpty : say.boardHint}
            </Text>
          </Box>
          {current && (
            <Box flexDirection="column" gap="xs">
              {image(heading(skin, 'notes', say.chosen, group.length > 1 ? say.strings(group.length - 1) : ''), say.chosen)}
              <Box padding="sm" backgroundColor={skin.card}><Text color={skin.text}>{shorten(current.text, 280)}</Text></Box>
              {row([
                { share: 33, item: key('send-note', say.toClaude, chip(skin, 156, 40, 'chat', say.toClaude, true), () => fill(current.text)) },
                { share: 33, item: group.length > 1 ? key('send-group', say.withLinked(group.length), chip(skin, 156, 40, 'layers', say.allTogether(group.length), false), () => fill(gather(group, strings, say))) : null },
                { share: 33, item: key(`ask-drop-${current.id}`, say.remove, chip(skin, 156, 40, 'cut', say.remove, false), () => update($, dropping, () => current.id)) },
              ])}
              {remover(current.id, () => dropNote($, current.id))}
            </Box>
          )}
          <Box flexDirection="column" gap="xs">
            {image(heading(skin, 'pencil', say.newNote), say.newNote)}
            <Input key="new-note" placeholder={say.notePlaceholder} submitLabel={say.pin} rows={3} value="" onSubmit={value => addNote($, value)} />
            {last !== '' && key('save-answer', say.pinAnswer, longButton(skin, 'pin', say.pinAnswer), () => addNote($, last))}
          </Box>
        </Box>
      )
    }

    const looks = async () => {
      const problem = await read($, backdrop)
      const time = await read($, daytime)
      const chosenPlace = await read($, spot)

      return (
        <Box flexDirection="column" gap="md">
          {problem !== '' && <Text color="warning">{say.noScene}</Text>}
          {SUNLIT.includes(chosenLook) && (
            <Box flexDirection="column" gap="xs">
              {image(heading(skin, 'clock', say.daytime), say.daytime)}
              {inRows(3, 33, DAYTIMES.map(one => key(`time-${one.name}`, one.label[language], chip(skin, 156, 38, '', one.label[language], one.name === time), () => chooseDaytime($, one.name))))}
              <Text size="caption" color={skin.dim}>{time === 'auto' ? say.byClock : say.fixedTime}</Text>
            </Box>
          )}
          <Box flexDirection="column" gap="xs">
            {image(heading(skin, 'look', say.themes), say.themes)}
            {LOOKS.flatMap(({ name, label }) => [
              key(`look-${name}`, name === chosenLook ? `${label[language]}, ${say.isOn}` : label[language], (
                themeCard(name, label[language], name === chosenLook, say.isOn, sceneOf(name, chosenPlace))
              ), () => chooseLook($, name)),
              ...(name === 'signal' && chosenLook === 'signal' ? [row(VIEWS.map((one, at) => ({
                share: 33,
                item: key(`place-${one.name}`, one.name === chosenPlace ? `${at + 1} ${one.label[language]}, ${say.isOn}` : `${at + 1} ${one.label[language]}`, (
                  placeCard(skin, sceneOf('signal', one.name), at + 1, one.label[language], one.name === chosenPlace)
                ), () => choosePlace($, one.name)),
              })))] : []),
            ])}
          </Box>
        </Box>
      )
    }

    const tuning = () => (
      <Box flexDirection="column" gap="md">
        <Box flexDirection="column" gap="xs">
          {image(heading(skin, 'chat', 'Мова · Language'), 'Мова · Language')}
          {row(LANGUAGES.map(one => ({
            share: 49,
            item: key(`language-${one.name}`, one.name === language ? `${one.label}, ${say.isOn}` : one.label, chip(skin, 235, 40, '', one.label, one.name === language), () => chooseLanguage($, one.name)),
          })))}
        </Box>
        <Box flexDirection="column" gap="xs">
          {image(heading(skin, 'list', say.show), say.show)}
          {inRows(2, 49, BLOCKS.map(one => {
            const isOn = isShown(one.name)

            return key(`block-${one.name}`, `${one.label[language]}, ${isOn ? say.shown : say.hidden}`, tabButton(skin, 236, isOn ? 'check' : 'mute', one.label[language], isOn), () => (
              changeSettings($, was => ({ ...was, hidden: isOn ? [...was.hidden, one.name] : was.hidden.filter(other => other !== one.name) }))
            ))
          }))}
        </Box>
        <Box flexDirection="column" gap="xs">
          {image(heading(skin, 'target', say.focusGoal), say.focusGoal)}
          {row([1, 2, 3, 4].map(hours => ({
            share: 24,
            item: key(`hours-${hours}`, say.hours(hours), chip(skin, 117, 40, '', say.hours(hours), own.hours === hours), () => changeSettings($, was => ({ ...was, hours }))),
          })))}
        </Box>
        <Box flexDirection="column" gap="xs">
          {image(heading(skin, 'cup', say.rest), say.rest)}
          {key('rest', own.isRestTold ? say.restOn : say.restOff, tabButton(skin, 480, own.isRestTold ? 'check' : 'mute', own.isRestTold ? say.restSays : say.restSilent, own.isRestTold), () => (
            changeSettings($, was => ({ ...was, isRestTold: !was.isRestTold }))
          ))}
        </Box>
      </Box>
    )

    const tabs = TABS.map(one => ({
      share: one.share,
      item: key(`tab-${one.name}`, say.tabs[one.name], tabButton(skin, Math.round(one.share * 4.8), one.icon, one.name === 'settings' ? '' : say.tabs[one.name], one.name === open), () => openTab($, one.name)),
    }))
    const head = shown({ kind: 'head', look: chosenLook, face }, TITLE)
    const body = open === 'work' ? await work() : open === 'notes' ? await notebook() : open === 'look' ? await looks() : tuning()
    const width = e.props.bodyColumns > 72 ? 72 : '100%'

    return <Box flexDirection="column" gap="sm" width={width}>{head}{row(tabs)}{body}</Box>
  })
}
