import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { isOurs, LOOKS, SCENE, sceneOf, VIEWS } from '../hooks/looks'
import { bigTime } from '../hooks/clock'
import { heatOf, plural, spanText, streakOf, workedSince } from '../hooks/journal'
import { gather, groupOf, placed, toggled } from '../hooks/notes'
import { PIECES } from '../hooks/player'
import { dialOf, gauges, placeOf, signalGauges, slipRows, TALL, tokenCode, tookText } from '../hooks/readings'
import type { Known } from '../hooks/readings'
import { SKINS } from '../hooks/skins'
import { NIGHTS, STILLS } from '../hooks/stills'
import { lightAt } from '../hooks/sun'
import { THUMBS } from '../hooks/thumbs'
import { WORDS } from '../hooks/words'
import type { Note } from '../types'

const PANE = {
  plugin: 'lofi-space',
  component: 'Pane',
  requestId: 'lofi-space',
  props: {
    title: 'Lofi Space', isFocused: false, bodyColumns: 50, placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 }, view: {},
  },
} as const

const BESIDE = {
  plugin: 'lofi-space',
  component: 'BesidePrompt',
  surface: 'desktop',
  props: { maxColumns: 53, floatRows: 40, floatColumns: 206, isWorking: false, view: {} },
} as const

