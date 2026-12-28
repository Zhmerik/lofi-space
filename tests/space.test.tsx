import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { isOurs, LOOKS, problems, SCENE } from '../hooks/looks'
import { bigTime } from '../hooks/clock'
import { heatOf, plural, spanText, streakOf, workedSince } from '../hooks/journal'
import { gather, groupOf, placed, toggled } from '../hooks/notes'
import { SKINS } from '../hooks/skins'
import { STILLS } from '../hooks/stills'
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
const engine = (on: On, held: Record<string, unknown> = {}, isPlaced = true) => {
  const calls: string[] = []
  const layers: (number | undefined)[] = []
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
      rateLimits: [{ kind: 'five_hour', percentUsed: 41.5, resetsAt: '1970-01-01T02:10:00.000Z' }],
    },
  }) as never)
  on('ui.open', () => {
    calls.push('open')

    return { value: isPlaced ? { isPlaced } : { isPlaced, reason: 'narrow' } } as never
  })
  on('theme.set', (_, e) => {
    calls.push('theme')
    layers.push(e.sound?.ambience?.layers.length)

    return { value: { isDrawn: true, requestId: 'x' } }
  })
  on('theme.clear', () => {
    calls.push('clear')

    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('session.id', () => ({ value: 'chat-1' }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.attach', (_, e) => ({ clientId: e.clientId }))

  return Object.assign(calls, { layers })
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

test('seven themes, and an unknown or removed one gives way to the first', async ($, on) => {
  mock.clock(on)
  const held: Record<string, unknown> = { look: 'app' }
  engine(on, held)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  const drawn = JSON.stringify(await ui.drawn())
  expect(LOOKS.map(one => one.label.uk)).toEqual(['Водоспад', 'Зимовий замок', 'Сигнал', 'Дощовий нуар', 'Безсмертне місто', 'Піксельна ніч', 'Опівніч'])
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
  expect(JSON.stringify(said).includes('відкрито')).toBe(true)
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
  expect(Object.keys(STILLS).sort()).toEqual([...names])
  expect(Object.keys(THUMBS).sort()).toEqual([...names])

  for (const scene of names) {
    const drawn = await $.ui.mount({ plugin: 'lofi-space', component: 'Backdrop', surface: 'desktop', requestId: scene, props: { scene: `${SCENE}${scene}`, plugin: 'lofi-space', glass: false } } as never)
    expect(JSON.stringify(await drawn.drawn()).includes(`${scene}.ts`)).toBe(true)
    await drawn.unmount()
  }
  expect(problems.filter(line => line.includes("Desktop won't paint"))).toEqual([])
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

test('a jerk of the pane is counted and written down, a plain scroll is not', async ($, on) => {
  const clock = mock.clock(on)
  const held: Record<string, unknown> = {}
  engine(on, held)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const pass = async (offsets: number[]) => {
    for (const offset of offsets) {
      await clock.advance(20)
      await ui.redraw({ ...PANE.props, scroll: { offset, bodyRows: 30 } })
    }
    await clock.advance(6000)

    return (held['background-log'] as string[]).at(-1)
  }
  expect(await pass([2, 4, 6, 8, 10, 12])).toBe('scroll: 6 moves, 0 jerks')
  expect(await pass([14, 16, 13, 18, 20])).toBe('scroll: 5 moves, 1 jerks')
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
