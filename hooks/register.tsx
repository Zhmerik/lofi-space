import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement } from 'claude-code'

import type { BlockName, Chat, Day, Daytime, FocusTimer, Happening, Journal, Link, LookName, ModeName, Note, Phase, Prompt, Choices, SoundName, Tab, Task, Usage } from '../types'
import { themeCard } from './card'
import type { Face } from './clock'
import { BLOCKS, MODES, PLACES, PROMPTS } from './content'
import { bigButton, chip, heading, longButton, tab as tabButton, taskRow, tile, volumeBar } from './draw'
import type { IconName } from './icons'
import { added, clockText, countText, dayKey, heatOf, NO_DAY, PAUSE, plural, spanText, streakOf, totalDays, workedSince } from './journal'
import { LOOKS } from './looks'
import { gather, groupOf, isLink, placed, toggled } from './notes'
import { drawShot } from './shots'
import type { Shot } from './shots'
import { SKINS } from './skins'
import { soundOf, SOUNDS } from './sounds'
import { STILLS } from './stills'
import { DAYTIMES, lightFor } from './sun'

// Ці сцени міняються за годинником; в інших завжди ніч.
const SUNLIT: LookName[] = ['waterfall', 'castle']

const PANE = 'lofi-space'
const TITLE = 'Lofi Space'
const MINUTE = 60_000
const MOST_TASKS = 20
const IDLE: FocusTimer = { phase: 'idle', endsAt: 0, minutes: 0, left: 0 }

const TABS: { name: Tab; label: string; icon: IconName; share: number }[] = [
  { name: 'work', label: 'Робота', icon: 'code', share: 28 },
  { name: 'notes', label: 'Нотатки', icon: 'notes', share: 30 },
  { name: 'look', label: 'Вигляд', icon: 'look', share: 28 },
  { name: 'settings', label: 'Налаштування', icon: 'gear', share: 13 },
]

const NO_CHAT: Chat = { at: 0, active: 0, prompts: 0, tokens: 0 }
const PLAIN: Choices = { hidden: [], hours: 2, isRestTold: true, volume: 3 }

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
const usage = atom({ plugin: 'lofi-space', key: 'usage' } as const, { context: 0, limits: [] }, { shape: 'usage-2' })
const backdrop = atom({ plugin: 'lofi-space', key: 'backdrop' } as const, '', { shape: 'backdrop-1' })

const daytime = atom({ plugin: 'lofi-space', key: 'daytime' } as const, 'auto', { shape: 'daytime-1' })
const minute = atom({ plugin: 'lofi-space', key: 'minute' } as const, 720, { shape: 'minute-1' })
const sound = atom({ plugin: 'lofi-space', key: 'sound' } as const, 'music', { shape: 'sound-1' })
const preset = atom({ plugin: 'lofi-space', key: 'preset' } as const, 25, { shape: 'preset-1' })
const anchor = atom({ plugin: 'lofi-space', key: 'anchor' } as const, 0, { shape: 'anchor-1' })
const journal = atom({ plugin: 'lofi-space', key: 'journal' } as const, { days: {}, chat: NO_CHAT, events: [] }, { shape: 'journal-1' })
const tasks = atom({ plugin: 'lofi-space', key: 'tasks' } as const, [], { shape: 'tasks-1' })
const settings = atom({ plugin: 'lofi-space', key: 'tuning' } as const, PLAIN, { shape: 'tuning-1' })
const room = atom({ plugin: 'lofi-space', key: 'room' } as const, { pane: 0, gutter: 0 }, { shape: 'room-1' })

// Ширина однієї клітинки біля поля вводу, у точках екрана.
const CELL = 6.6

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
    await remember($, 'pin', 'Нова нотатка')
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
  const all = await heldEvents($)
  const at = await $.clock.now()
  const again = all[0]?.text === text && tag === '' ? all[0] : undefined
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
    $.ui.toast(`Ви працюєте вже ${spanText(now - since)}. Може, перепочинете?`)
  }
}