// Те, що в справжній сесії відповідає сам застосунок.
const engine = (on: On, held: Record<string, unknown> = {}, isPlaced = true, hasLimits = true, heard: string[] = []) => {
  const calls: string[] = []
  const layers: (number | undefined)[] = []
  const scenes: string[] = []
  on('store.get', (_, e) => ({ value: held[e.key] }))
  on('store.set', (_, e) => {
    held[e.key] = e.value

    return { value: undefined } as never
  })
  on('command.register', () => ({ value: { command: 'lofi' } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, percent: 82 },
      rateLimits: hasLimits ? [{ kind: 'five_hour', percentUsed: 41.5, resetsAt: '1970-01-01T02:10:00.000Z' }] : [],
    },
  }) as never)
  on('ui.open', () => {
    calls.push('open')

    return { value: isPlaced ? { isPlaced } : { isPlaced, reason: 'narrow' } } as never
  })
  on('theme.set', (_, e) => {
    calls.push('theme')
    layers.push(e.sound?.ambience?.layers.length)
    heard.push(JSON.stringify(e.sound ?? ''))
    scenes.push(typeof e.backdrop === 'object' && 'scene' in e.backdrop ? String(e.backdrop.scene) : '')

    return { value: { isDrawn: true, requestId: 'x' } }
  })
  on('theme.clear', () => {
    calls.push('clear')

    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('session.id', () => ({ value: 'chat-1' }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.attach', (_, e) => ({ clientId: e.clientId }))

  return Object.assign(calls, { layers, scenes })
}

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

test('notes: add, keep, delete; the last answer is saved', async ($, on) => {
  mock.clock(on)
  engine(on)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  await $.turn.complete({ answer: 'Відповідь Claude', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const press = async (text: RegExp) => ui.press({ key: String((await ui.find({ type: 'Button', text }))?.key) })
  await ui.press({ key: 'tab-notes' })
  await ui.press({ key: 'save-answer' })
  expect((await ui.find({ type: 'Text', text: /^Відповідь Claude$/ }))?.text).toBe('Відповідь Claude')
  await press(/^Видалити$/)
  await press(/Залишити/)
  await press(/^Видалити$/)
  await press(/Видалити назавжди/)
  expect(await ui.find({ type: 'Text', text: /^Відповідь Claude$/ })).toBe(undefined)
  await ui.input({ key: 'new-note', text: ' Ідея ' })
  expect((await ui.find({ type: 'Text', text: /Ідея/ }))?.text).toBe('Ідея')
  await ui.unmount()
})

test('prompts are inserted, and one of your own is kept', async ($, on) => {
  mock.clock(on)
  const held: Record<string, unknown> = {}
  engine(on, held)
  const sent: unknown[] = []
  on('prompt.fill', (_, e) => {
    sent.push([e.mode, e.text])

    return { isFilled: true }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.input({ key: 'new-prompt', text: 'Мій запит' })
  await ui.press({ key: String((await ui.find({ type: 'Button', text: /Мій запит/ }))?.key) })
  expect(sent).toEqual([['insert', 'Мій запит']])
  expect((held['prompts'] as unknown[]).length).toBe(1)
  await ui.unmount()
})

test('a mode reaches Claude beside the message, and off means nothing', async ($, on) => {
  mock.clock(on)
  engine(on)
  const seen: (readonly string[] | undefined)[] = []
  on('prompt.submit', (_, e) => {
    seen.push(e.context)

    return { text: e.text }
  })
  const say = () => $.prompt.submit({ text: 'Привіт' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await say()
  await ui.press({ key: 'mode-short' })
  await say()
  await ui.press({ key: 'mode-short' })
  await say()
  expect(seen[0]).toBe(undefined)
  expect(seen[1]?.length).toBe(1)
  expect(seen[1]?.[0]?.includes('Відповідай коротко')).toBe(true)
  expect(seen[2]).toBe(undefined)
  await ui.unmount()
})

test('start restores choices; limits show; the timer ends with a notice', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, { notes: [{ id: 'a', text: 'Стара' }, 'зіпсований'], look: 'noir', modes: ['plan', 'невідомий'] })
  const sent: string[] = []
  on('ui.toast', () => ({ value: undefined }))
  on('ui.notify', (_, e) => {
    sent.push(e.text)

    return { value: { isSent: true } } as never
  })
  await $.session.start(START)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const drawn = JSON.stringify(await ui.drawn())
  expect(drawn.includes('Ліміт на 5 годин')).toBe(true)
  expect(/42%, оновиться через 2 год 10 хв/.test(drawn)).toBe(true)
  expect(drawn.includes('Спершу план, увімкнено')).toBe(true)
  expect(drawn.includes('Розмова заповнена на 82%')).toBe(true)
  await ui.press({ key: 'preset-5' })
  await ui.press({ key: 'start' })
  await clock.advance(61_000)
  expect(JSON.stringify(await ui.drawn()).includes('"key":"stop"')).toBe(true)
  await clock.advance(5 * 60_000)
  expect(sent.length).toBe(1)
  expect(JSON.stringify(await ui.drawn()).includes('Перерву завершено')).toBe(true)
  await ui.press({ key: 'tab-notes' })
  expect(JSON.stringify(await ui.drawn()).includes('Стара')).toBe(true)
  await ui.unmount()
})

test('ten themes, and an unknown or removed one gives way to the first', async ($, on) => {
  mock.clock(on)
  const held: Record<string, unknown> = { look: 'app' }
  engine(on, held)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  const drawn = JSON.stringify(await ui.drawn())
  expect(LOOKS.map(one => one.label.uk)).toEqual(['Водоспад', 'Зимовий замок', 'Сигнал', 'Дощовий нуар', 'Безсмертне місто', 'Піксельна ніч', 'Опівніч', 'Нічний потяг', 'Підводна станція', 'Зоряний крейсер'])
  expect(drawn.includes('Водоспад, увімкнено')).toBe(true)
  expect(/без теми/i.test(drawn)).toBe(false)
  await ui.unmount()
})

test('a late window gets the theme, the pane waits to be asked; a silent backdrop is told', async ($, on) => {
  const clock = mock.clock(on)
  const calls = engine(on, { look: 'midnight' }, false)
  await $.session.start(START)
  await clock.settle()
  expect([...calls]).toEqual(['theme'])
  await $.session.attach({ surface: 'desktop', clientId: 'desktop:default' } as never)
  await clock.advance(400)
  expect([...calls]).toEqual(['theme', 'theme'])
  await clock.advance(4000)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  expect((await ui.find({ type: 'Text', text: /Фону цієї теми/ })) !== undefined).toBe(true)
  await ui.unmount()
})

test('the light follows the sun, short in winter and long in summer', () => {
  const at = (month: number, hours: number) => lightAt(new Date(2026, month, 25, hours, 0))
  expect(at(11, 12)).toEqual({ light: 1, warm: 0 })
  expect(at(11, 21)).toEqual({ light: 0, warm: 0 })
  expect(at(11, 18).light).toBe(0)
  expect(at(5, 18).light).toBe(1)
  expect(at(11, 16).warm > 0.5).toBe(true)
})

test('/lofi opens the pane; a right click pins the selection', async ($, on) => {
  mock.clock(on)
  const calls = engine(on)
  const said = await $.command.run({ command: 'lofi', args: '' } as never)
  expect(said.text?.startsWith('Lofi Space робить чат')).toBe(true)
  expect(said.text?.includes('Панель відкрито')).toBe(true)
  expect(said.text?.includes('github.com/Zhmerik/lofi-space')).toBe(true)
  expect(said.isTextDisplayOnly).toBe(true)
  expect([...calls]).toEqual(['open'])
  const menu = await $.ui.mount({
    plugin: 'lofi-space', component: 'ContextMenu', surface: 'desktop', requestId: 'm', props: { selection: { text: 'Важливе' } },
  } as never)
  await menu.press({ key: 'pin-selection' })
  await menu.unmount()
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-notes' })
  expect((await ui.find({ type: 'Text', text: /^Важливе$/ }))?.text).toBe('Важливе')
  await ui.unmount()
})

test('/lofi in a narrow window still tells what the plugin is and how to see the panel', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, { settings: { language: 'en' } }, false)
  await $.session.start(START)
  const asked = $.command.run({ command: 'lofi', args: '' } as never)
  await clock.advance(1000)
  const said = await asked
  expect(said.text?.startsWith('Lofi Space turns your chat')).toBe(true)
  expect(said.text?.includes('once the window is wider')).toBe(true)
  expect(/not enough|panel is open/i.test(said.text ?? '')).toBe(false)
})

test('the scene learns where the messages stand; sounds follow the choice', async ($, on) => {
  const clock = mock.clock(on)
  const held: Record<string, unknown> = { look: 'castle' }
  const { layers } = engine(on, held)
  await $.session.start(START)
  const beside = await $.ui.mount(BESIDE)
  await clock.advance(100)
  expect(JSON.stringify(await beside.drawn()).includes('Lofi Space')).toBe(false)
  const scene = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 'b', props: { scene: `${SCENE}castle`, plugin: 'lofi-space', glass: false } } as never)
  expect(JSON.stringify(await scene.drawn()).includes('"values":{"pane":1360,"gutter":358,')).toBe(true)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'time-night' })
  expect(JSON.stringify(await scene.drawn()).includes('"light":0,"warm":0}')).toBe(true)
  await ui.press({ key: 'time-day' })
  expect(JSON.stringify(await scene.drawn()).includes('"light":1,"warm":0}')).toBe(true)
  await ui.press({ key: 'tab-work' })
  await ui.press({ key: 'sound-music' })
  await ui.press({ key: 'sound-off' })
  expect(layers).toEqual([8, 5, undefined])
  expect(held['sound']).toBe('off')
  await ui.unmount()
  await scene.unmount()
  await beside.unmount()
})

test('the cruiser scene gets the readings, and a slip with the log is printed beside the chat', async ($, on) => {
  const clock = mock.clock(on)
  await clock.advance(40 * 86_400_000 + 9 * 3_600_000)
  const held: Record<string, unknown> = { look: 'cruiser', tasks: [{ id: 'a', text: 'Полагодити звук', doneDay: '' }] }
  engine(on, held)
  await $.session.start(START)
  const beside = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })
  await clock.advance(100)
  const drawn = JSON.stringify(await beside.drawn())
  expect(drawn.includes('[ ] ПОЛАГОДИТИ ЗВУК')).toBe(true)
  expect(drawn.includes('ПИШЕ ВІДПОВІДЬ')).toBe(true)
  expect(drawn.includes('backgroundColor')).toBe(false)
  const scene = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 'c', props: { scene: `${SCENE}cruiser`, plugin: 'lofi-space', glass: false } } as never)
  const values = JSON.parse(JSON.stringify(await scene.drawn()).match(/"values":(\{[^}]*\})/)![1]!) as Record<string, number>
  expect(Object.keys(values).join('')).toBe('abcdefgh')
  expect([Math.floor(values.a! / 120) % 2, Math.floor(values.b! / 24), Math.floor(values.e! / 2) % 51]).toEqual([1, 1, 41])
  await scene.unmount()
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'look-noir' })
  expect(JSON.stringify(await beside.drawn()).includes('ПОЛАГОДИТИ')).toBe(false)
  await ui.unmount()
  await beside.unmount()
  const narrow = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, maxColumns: 20 } })
  expect(JSON.stringify(await narrow.drawn()).includes('ПОЛАГОДИТИ')).toBe(false)
  await narrow.unmount()
})

test('the signal scene gets the same readings, prints no slip, and the switched off radio keeps quiet while Claude writes', async ($, on) => {
  const clock = mock.clock(on)
  await clock.advance(40 * 86_400_000 + 9 * 3_600_000)
  const heard: string[] = []
  engine(on, { look: 'signal', sound: 'nature', tasks: [{ id: 'a', text: 'Полагодити звук', doneDay: '' }] }, true, true, heard)
  await $.session.start(START)
  const beside = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })
  await clock.advance(900)
  expect(JSON.stringify(await beside.drawn()).includes('ПОЛАГОДИТИ')).toBe(false)
  expect([heard[heard.length - 1]!.includes('230'), heard[heard.length - 1]!.includes('1900')]).toEqual([true, false])
  const scene = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 's', props: { scene: `${SCENE}signal`, plugin: 'lofi-space', glass: false } } as never)
  const values = JSON.parse(JSON.stringify(await scene.drawn()).match(/"values":(\{[^}]*\})/)![1]!) as Record<string, number>
  expect([Math.floor(values.a! / 120) % 2, Math.floor(values.b! / 24), Math.floor(values.e! / 2) % 51]).toEqual([1, 1, 41])
  await scene.unmount()
  await beside.unmount()
})

const NOON = new Date(2026, 11, 28, 17, 48).getTime()
const KNOWN: Known = {
  now: NOON, place: 77, language: 'en', today: { active: 167 * 60_000, focus: 0, prompts: 27, tokens: 2_460_000 },
  timer: { phase: 'break', endsAt: NOON + 150_000, minutes: 5, left: 3 },
  usage: { context: 85, limits: [{ kind: 'five_hour', percent: 62, resets: '', at: NOON + 3.9 * 3_600_000 }, { kind: 'seven_day', percent: 100, resets: '', at: NOON + 40 * 3_600_000 }] },
  work: { isOn: false, at: 0 }, turns: [{ at: NOON - 60_000, took: 72_000, isStopped: false }, { at: NOON - 600_000, took: 9000, isStopped: true }],
  tasks: Array.from({ length: 5 }, (_, i) => ({ id: String(i), text: `Справа ${i}`, doneDay: i < 2 ? '2026-12-28' : '' })), events: [{ at: NOON - 900_000, icon: 'pin', text: 'Нова нотатка', tag: '' }],
}

test('eight numbers carry every reading and never leave their range', () => {
  const { a, b, c, d, e, f, g, h } = gauges(KNOWN)
  expect([Math.floor(a / 2) % 60, Math.floor(a / 120)]).toEqual([48, 6])
  expect([b % 24, Math.floor(b / 24)]).toEqual([17, 17])
  expect([c % 101, Math.floor(c / 101), d % 101, Math.floor(d / 101)]).toEqual([62, 4, 100, 2])
  expect([Math.floor(e / 2) % 51 * 2, Math.floor(e / 102), Math.floor(f / 5) * 5, Math.floor(g / 2), Math.floor(h / 2)]).toEqual([84, 5, 165, 27, 224])
  expect(a % 2 + 2 * (e % 2) + 4 * (h % 2) + 8 * (g % 2) + 16 * (f % 5)).toBe(77)
  expect([0, 999, 1000, 99_999, 240_000, 2_460_000, 24_000_000, 5e9].map(tokenCode)).toEqual([0, 0, 1, 99, 124, 224, 324, 499])
  const most = gauges({
    ...KNOWN, place: 79, now: new Date(2026, 11, 28, 23, 59).getTime(), today: { active: 9e9, focus: 0, prompts: 9e9, tokens: 9e15 }, work: { isOn: true, at: 0 },
    timer: { phase: 'break', endsAt: 9e15, minutes: 5, left: 9 }, usage: { context: 900, limits: ['five_hour', 'seven_day'].map(kind => ({ kind, percent: 900, resets: '', at: 9e15 })) },
    tasks: Array.from({ length: 40 }, (_, i) => ({ id: String(i), text: '', doneDay: 'x' })),
  })
  expect(Object.values(most).every(one => Number.isInteger(one) && one >= 0 && one <= 1023)).toBe(true)
  const none = gauges({ ...KNOWN, place: 0, usage: { context: 0, limits: [] }, tasks: [], timer: { phase: 'idle', endsAt: 0, minutes: 25, left: 0 }, today: { active: 0, focus: 0, prompts: 0, tokens: 0 } })
  expect([none.c, none.d, none.e, none.f, none.g, none.h]).toEqual([1010, 1010, 0, 0, 0, 0])
})