const changeSettings = async ($: EngineInterface, edit: (was: Choices) => Choices) => {
  const next = edit(await read($, settings))
  await $.store.set('settings', next)
  await update($, settings, () => next)
}

const heldSettings = async ($: EngineInterface): Promise<Choices> => {
  const held = await $.store.get('settings')

  if (!isBag(held)) {
    return PLAIN
  }
  const hidden = held['hidden']
  const inside = (value: unknown, most: number, plain: number) => (typeof value === 'number' && value >= 1 && value <= most ? Math.round(value) : plain)

  return {
    hidden: BLOCKS.map(one => one.name).filter(one => Array.isArray(hidden) && hidden.includes(one)),
    hours: inside(held['hours'], 4, PLAIN.hours),
    isRestTold: held['isRestTold'] !== false,
    volume: inside(held['volume'], 5, PLAIN.volume),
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
    $.ui.toast(`У списку вже ${MOST_TASKS} справ. Спершу закрийте якусь із них.`)

    return
  }
  await changeTasks($, all => [...all, { id: `task-${now}-${all.length}`, text, doneDay: '' }])
}

const toggleTask = async ($: EngineInterface, id: string) => {
  const was = (await heldTasks($)).find(one => one.id === id)
  await changeTasks($, (all, today) => all.map(one => (one.id === id ? { ...one, doneDay: one.doneDay === '' ? today : '' } : one)))

  if (was?.doneDay === '') {
    await remember($, 'check', 'Справу зроблено')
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

// Прокрутку мод не перехоплює: з гачком на ui.scroll рушій іноді повертає панель на старе місце.
// Він лише бачить рядок, з якого панель малюється, і рахує ривки: вниз, угору й знову вниз за пів секунди.
let trail: { at: number; offset: number }[] = []
let scrolls = { moves: 0, jerks: 0, isSaving: false }

const watchScroll = ($: EngineInterface, at: number, offset: number) => {
  const last = trail.at(-1)

  if (last?.offset === offset) {
    return
  }
  trail = [...trail.filter(one => at - one.at < 500), { at, offset }].slice(-4)

  if (last === undefined) {
    return
  }
  const [a, b, c, d] = trail.map(one => one.offset)
  const isJerk = a !== undefined && b !== undefined && c !== undefined && d !== undefined && (b - a) * (c - b) < 0 && (c - b) * (d - c) < 0
  scrolls = { ...scrolls, moves: scrolls.moves + 1, jerks: scrolls.jerks + (isJerk ? 1 : 0) }

  if (!scrolls.isSaving) {
    scrolls = { ...scrolls, isSaving: true }
    $.clock.after(5000, () => {
      note(`scroll: ${scrolls.moves} moves, ${scrolls.jerks} jerks`)
      scrolls = { moves: 0, jerks: 0, isSaving: false }
      void $.store.set('background-log', log)
    })
  }
}

const note = (line: string) => {
  log = [...log, line].slice(-40)
}

const openPane = async ($: EngineInterface) => {
  await settle($)
  await syncJournal($)
  const opened = await $.ui.open({ id: PANE, title: TITLE })
  note(`pane: ${opened.isPlaced ? 'placed' : opened.reason}`)

  if (!opened.isPlaced) {
    $.ui.toast('Для панелі замало місця. Розширте вікно й спробуйте ще раз.')
  }

  return opened.isPlaced
}

const setTheme = async ($: EngineInterface, name: LookName) => {
  const base = (LOOKS.find(one => one.name === name) ?? LOOKS[0]!).theme
  isSceneAsked = false
  await update($, backdrop, () => '')

  const audible = soundOf(name, await read($, sound), (await read($, settings)).volume)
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
  $.clock.after(3000, () => {
    if (!isSceneAsked) {
      note(`theme ${name}: scene not asked`)
      void update($, backdrop, () => 'Застосунок не показує фон за чатом, тож сцена рухається лише вгорі панелі.')
    }
    void $.store.set('background-log', log)
  })
}

const chooseLook = async ($: EngineInterface, name: LookName) => {
  await $.store.set('look', name)
  await update($, look, () => name)
  await setTheme($, name)
  await remember($, 'look', `Тема «${LOOKS.find(one => one.name === name)?.label ?? name}»`)
}

const chooseSound = async ($: EngineInterface, name: SoundName) => {
  await $.store.set('sound', name)
  await update($, sound, () => name)
  await setTheme($, await read($, look))
}

const chooseVolume = async ($: EngineInterface, volume: number) => {
  await changeSettings($, was => ({ ...was, volume }))
  await chooseSound($, (await read($, sound)) === 'off' ? 'nature' : await read($, sound))
}

const chooseDaytime = async ($: EngineInterface, name: Daytime | 'auto') => {
  await $.store.set('daytime', name)
  await update($, daytime, () => name)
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
    await credit($, { focus: spent })
    await remember($, 'target', 'Фокус зупинено', `${Math.floor(spent / MINUTE)} хв`)
  }
}

const syncMinute = async ($: EngineInterface) => {
  const date = new Date(await $.clock.now())
  const now = date.getHours() * 60 + date.getMinutes()

  if ((await read($, minute)) !== now) {
    await update($, minute, () => now)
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
    await update($, timer, () => IDLE)

    if (now.phase === 'focus') {
      await credit($, { focus: now.minutes * MINUTE })
      await remember($, 'target', 'Фокус завершено', `${now.minutes} хв`)
    } else {
      await remember($, 'cup', 'Перерву завершено', `${now.minutes} хв`)
    }
    const text = now.phase === 'focus' ? `${now.minutes} хв роботи позаду. Час перепочити.` : 'Перерва скінчилася. Повертаємося?'
    $.ui.toast(text)
    await $.ui.notify(text, { title: TITLE, key: 'timer' })
  } else if (left !== now.left) {
    await update($, timer, one => ({ ...one, left }))
  }
}

const untilText = (ms: number) => {
  const minutes = Math.max(0, Math.round(ms / MINUTE))
  const hours = Math.floor(minutes / 60)

  if (hours >= 24) {
    return `${Math.floor(hours / 24)} дн ${hours % 24} год`
  }

  return hours > 0 ? `${hours} год ${minutes % 60} хв` : `${minutes} хв`
}

const LIMIT_LABELS: Record<string, string> = { five_hour: 'Ліміт на 5 годин', seven_day: 'Ліміт на тиждень' }

const refreshUsage = async ($: EngineInterface) => {
  const { context, rateLimits } = await $.session.usage()
  const now = await $.clock.now()
  const next: Usage = {
    context: Math.round(context.percent ?? 0),
    limits: rateLimits.filter(one => one.kind in LIMIT_LABELS).map(one => ({
      kind: one.kind,
      percent: Math.round(one.percentUsed),
      resets: one.resetsAt === undefined ? '' : untilText(Date.parse(one.resetsAt) - now),
    })),
  }
  await update($, usage, () => next)
}

// ---------- малюнки ----------

const shorten = (text: string, most: number) => (text.length > most ? `${text.slice(0, most).trimEnd()}…` : text)

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'lofi', description: 'Відкрити панель «Lofi Space»' })
    const heldNotes = (await heldList($, 'notes')).map(placed)
    await update($, notes, () => heldNotes)
    const strings = await heldLinks($)
    await update($, links, () => strings)
    const heldPrompts = await heldList($, 'prompts')
    await update($, prompts, () => heldPrompts)
    const heldModes = await $.store.get('modes')
    const known = MODES.map(one => one.name).filter(one => Array.isArray(heldModes) && heldModes.includes(one))
    await update($, modes, () => known)

    const heldTime = await $.store.get('daytime')
    await update($, daytime, () => DAYTIMES.find(one => one.name === heldTime)?.name ?? 'auto')
    const mySettings = await heldSettings($)
    await update($, settings, () => mySettings)
    const myTasks = await heldTasks($)
    await update($, tasks, () => myTasks)
    await settle($)
    await syncMinute($)
    const heldSound = await $.store.get('sound')
    await update($, sound, () => SOUNDS.find(one => one === heldSound) ?? 'music')
    // Один раз: тема без фону змінюється на живу, далі вибір лише за людиною.
    const heldLook = await $.store.get('look')
    const mine = LOOKS.find(one => one.name === heldLook) ?? LOOKS[0]!
    await update($, look, () => mine.name)
    await setTheme($, mine.name)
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

    return { text: isPlaced ? 'Панель «Lofi Space» відкрито.' : 'Для панелі замало місця. Розширте вікно й спробуйте ще раз.' }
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
    const lines = MODES.filter(one => active.includes(one.name)).map(one => `- ${one.text}`)
    const mine = `Режими відповіді, які людина ввімкнула у своїй панелі «${TITLE}»:\n${lines.join('\n')}`

    return next({ ...e, context: [...(e.context ?? []), mine] })
  })

  on('turn.complete', async ($, e, next) => {
    const tokens = e.usage ? e.usage.input_tokens + e.usage.output_tokens + e.usage.cache_creation_input_tokens : 0

    if (e.agentId !== undefined) {
      if (tokens > 0) {
        await credit($, { tokens })
      }
    } else {
      await onActivity($, { tokens }, true)
      await remember($, 'chat', e.isAborted ? 'Відповідь зупинено' : 'Claude відповів')

      if (e.answer !== '') {
        await update($, answer, () => e.answer.slice(0, 20_000))
      }
      await refreshUsage($)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const { scene } = e.props
    const still = STILLS[scene]
    isSceneAsked = true
    note(`backdrop asked: ${e.surface}, ${scene}`)

    if (still === undefined || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)
    await read($, minute)
    const place = await read($, room)
    const sunny = { ...place, ...lightFor(await read($, daytime), new Date(await $.clock.now())) }
    // Поки відеокарта готує сцену, видно лише м'які барви цієї ж сцени.
    const calm = <Svg source={still} alt="Фон теми" />

    switch (scene) {
      case 'waterfall': return <Shader module="./waterfall.ts" values={sunny}>{calm}</Shader>
      case 'castle': return <Shader module="./castle.ts" values={sunny}>{calm}</Shader>
      case 'signal': return <Shader module="./signal.ts" values={place}>{calm}</Shader>
      case 'noir': return <Shader module="./noir.ts" values={place}>{calm}</Shader>
      case 'eternal': return <Shader module="./eternal.ts" values={place}>{calm}</Shader>
      case 'pixel-night': return <Shader module="./pixel-night.ts" values={place}>{calm}</Shader>
      case 'midnight': return <Shader module="./midnight.ts" values={place}>{calm}</Shader>
      default: return calm
    }
  })

  // Звідси мод дізнається, де в чаті стоять повідомлення. Сам він тут нічого не малює.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const now = { pane: Math.round(e.props.floatColumns * CELL), gutter: Math.round(e.props.maxColumns * CELL + 8) }
    const was = await read($, room)

    if (e.surface === 'desktop' && now.pane > 0 && (was.pane !== now.pane || was.gutter !== now.gutter)) {
      note(`room: ${e.props.floatColumns} columns, ${e.props.maxColumns} beside, ${e.props.floatRows} rows`)
      $.clock.after(30, () => void update($, room, () => now))
    }

    return next(e)
  })

  // Виділений текст можна приколоти на дошку правою кнопкою миші.
  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    const chosen = e.props.selection?.text ?? ''

    if (chosen === '') {
      return next(e)
    }
    const { Button } = $.ui.resolve(e)

    return <Button key="pin-selection" onPress={() => addNote($, chosen)}>Приколоти на дошку</Button>
  })

  on('ui.message', async ($, e, next) => {
    if (e.element === 'board') {
      await onBoard($, e.data)
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const drop = await read($, dropping)
    const chosenLook = await read($, look)
    const clock = await read($, timer)
    const open = await read($, tab)
    const own = await read($, settings)
    const kept = await read($, journal)
    const since = await read($, anchor)
    const now = await $.clock.now()
    watchScroll($, now, e.props.scroll.offset)
    const skin = SKINS[chosenLook]
    const face: Face = { phase: clock.phase, at: since === 0 ? now : since, endsAt: clock.endsAt, minutes: clock.minutes }
    const isShown = (name: BlockName) => !own.hidden.includes(name)

    // Малюнок там, де їх видно; у терміналі замість нього стоять ті самі слова.
    const image = (source: string, alt: string) => {
      if (e.surface === 'terminal') {
        return <Text>{alt}</Text>
      }
      const { Svg } = $.ui.resolve(e)

      return <Svg source={source} alt={alt} />
    }

    const shown = (shot: Shot, alt: string) => image(drawShot(shot), alt)

    const key = (name: string, label: string, source: string, onPress: () => unknown) => {
      const press = async () => void (await onPress())

      if (e.surface === 'terminal') {
        return <Button key={name} label={label} onPress={press} />
      }
      const { Svg } = $.ui.resolve(e)

      return (
        <Button key={name} label={label} plain onPress={press}>
          <Svg source={source} alt={label} />
        </Button>
      )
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
          { share: 49, item: key(`keep-${id}`, 'Залишити', chip(skin, 235, 38, 'check', 'Залишити', false), () => update($, dropping, () => '')) },
          { share: 49, item: key(`drop-${id}`, 'Видалити назавжди', chip(skin, 235, 38, '', 'Видалити назавжди', true), remove) },
        ])
        : null

    const sounds = async () => {
      const heard = await read($, sound)
      const place = PLACES[chosenLook]

      const isLoud = heard !== 'off'
      const bars = [1, 2, 3, 4, 5].map(level => ({
        share: 6,
        item: key(`volume-${level}`, `Гучність ${level} з 5`, volumeBar(skin, level, isLoud && level <= own.volume), () => chooseVolume($, level)),
      }))

      return block('sound', [
        row([
          { share: 39, item: image(chip(skin, 187, 40, 'ear', place, false), `Звуки теми: ${place}`) },
          { share: 9, item: key('sound-off', isLoud ? 'Вимкнути звук' : 'Увімкнути звук', chip(skin, 43, 40, isLoud ? 'loud' : 'mute', '', false), () => chooseSound($, isLoud ? 'off' : 'nature')) },
          ...bars,
          { share: 21, item: key('sound-music', 'Музика', chip(skin, 101, 40, 'tune', 'Музика', heard === 'music'), () => chooseSound($, heard === 'music' ? 'nature' : 'music')) },
        ]),
        ...(isLoud ? [<Text dimColor size="caption">Щоб чути, увімкніть динамік у верхньому рядку цього чату.</Text>] : []),
      ])
    }

    const alarm = async () => {
      const minutes = await read($, preset)
      const isRunning = clock.phase !== 'idle'
      const says = isRunning ? `${clock.phase === 'focus' ? 'Фокус' : 'Перерва'}: лишилося ${clock.left} хв` : `Таймер на ${minutes} хв`
      const choices = ([[25, '25 хв'], [50, '50 хв'], [5, 'Пауза']] as const).map(([value, label]) => ({
        share: 33,
        item: key(`preset-${value}`, value === 5 ? 'Перерва 5 хв' : label, chip(skin, 72, 38, '', label, value === minutes), () => update($, preset, () => value)),
      }))

      return block('timer', [
        image(heading(skin, 'timer', 'Таймер фокусу', isRunning ? (clock.phase === 'focus' ? 'триває' : 'перерва') : ''), 'Таймер фокусу'),
        <Box justifyContent="space-between" alignItems="center">
          <Box flexDirection="column" width="52%">{shown({ kind: 'time', look: chosenLook, face, preset: minutes }, says)}</Box>
          <Box flexDirection="column" gap="xs" width="46%">
            {row(choices)}
            {isRunning
              ? key('stop', 'Зупинити', bigButton(skin, 222, 'stop', 'Зупинити'), () => stopTimer($))
              : key('start', 'Почати', bigButton(skin, 222, 'play', 'Почати'), () => startTimer($, minutes === 5 ? 'break' : 'focus', minutes))}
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
        image(heading(skin, 'list', 'Список справ', mine.length > 0 ? `${done.length} з ${mine.length}` : ''), `Список справ: зроблено ${done.length} з ${mine.length}`),
        ...sorted.map(one => {
          const isDone = one.doneDay !== ''

          return (
            <Box flexDirection="column" gap="xs">
              {row([
                { share: 76, item: key(`task-${one.id}`, isDone ? `Зроблено: ${one.text}` : one.text, taskRow(skin, 365, one.text, isDone), () => toggleTask($, one.id)) },
                { share: 11, item: key(`task-ask-${one.id}`, 'Вставити в повідомлення', chip(skin, 53, 42, 'chat', '', false), () => fill(one.text)) },
                { share: 11, item: key(`ask-drop-${one.id}`, 'Видалити', chip(skin, 53, 42, 'cut', '', drop === one.id), () => update($, dropping, () => (drop === one.id ? '' : one.id))) },
              ])}
              {remover(one.id, () => changeTasks($, all => all.filter(other => other.id !== one.id)))}
            </Box>
          )
        }),
        <Input key="new-task" placeholder="Нова справа" submitLabel="додати" value="" onSubmit={value => addTask($, value)} />,
      ])
    }

    const styles = async () => {
      const active = await read($, modes)
      const lit = MODES.filter(one => active.includes(one.name))

      return block('modes', [
        image(heading(skin, 'chat', 'Стиль відповіді', lit.length > 0 ? `увімкнено ${lit.length}` : ''), 'Стиль відповіді'),
        ...inRows(3, 33, MODES.map(one => {
          const isOn = active.includes(one.name)

          return key(`mode-${one.name}`, isOn ? `${one.label}, увімкнено` : one.label, chip(skin, 156, 40, one.icon, one.label, isOn), () => toggleMode($, one.name))
        })),
        <Text size="caption" color={skin.dim}>{lit.length > 0 ? lit.map(one => one.text).join(' ') : 'Натисніть, і Claude так відповідатиме на кожне повідомлення.'}</Text>,
      ])
    }

    const quick = () => block('actions', [
      image(heading(skin, 'bolt', 'Швидкі дії'), 'Швидкі дії'),
      ...PROMPTS.flatMap(({ items }) => inRows(3, 33, items.map(one => key(`prompt-${one.label}`, one.label, tile(skin, one.icon, one.label), async () => {
        await fill(one.text)
        await remember($, one.icon, one.label)
      })))),
      <Text size="caption" color={skin.dim}>Початок запиту з’явиться в полі вводу. Допишіть своє й надішліть.</Text>,
    ])

    const saved = async () => {
      const mine = await read($, prompts)

      return block('mine', [
        image(heading(skin, 'star', 'Мої запити', mine.length > 0 ? String(mine.length) : ''), 'Мої запити'),
        ...mine.map(one => (
          <Box flexDirection="column" gap="xs">
            {row([
              { share: 88, item: key(`mine-${one.id}`, shorten(one.text, 60), chip(skin, 422, 40, 'star', one.text, false), () => fill(one.text)) },
              { share: 11, item: key(`ask-drop-${one.id}`, 'Видалити', chip(skin, 53, 40, 'cut', '', drop === one.id), () => update($, dropping, () => (drop === one.id ? '' : one.id))) },
            ])}
            {remover(one.id, () => changePrompts($, all => all.filter(other => other.id !== one.id)))}
          </Box>
        )),
        <Input key="new-prompt" placeholder="Запит, який часто пишете" submitLabel="зберегти" value="" onSubmit={value => addPrompt($, value)} />,
      ])
    }

    const work = async () => {
      const used = await read($, usage)
      const today = kept.days[dayKey(now)] ?? NO_DAY
      const path = { day: today, chat: kept.chat, streak: streakOf(kept.days, dayKey(now)), all: totalDays(kept.days), heat: heatOf(kept.days, dayKey(now)) }
      const limitWords = used.limits.map(one => `${LIMIT_LABELS[one.kind] ?? one.kind}: ${one.percent}%${one.resets === '' ? '' : `, оновиться через ${one.resets}`}.`)

      return (
        <Box flexDirection="column" gap="md">
          {await sounds()}
          {await alarm()}
          {block('today', [shown({ kind: 'today', look: chosenLook, day: today, goal: own.hours }, `Сьогодні: фокус ${spanText(today.focus)}, запитів ${today.prompts}, токенів ${countText(today.tokens)}.`)])}
          {await chores()}
          {await styles()}
          {quick()}
          {await saved()}
          {block('events', [shown({ kind: 'events', look: chosenLook, events: kept.events.slice(0, 4), today: dayKey(now) }, `Останні події: ${kept.events.slice(0, 4).map(one => `${clockText(one.at)} ${one.text}`).join('; ')}`)])}
          {block('limits', [
            shown({ kind: 'limits', look: chosenLook, usage: used }, [...limitWords, `Розмова заповнена на ${used.context}%.`].join(' ')),
            ...(used.context >= 70 ? [key('compact', 'Стиснути розмову', longButton(skin, 'layers', 'Стиснути розмову: вставити /compact'), () => fill('/compact'))] : []),
          ])}
          {block('path', [shown({ kind: 'path', look: chosenLook, path }, (
            `Днів поспіль: ${path.streak}, усього днів: ${path.all}. Сьогодні за роботою ${spanText(today.active)}. ` +
            `Цей чат: ${spanText(kept.chat.active)}, запитів ${kept.chat.prompts}, токенів ${countText(kept.chat.tokens)}.`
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
            {image(heading(skin, 'pin', 'Дошка нотаток', list.length > 0 ? `${list.length} ${plural(list.length, 'картка', 'картки', 'карток')}` : ''), 'Дошка нотаток')}
            {cork()}
            <Text size="caption" color={skin.dim}>
              {list.length === 0
                ? 'Дошка порожня. Запишіть першу думку внизу, і вона з’явиться тут.'
                : 'Тягніть картку, щоб пересунути. Тягніть від червоної шпильки до іншої картки, щоб з’єднати їх ниткою.'}
            </Text>
          </Box>
          {current && (
            <Box flexDirection="column" gap="xs">
              {image(heading(skin, 'notes', 'Вибрана картка', group.length > 1 ? `зв’язків ${group.length - 1}` : ''), 'Вибрана картка')}
              <Box padding="sm" backgroundColor={skin.card}><Text color={skin.text}>{shorten(current.text, 280)}</Text></Box>
              {row([
                { share: 33, item: key('send-note', 'До Claude', chip(skin, 156, 40, 'chat', 'До Claude', true), () => fill(current.text)) },
                { share: 33, item: group.length > 1 ? key('send-group', `Разом зі зв’язаними (${group.length})`, chip(skin, 156, 40, 'layers', `Усі разом ${group.length}`, false), () => fill(gather(group, strings))) : null },
                { share: 33, item: key(`ask-drop-${current.id}`, 'Видалити', chip(skin, 156, 40, 'cut', 'Видалити', false), () => update($, dropping, () => current.id)) },
              ])}
              {remover(current.id, () => dropNote($, current.id))}
            </Box>
          )}
          <Box flexDirection="column" gap="xs">
            {image(heading(skin, 'pencil', 'Нова нотатка'), 'Нова нотатка')}
            <Input key="new-note" placeholder="Думка, доказ, ідея…" submitLabel="приколоти" rows={3} value="" onSubmit={value => addNote($, value)} />
            {last !== '' && key('save-answer', 'Приколоти останню відповідь Claude', longButton(skin, 'pin', 'Приколоти останню відповідь Claude'), () => addNote($, last))}
          </Box>
        </Box>
      )
    }

    const looks = async () => {
      const problem = await read($, backdrop)
      const time = await read($, daytime)

      return (
        <Box flexDirection="column" gap="md">
          {problem !== '' && <Text color="warning">{problem}</Text>}
          {SUNLIT.includes(chosenLook) && (
            <Box flexDirection="column" gap="xs">
              {image(heading(skin, 'clock', 'День і ніч'), 'День і ніч')}
              {inRows(3, 33, DAYTIMES.map(one => key(`time-${one.name}`, one.label, chip(skin, 156, 38, '', one.label, one.name === time), () => chooseDaytime($, one.name))))}
              <Text size="caption" color={skin.dim}>{time === 'auto' ? 'Зараз фон іде за годинником.' : 'Час зупинено. «Як за вікном» поверне справжній.'}</Text>
            </Box>
          )}
          <Box flexDirection="column" gap="xs">
            {image(heading(skin, 'look', 'Теми'), 'Теми')}
            {LOOKS.map(({ name, label }) => key(`look-${name}`, name === chosenLook ? `${label}, увімкнено` : label, themeCard(name, label, name === chosenLook), () => chooseLook($, name)))}
          </Box>
        </Box>
      )
    }

    const tuning = () => (
      <Box flexDirection="column" gap="md">
        <Box flexDirection="column" gap="xs">
          {image(heading(skin, 'list', 'Що показувати'), 'Що показувати')}
          {inRows(2, 49, BLOCKS.map(one => {
            const isOn = isShown(one.name)

            return key(`block-${one.name}`, isOn ? `${one.label}, показано` : `${one.label}, сховано`, tabButton(skin, 236, isOn ? 'check' : 'mute', one.label, isOn), () => (
              changeSettings($, was => ({ ...was, hidden: isOn ? [...was.hidden, one.name] : was.hidden.filter(other => other !== one.name) }))
            ))
          }))}
        </Box>
        <Box flexDirection="column" gap="xs">
          {image(heading(skin, 'target', 'Ціль фокусу на день'), 'Ціль фокусу на день')}
          {row([1, 2, 3, 4].map(hours => ({
            share: 24,
            item: key(`hours-${hours}`, `${hours} год`, chip(skin, 117, 40, '', `${hours} год`, own.hours === hours), () => changeSettings($, was => ({ ...was, hours }))),
          })))}
        </Box>
        <Box flexDirection="column" gap="xs">
          {image(heading(skin, 'cup', 'Нагадування про відпочинок'), 'Нагадування про відпочинок')}
          {key('rest', own.isRestTold ? 'Нагадувати, увімкнено' : 'Нагадувати, вимкнено', tabButton(skin, 480, own.isRestTold ? 'check' : 'mute', own.isRestTold ? 'Нагадую через 1,5 год без перерви' : 'Нагадування вимкнено', own.isRestTold), () => (
            changeSettings($, was => ({ ...was, isRestTold: !was.isRestTold }))
          ))}
        </Box>
      </Box>
    )

    const tabs = TABS.map(one => ({
      share: one.share,
      item: key(`tab-${one.name}`, one.label, tabButton(skin, Math.round(one.share * 4.8), one.icon, one.name === 'settings' ? '' : one.label, one.name === open), () => openTab($, one.name)),
    }))
    const head = shown({ kind: 'head', look: chosenLook, face }, TITLE)
    const body = open === 'work' ? await work() : open === 'notes' ? await notebook() : open === 'look' ? await looks() : tuning()
    const width = e.props.bodyColumns > 72 ? 72 : '100%'

    return <Box flexDirection="column" gap="sm" width={width}>{head}{row(tabs)}{body}</Box>
  })
}