test('the scene finds the middle of the chat whatever stands beside it', () => {
  // Та сама формула, що в cruiser.ts: вікно, панель чату й поле збоку в точках екрана.
  const shift = (width: number, pane: number, gutter: number, side = 0) => {
    const free = (((width / 2 - placeOf(pane, gutter, side) * 8 + 300) % 632) + 632) % 632 - 300

    return Math.abs(free) < 10 ? 0 : free < 170 ? free : -free
  }
  const near = (value: number, wanted: number) => Math.abs(value - wanted) <= 6
  expect(near(shift(1600, 1600, 480), 0)).toBe(true)
  expect(near(shift(1600, 1360, 360), 120)).toBe(true)
  expect(near(shift(1111, 871, 115), 120)).toBe(true)
  expect(near(shift(1600, 1000, 180), -300)).toBe(true)
  expect(near(shift(1000, 520, 20), -240)).toBe(true)
  // Наша панель праворуч: сама і разом із боковим меню.
  expect(near(shift(1600, 1180, 270, 420), -210)).toBe(true)
  expect(near(shift(1600, 940, 150, 420), -90)).toBe(true)
  expect(placeOf(0, 0)).toBe(79)
})

test('while Claude writes the console prints aloud, then falls quiet; the limits are remembered', async ($, on) => {
  const clock = mock.clock(on)
  const at = new Date(NOON + 2 * 3_600_000).getTime()
  await clock.advance(NOON)
  const held: Record<string, unknown> = { look: 'cruiser', sound: 'nature', limits: [{ kind: 'five_hour', percent: 37, resets: '', at }] }
  const heard: string[] = []
  engine(on, held, true, false, heard)
  await $.session.start(START)
  const scene = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 'c', props: { scene: `${SCENE}cruiser`, plugin: 'lofi-space', glass: false } } as never)
  const values = JSON.parse(JSON.stringify(await scene.drawn()).match(/"values":(\{[^}]*\})/)![1]!) as Record<string, number>
  expect([values.c! % 101, Math.floor(values.c! / 101), values.d]).toEqual([37, 2, 1010])
  const beside = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: true } })
  await clock.advance(900)
  expect(heard[heard.length - 1]!.includes('E6')).toBe(true)
  const many = heard.length
  await beside.unmount()
  const calm = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, isWorking: false } })
  await clock.advance(900)
  expect(heard.length).toBe(many + 1)
  expect(heard[many]!.includes('E6')).toBe(false)
  await calm.unmount()
  await scene.unmount()
})

test('the slip: the answer first, two nearest tasks, then the log', () => {
  const rows = slipRows(KNOWN, WORDS.uk)
  expect(rows.length).toBe(TALL)
  expect(rows.map(row => row.left)).toEqual(['///ВІДПОВІВ', '[ ] СПРАВА 2', '[ ] СПРАВА 3', '17:47 /ВІДПОВІДЬ'])
  expect(rows[3]?.right).toBe('1 ХВ')
  expect(slipRows({ ...KNOWN, tasks: [] }, WORDS.uk).map(row => row.left)).toEqual(['///ВІДПОВІВ', '17:47 /ВІДПОВІДЬ', '17:38 /ЗУПИНЕНО', '17:33 /НОВА НОТАТКА'])
  expect(slipRows({ ...KNOWN, tasks: [], turns: [], events: [] }, WORDS.en).map(row => row.left)).toEqual(['///READY TO WORK'])
  expect(tookText(3_900_000, WORDS.uk.screen)).toBe('1 ГОД 05 ХВ')
})

test('the board: drag moves, a string joins and unties, the group goes to Claude', async ($, on) => {
  mock.clock(on)
  const held: Record<string, unknown> = {
    look: 'noir',
    notes: [{ id: 'a', text: 'Перша' }, { id: 'b', text: 'Друга' }, { id: 'c', text: 'Третя' }],
  }
  engine(on, held)
  const sent: string[] = []
  on('prompt.fill', (_, e) => {
    sent.push(e.text)

    return { isFilled: true }
  })
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-notes' })
  // Мишка працює в клітинках дошки, тож місця карток рахуються так само, як на ній.
  const columns = 50
  const wide = Math.max(10, Math.min(17, columns * 0.3))
  const spot = (id: string) => {
    const cards = (held['notes'] as Note[]).map(placed)
    const card = cards.find(one => one.id === id)!

    return { left: card.x * (columns - wide), top: 0.5 + card.y * 18.5 }
  }
  const pin = (id: string) => ({ x: Math.floor(spot(id).left + wide / 2), y: Math.floor(spot(id).top) })
  const body = (id: string) => ({ x: Math.floor(spot(id).left + 2), y: Math.floor(spot(id).top + 3) })
  await ui.resize({ columns, rows: 24 })
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await ui.pointer({ type: 'down', ...from, button: 'left' })
    await ui.pointer({ type: 'move', ...to, button: 'left' })
    await ui.pointer({ type: 'up', ...to, button: 'left' })
  }
  await drag(pin('a'), body('b'))
  expect(held['links']).toEqual([['a', 'b']])
  await drag(body('a'), body('a'))
  await ui.press({ key: 'send-note' })
  await ui.press({ key: 'send-group' })
  expect(sent[0]).toBe('Перша')
  expect(sent[1]?.includes('1. Перша') && sent[1].includes('2. Друга') && !sent[1].includes('Третя')).toBe(true)
  const before = spot('a')
  await drag(body('a'), { x: body('a').x + 6, y: body('a').y + 7 })
  expect((held['notes'] as Note[]).at(-1)?.id).toBe('a')
  expect([Math.round(spot('a').left - before.left), Math.round(spot('a').top - before.top)]).toEqual([6, 7])
  await drag(pin('b'), body('a'))
  expect(held['links']).toEqual([])
  await drag(pin('b'), body('c'))
  expect(held['links']).toEqual([['b', 'c']])
  await drag(body('b'), body('b'))
  await ui.press({ key: 'ask-drop-b' })
  await ui.press({ key: 'drop-b' })
  expect(held['links']).toEqual([])
  expect((held['notes'] as unknown[]).length).toBe(2)
  await ui.unmount()
})

test('groups follow strings; the clock shows what is left', () => {
  const list = ['a', 'b', 'c', 'd'].map((id, i) => placed({ id, text: id }, i))
  const strings = toggled(toggled([], 'a', 'b'), 'c', 'b')
  expect(groupOf(list, strings, 'a').map(one => one.id)).toEqual(['a', 'b', 'c'])
  expect(toggled(strings, 'b', 'a')).toEqual([['c', 'b']])
  expect(gather(groupOf(list, strings, 'a'), strings, WORDS.uk).includes("З'єднано: 1 і 2; 3 і 2")).toBe(true)
  // 24:07 лишилося: зсуви стрічок показують 2, 4, 0, 7.
  const face = bigTime(SKINS.noir, { phase: 'focus', at: 0, endsAt: (24 * 60 + 7) * 1000, minutes: 25 }, 25)
  const delays = [...face.matchAll(/ (\d+)s steps\(\d+\) infinite;animation-delay:-(\d+)s/g)].map(([, whole, past]) => [Number(whole), Number(past)])
  expect(delays.map(([whole, past], i) => [9, 9, 5, 9][i]! - Math.floor(past! / (whole! / [10, 10, 6, 10][i]!)))).toEqual([2, 4, 0, 7])
})

test('every look is accepted, and the live picture is drawn for each', async ($, on) => {
  mock.clock(on)
  const calls = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })

  for (const { name } of LOOKS) {
    await ui.press({ key: `look-${name}` })
    expect((await ui.find({ type: 'Svg' })) !== undefined).toBe(true)
  }
  expect(calls.filter(one => one === 'theme').length).toBe(LOOKS.length)
  const names = LOOKS.filter(one => one.theme !== null).map(one => one.name).sort()
  const scenes = names.flatMap(name => (name === 'signal' ? VIEWS.map(one => sceneOf(name, one.name)) : [name])).sort()
  expect(Object.keys(STILLS).sort()).toEqual(scenes)
  expect(Object.keys(THUMBS).sort()).toEqual(scenes)

  for (const scene of scenes) {
    const drawn = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: scene, props: { scene: `${SCENE}${scene}`, plugin: 'lofi-space', glass: false } } as never)
    expect(JSON.stringify(await drawn.drawn()).includes(`${scene}.ts`)).toBe(true)
    await drawn.unmount()
  }
  await ui.unmount()
})

test('time, prompts and tokens are counted by day and by chat; a pause is not work', async ($, on) => {
  const clock = mock.clock(on)
  await clock.advance(40 * 86_400_000)
  const held: Record<string, unknown> = { look: 'castle' }
  engine(on, held)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('prompt.fill', () => ({ isFilled: true }))
  const say = () => $.prompt.submit({ text: 'Привіт' } as never)
  const reply = () => $.turn.complete({
    answer: 'Так', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer',
    usage: { model: 'm', input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 850, cache_read_input_tokens: 9000 },
  })
  await $.session.start(START)
  await say()
  await clock.advance(4 * 60_000)
  await reply()
  await clock.advance(6 * 60_000)
  await say()
  await clock.advance(3 * 3_600_000)
  await say()
  const day = Object.values(held['days'] as Record<string, unknown>)[0]
  expect(day).toEqual({ active: 10 * 60_000, focus: 0, prompts: 3, tokens: 1000 })
  expect((held['chats'] as Record<string, { prompts: number }>)['chat-1']?.prompts).toBe(3)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'prompt-cut' })
  await ui.press({ key: 'prompt-cut' })
  const latest = (held['events'] as { text: string; tag: string }[])[0]
  expect([latest?.text, latest?.tag]).toEqual(['Скороти', '×2'])
  await ui.press({ key: 'tab-settings' })
  await ui.press({ key: 'block-limits' })
  await ui.press({ key: 'tab-work' })
  const drawn = JSON.stringify(await ui.drawn())
  expect([drawn.includes('Розмова заповнена'), drawn.includes('Днів поспіль: 1')]).toEqual([false, true])
  await ui.unmount()
})

test('chores: add, finish, bring back, delete; done ones leave the next day', async ($, on) => {
  const clock = mock.clock(on)
  await clock.advance(40 * 86_400_000)
  const held: Record<string, unknown> = { goal: { day: '1970-02-09', text: 'Стара ціль', isDone: false } }
  engine(on, held)
  const filled: string[] = []
  on('prompt.fill', (_, e) => {
    filled.push(e.text)

    return { isFilled: true }
  })
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const drawn = async () => JSON.stringify(await ui.drawn())
  const kept = () => held['tasks'] as { id: string; text: string; doneDay: string }[]
  expect((await drawn()).includes('Стара ціль')).toBe(true)
  await ui.input({ key: 'new-task', text: '  Купити хліб ' })
  await ui.input({ key: 'new-task', text: '   ' })
  expect(kept().map(one => one.text)).toEqual(['Стара ціль', 'Купити хліб'])
  await ui.press({ key: 'task-goal' })
  expect((await drawn()).includes('зроблено 1 з 2')).toBe(true)
  await ui.press({ key: 'task-goal' })
  expect((await drawn()).includes('зроблено 0 з 2')).toBe(true)
  await ui.press({ key: 'task-goal' })
  const bread = kept()[1]!.id
  await ui.press({ key: `task-ask-${bread}` })
  expect(filled).toEqual(['Купити хліб'])
  held['tasks'] = kept().map(one => (one.doneDay === '' ? one : { ...one, doneDay: '1970-02-09' }))
  await ui.input({ key: 'new-task', text: 'Нова' })
  expect(kept().map(one => one.text)).toEqual(['Купити хліб', 'Нова'])
  await ui.press({ key: `ask-drop-${bread}` })
  await ui.press({ key: `drop-${bread}` })
  expect(kept().map(one => one.text)).toEqual(['Нова'])

  for (let i = 0; i < 25; i += 1) {
    await ui.input({ key: 'new-task', text: `Справа ${i}` })
  }
  expect(kept().length).toBe(20)
  await ui.unmount()
})

test('scrolling the pane is passed on and draws the same pictures again', async ($, on) => {
  mock.clock(on)
  engine(on, { look: 'castle' })
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const before = JSON.stringify(await ui.drawn())
  await ui.redraw({ ...PANE.props, scroll: { offset: 12, bodyRows: 30 } })
  expect(JSON.stringify(await ui.drawn()) === before).toBe(true)
  // Рухома шапка — звичайний малюнок: окрема рамка могла перехопити коліщатко.
  expect(before.includes('"isInteractive":true')).toBe(false)
  await ui.unmount()
})

test('every picture of the pane stands on a blank one that no theme or language changes', async ($, on) => {
  mock.clock(on)
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const pictures = (tree: unknown): string[] => [...JSON.stringify(tree).matchAll(/"source":"(<svg [^>]*>(?:<\/svg>)?)/g)].map(one => one[1]!)
  const blanks = async () => pictures(await ui.drawn()).filter(one => one.endsWith('</svg>'))

  for (const name of ['work', 'notes', 'look', 'settings']) {
    await ui.press({ key: `tab-${name}` })
    const all = pictures(await ui.drawn())
    const held = await blanks()
    expect(held.length).toBe(all.length / 2)
    expect(all.filter(one => !one.endsWith('</svg>')).map(one => `${one}</svg>`)).toEqual(held)
  }
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'look-noir' })
  const before = await blanks()
  await ui.press({ key: 'look-cruiser' })
  expect(await blanks()).toEqual(before)
  await ui.unmount()
})

test('days in a row, the calendar and the words for numbers', () => {
  const day = { active: 100 * 60_000, focus: 0, prompts: 5, tokens: 1 }
  const days = { '2026-02-27': day, '2026-02-28': day, '2026-03-01': day, '2026-02-20': day }
  expect(streakOf(days, '2026-03-01')).toBe(3)
  expect(streakOf(days, '2026-03-02')).toBe(3)
  expect(streakOf(days, '2026-03-04')).toBe(0)
  expect(heatOf(days, '2026-03-01').slice(-3)).toEqual([3, 3, 3])
  expect([1, 2, 5, 11, 21, 24].map(one => plural(one, 'день', 'дні', 'днів'))).toEqual(['день', 'дні', 'днів', 'днів', 'день', 'дні'])
  expect([spanText(59_000, 'год', 'хв'), WORDS.uk.span(125 * 60_000), WORDS.en.span(125 * 60_000)]).toEqual(['0 хв', '2 год 05 хв', '2 h 05 min'])
  expect([WORDS.uk.count(1_240_000), WORDS.en.count(1_240_000), WORDS.uk.count(45_300), WORDS.en.count(45_300)]).toEqual(['1,2 млн', '1.2M', '45 тис.', '45K'])
  expect([workedSince(0, 9e9, true), workedSince(1, 60_001, false), workedSince(1, 9e9, false)]).toEqual([0, 60_000, 0])
})

test('the pane draws on every surface', async ($, on) => {
  mock.clock(on)
  engine(on)

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(JSON.stringify(await ui.drawn()).includes('tab-notes')).toBe(true)
    await ui.unmount()
  }
})

const CYRILLIC = /[а-яіїєґ]/i
const TWO_LANGUAGES = /Мова · Language|Українська/g

test('the language changes at once, is kept, and leaves nothing untranslated', async ($, on) => {
  mock.clock(on)
  const held: Record<string, unknown> = {
    look: 'castle', tasks: [{ id: 't', text: 'Ship it', doneDay: '' }], notes: [{ id: 'a', text: 'One' }, { id: 'b', text: 'Two' }], links: [['a', 'b']], prompts: [{ id: 'p', text: 'Mine' }],
    events: [{ at: 1, icon: 'look', text: 'Тема «Опівніч»', tag: '' }, { at: 1, icon: 'cup', text: 'Перерву завершено', tag: '5 хв' }, { at: 1, icon: 'cut', text: 'Скороти', tag: '×2' }],
  }
  engine(on, held)
  const seen: (readonly string[] | undefined)[] = []
  on('prompt.submit', (_, e) => {
    seen.push(e.context)

    return { text: e.text }
  })
  await $.session.start(START)
  expect((held['settings'] as { language: string }).language).toBe('uk')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const text = async () => decodeURIComponent(JSON.stringify(await ui.drawn()).replace(/%(?![0-9a-f]{2})/gi, '%25'))
  await ui.press({ key: 'tab-settings' })
  expect((await text()).includes('Що показувати')).toBe(true)
  await ui.press({ key: 'language-en' })
  expect((held['settings'] as { language: string }).language).toBe('en')

  for (const name of ['settings', 'work', 'notes', 'look']) {
    await ui.press({ key: `tab-${name}` })

    if (name === 'work') {
      await ui.press({ key: 'mode-short' })
      const work = await text()
      expect(['Theme: Midnight', 'Break finished', '5 min', 'Shorten', '5-hour limit', 'Quick actions'].filter(one => !work.includes(one))).toEqual([])
    }
    const left = (await text()).replace(TWO_LANGUAGES, '').match(/[^"<>]*[а-яіїєґ][^"<>]*/gi) ?? []
    expect(left).toEqual([])
  }
  await $.prompt.submit({ text: 'Hi' } as never)
  expect(seen[0]?.[0]?.includes('Answer briefly')).toBe(true)
  await ui.press({ key: 'tab-settings' })
  await ui.press({ key: 'language-uk' })
  expect((await text()).includes('Що показувати')).toBe(true)
  await ui.unmount()
})

test('both languages say everything', () => {
  const said = (one: unknown): string[] =>
    typeof one === 'function' ? [String((one as (...all: unknown[]) => unknown)(2, 3, 4))] : typeof one === 'object' && one !== null ? Object.values(one).flatMap(said) : [String(one)]
  expect(said(WORDS.en).filter(one => CYRILLIC.test(one))).toEqual([])
  expect(said(WORDS.uk).length).toBe(said(WORDS.en).length)
  expect([...said(WORDS.uk), ...said(WORDS.en)].filter(one => one.trim() === '')).toEqual([])
})

test('the scene changes before anything is written, and the last of two quick choices stays', async ($, on) => {
  mock.clock(on)
  // Скільки тем уже поставлено на мить кожного запису.
  const seen: number[] = []
  let calls: string[] = []
  const held = new Proxy<Record<string, unknown>>({ look: 'castle' }, {
    set: (all, key, value) => {
      if (key === 'look') {
        seen.push(calls.length)
      }

      return Reflect.set(all, key, value)
    },
  })
  calls = engine(on, held)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  const before = calls.length
  await ui.press({ key: 'look-train' })
  expect(seen[0]).toBe(before + 1)
  await Promise.all([ui.press({ key: 'look-deep' }), ui.press({ key: 'look-noir' })])
  expect(held['look']).toBe('noir')
  await ui.unmount()
})

test('a scene of another plugin is left to that plugin', async ($, on) => {
  mock.clock(on)
  engine(on, { look: 'castle' })
  await $.session.start(START)
  const drawn = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 'other', props: { scene: 'waterfall', plugin: 'my-space', glass: false } } as never)
  expect(JSON.stringify(await drawn.drawn() ?? '').includes('waterfall.ts')).toBe(false)
  await drawn.unmount()
})

test('only our own scenes count as ours', () => {
  expect(LOOKS.every(one => isOurs(one.theme))).toBe(true)
  expect([{ backdrop: { scene: 'waterfall', glass: false } }, { backdrop: false }, {}].some(one => isOurs(one as never))).toBe(false)
})

test('a scene asked late takes the warning back, and a louder sound does not bring it', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, { look: 'castle' })
  await $.session.start(START)
  await clock.advance(4000)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const isTold = async () => (await ui.find({ type: 'Text', text: /Фону цієї теми/ })) !== undefined
  await ui.press({ key: 'tab-look' })
  expect(await isTold()).toBe(true)
  const scene = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 'late', props: { scene: `${SCENE}castle`, plugin: 'lofi-space', glass: false } } as never)
  await clock.advance(100)
  expect(await isTold()).toBe(false)
  await ui.press({ key: 'tab-work' })
  await ui.press({ key: 'sound-music' })
  await clock.advance(4000)
  await ui.press({ key: 'tab-look' })
  expect(await isTold()).toBe(false)
  await scene.unmount()
  await ui.unmount()
})

test('a change in another chat is not lost: language stays when this chat changes the goal', async ($, on) => {
  mock.clock(on)
  const held: Record<string, unknown> = { look: 'castle' }
  engine(on, held)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  held['settings'] = { ...(held['settings'] as object), language: 'en' }
  await ui.press({ key: 'tab-settings' })
  await ui.press({ key: 'hours-4' })
  expect(held['settings']).toEqual({ hidden: [], hours: 4, isRestTold: true, volume: 3, language: 'en' })
  await ui.unmount()
})

test('the background is asked for before notes, tasks and prompts are read', async ($, on) => {
  mock.clock(on)
  const order: string[] = []
  const held = new Proxy<Record<string, unknown>>({}, {
    get: (_, key) => {
      order.push(String(key))

      return undefined
    },
  })
  const heard: string[] = []
  Object.defineProperty(heard, 'push', { value: () => order.push('THEME') })
  engine(on, held, true, true, heard)
  await $.session.start(START)
  const theme = order.indexOf('THEME')
  expect(theme >= 0).toBe(true)

  for (const key of ['prompts', 'links', 'modes']) {
    expect(order.lastIndexOf(key) > theme).toBe(true)
  }
})

test('every ready picture fits the size an app takes, and the night has its own', async ($, on) => {
  mock.clock(on)
  engine(on, { daytime: 'night', look: 'castle' })
  await $.session.start(START)

  for (const source of [...Object.values(STILLS), ...Object.values(NIGHTS)]) {
    expect(source.length < 131_072).toBe(true)
  }
  const drawn = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 'castle', props: { scene: `${SCENE}castle`, plugin: 'lofi-space', glass: false } } as never)
  expect(JSON.stringify(await drawn.drawn()).includes(JSON.stringify(NIGHTS.castle).slice(1, -1))).toBe(true)
  await drawn.unmount()
})

test('Signal is one theme with three places: the choice shows, is kept, and leaves other themes alone', async ($, on) => {
  mock.clock(on)
  const held: Record<string, unknown> = { look: 'castle' }
  const { scenes } = engine(on, held)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  expect(await ui.find({ key: 'place-post' })).toBe(undefined)
  await ui.press({ key: 'look-signal' })
  await ui.press({ key: 'place-post' })
  await ui.press({ key: 'place-room' })
  expect(scenes).toEqual(['castle', 'signal-bridge', 'signal-post', 'signal-room'].map(one => `${SCENE}${one}`))
  expect([held.look, held.place]).toEqual(['signal', 'room'])
  await ui.press({ key: 'look-noir' })
  await ui.press({ key: 'look-signal' })
  expect(scenes[scenes.length - 1]).toBe(`${SCENE}signal-room`)
  await ui.unmount()
})

test('the drawn receiver answers the pointer: keys and the turned knob choose stations, a click silences', async ($, on) => {
  const clock = mock.clock(on)
  const held: Record<string, unknown> = { look: 'signal', place: 'post', sound: 'nature' }
  engine(on, held)
  await $.session.start(START)
  // Без показаного фону мод за чотири секунди вирішить, що вікна немає, і прибере кнопки.
  const scene = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: 's', props: { scene: `${SCENE}signal-post`, plugin: 'lofi-space', glass: false } } as never)
  const ui = await $.ui.mount(BESIDE)
  await clock.advance(100)
  const { zones } = dialOf('post')
  const seen = async () => JSON.stringify(await ui.drawn({ in: 'dial' }))
  const middle = (station: number) => {
    const { from, to, top, bottom } = zones.find(one => one.station === station)!

    return { x: Math.floor((from + to) / 2), y: Math.floor((top + bottom) / 2) }
  }
  const press = async (station: number, says: string) => {
    const at = middle(station)
    await ui.pointer({ type: 'move', ...at })
    await clock.advance(50)
    expect((await seen()).includes(says)).toBe(true)
    await ui.pointer({ type: 'down', ...at, button: 'left' })
    await ui.pointer({ type: 'up', ...at, button: 'left' })
    await clock.advance(400)
  }
  // Застосунок віддає курсор лише елементам із видимим йому тлом: без нього натискання падають на фон.
  const grounds = (await seen()).match(/"backgroundColor":"#[0-9a-f]{8}"/g) ?? []
  expect(grounds.length).toBe(7)
  expect(grounds.every(one => !one.endsWith('00"'))).toBe(true)
  expect((await seen()).split('·').length).toBe(8)

  // Вимкнений приймач мовчить, хоч куди тисни: його вмикає лише ручка.
  await press(3, 'Радіо вимкнено')
  expect([held['station'], held['sound']]).toEqual([undefined, 'nature'])
  await press(-1, 'увімкнути')
  expect(held['sound']).toBe('music')

  for (const i of [1, 2, 3, 4, 5, 0, 5]) {
    await press(i, `${i + 1} ${PIECES[i]!.title.uk}`)
    expect([held['station'], held['sound'], held['place']]).toEqual([i, 'music', 'post'])
  }
  // Та сама клавіша вдруге вимикає радіо.
  await press(5, '6 Вівальді')
  expect(held['sound']).toBe('nature')
  await press(-1, 'увімкнути')
  await press(-1, 'вимкнути')
  expect(held['sound']).toBe('nature')
  await press(-1, 'увімкнути')
  expect([held['sound'], held['station']]).toEqual(['music', 5])

  // Від останньої станції ручку тягнуть ліворуч: 62 кілогерци — це дві станції.
  const from = middle(-1)
  await ui.pointer({ type: 'down', ...from, button: 'left' })
  await ui.pointer({ type: 'move', x: from.x - 5, y: from.y, button: 'left' })
  await clock.advance(50)
  expect((await seen()).includes('188 кГц · Рахманінов')).toBe(true)
  await ui.pointer({ type: 'move', x: from.x - 9, y: from.y, button: 'left' })
  await clock.advance(50)
  await ui.pointer({ type: 'up', x: from.x - 9, y: from.y, button: 'left' })
  await clock.advance(400)
  expect([held['station'], held['sound']]).toEqual([3, 'music'])
  await scene.unmount()
  await ui.unmount()
  const narrow = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, maxColumns: 20 } })
  expect(JSON.stringify(await narrow.drawn()).includes('dial')).toBe(false)
  await narrow.unmount()
})

// Середини клавіш, виміряні на малюнку сцени: точки вгору від низу вікна. Застосунок ставить низ шару на 12 точок вище, рядок там 13 точок.
test('zones of the receiver lie on the drawn keys', () => {
  const drawn = { bridge: [122, 76], post: [212, 167], room: [186, 134] }

  for (const { name } of VIEWS) {
    const { zones, low, rows } = dialOf(name)

    for (let i = 0; i < 6; i++) {
      const { top, bottom } = zones.find(one => one.station === i)!
      const height = (row: number) => 12 + (low + rows - row) * 13
      const key = drawn[name][i < 3 ? 0 : 1]!
      expect(height(top) > key + 18 && height(bottom) < key - 18).toBe(true)
    }
  }
})

test('zones of the receiver never overlap and stay inside', () => {
  for (const { name } of VIEWS) {
    const { zones, columns, rows } = dialOf(name)
    zones.forEach((one, i) => {
      expect(one.from < one.to && one.top < one.bottom && one.from >= 0 && one.top >= 0 && one.to <= columns + 0.01 && one.bottom <= rows + 0.01).toBe(true)
      expect(zones.slice(i + 1).some(two => two.from < one.to - 0.01 && one.from < two.to - 0.01 && two.top < one.bottom - 0.01 && one.top < two.bottom - 0.01)).toBe(false)
    })
  }
})

test('the console numbers carry the station beside prompts and working time', () => {
  for (let station = 0; station < 7; station++) {
    for (const [prompts, active] of [[0, 0], [99, 59 * 300_000], [137, 7 * 3_600_000], [9999, 1e9]] as const) {
      const { f, g } = signalGauges({ ...KNOWN, today: { ...KNOWN.today, prompts, active } }, station)
      expect(f <= 1023 && g <= 1023 && Number.isInteger(f) && Number.isInteger(g)).toBe(true)
      expect(Math.floor(g / 256) + 4 * Math.floor(f / 510)).toBe(station)
      const count = Math.floor(g / 2) % 128
      const hold = Math.floor(f / 5) % 102
      expect(count < 100 ? count : count * 10 - 900).toBe(prompts < 100 ? prompts : prompts === 137 ? 130 : 370)
      expect(hold < 60 ? hold * 5 : hold * 15 - 600).toBe(active === 0 ? 0 : prompts === 99 ? 295 : prompts === 137 ? 420 : 915)
      expect(f % 5).toBe(gauges(KNOWN).f % 5)
      expect(g % 2).toBe(gauges(KNOWN).g % 2)
    }
  }
})
