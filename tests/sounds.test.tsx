import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { PARTS } from '../hooks/pieces'

for (const look of ['waterfall', 'castle', 'signal', 'noir', 'eternal', 'pixel-night', 'midnight', 'train', 'deep', 'cruiser']) {
  for (const sound of ['nature', 'music']) {
    test(`${look} ${sound}`, async ($, on) => {
      mock.clock(on)
      const held: Record<string, unknown> = { look, sound }
      const out: string[] = []
      on('ui.log', (_, e) => { out.push(JSON.stringify(e)); return { value: undefined } as never })
      on('store.get', (_, e) => ({ value: held[e.key] }))
      on('store.set', () => ({ value: undefined }) as never)
      on('command.register', () => ({ value: { command: 'space' } }))
      on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1, percent: 10 }, rateLimits: [] } }) as never)
      on('theme.set', () => ({ value: { isDrawn: true, requestId: 'x' } }))
      on('audio.play', () => ({ value: undefined }) as never)
      on('session.start', (_, e) => ({ cwd: e.cwd }))
      await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
      expect(out.join(' ')).toBe('')
    })
  }
}

const stage = (on: On, held: Record<string, unknown>, platform: string) => {
  const heard: { asset: string; gain: number; signal?: AbortSignal }[] = []
  const themes: string[] = []
  on('ui.log', () => ({ value: undefined }) as never)
  on('ui.toast', () => ({ value: undefined }) as never)
  on('store.get', (_, e) => ({ value: held[e.key] }))
  on('store.set', () => ({ value: undefined }) as never)
  on('command.register', () => ({ value: { command: 'lofi' } }))
  on('session.id', () => ({ value: 'chat' }) as never)
  on('session.info', () => ({ value: { platform } }) as never)
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1, percent: 10 }, rateLimits: [] } }) as never)
  on('theme.set', (_, e) => {
    themes.push(JSON.stringify(e.sound ?? ''))

    return { value: { isDrawn: true, requestId: 'x' } }
  })
  on('audio.play', async (_, e, next) => {
    const { signal } = next
    heard.push({ asset: String(e.clip.asset), gain: e.gain ?? 1, signal })
    await new Promise<void>(done => (e.shouldLoop ? signal.addEventListener('abort', () => done()) : done()))

    return { value: undefined } as never
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  return { heard, themes }
}

const PANE = {
  plugin: 'lofi-space', component: 'Pane', requestId: 'lofi-space', surface: 'desktop',
  props: { title: 'Lofi Space', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const
const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

test('Signal plays the recording piece by piece, says its name, and falls silent with another theme', async ($, on) => {
  const clock = mock.clock(on)
  const { heard, themes } = stage(on, { look: 'signal', place: 'room', station: 2, sound: 'music', settings: { language: 'uk', volume: 3 } }, 'windows')
  await $.session.start(START)
  await clock.advance(10)
  const aloud = () => heard.filter(one => one.gain > 0).map(one => one.asset)
  const alive = () => heard.filter(one => one.gain > 0 && one.asset !== 'sounds/tune.wav' && one.signal?.aborted === false).map(one => one.asset)
  expect(aloud()).toEqual(['sounds/raindrop-1.wav'])
  // Під записом у теми лише короткі сигнали, жодного шуму.
  expect(/ambience|white|pink|crackle/.test(themes[themes.length - 1]!)).toBe(false)
  const parts = PARTS['raindrop']!
  await clock.advance(parts[0]! * 1000 - 5000)
  expect(heard[1]).toMatchObject({ asset: 'sounds/raindrop-2.wav', gain: 0 })
  await clock.advance(5100)
  expect(aloud()).toEqual(['sounds/raindrop-1.wav', 'sounds/raindrop-2.wav'])
  await clock.advance(1500)
  expect(alive()).toEqual(['sounds/raindrop-2.wav'])
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Text', text: /Грає: Шопен/ })) === undefined).toBe(false)
  await ui.press({ key: 'volume-5' })
  await clock.advance(20)
  expect(alive()).toEqual(['sounds/raindrop-2.wav'])
  expect(heard[heard.length - 1]!.gain).toBe(2.1)
  await ui.press({ key: 'station-2' })
  await clock.advance(310)
  expect(aloud()[aloud().length - 1]).toBe('sounds/tune.wav')
  await clock.advance(600)
  expect(alive()).toEqual(['sounds/gymnopedie-1.wav'])
  // Інше місце музики не чіпає.
  const before = heard.length
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'place-post' })
  await clock.advance(600)
  expect(heard.length).toBe(before)
  expect(alive()).toEqual(['sounds/gymnopedie-1.wav'])
  await ui.press({ key: 'look-castle' })
  expect(alive()).toEqual([])
  await clock.advance(120_000)
  expect(alive()).toEqual([])
  await ui.unmount()
})

test('after the last part another piece follows', async ($, on) => {
  const clock = mock.clock(on)
  const { heard } = stage(on, { look: 'signal', place: 'post', station: 1, sound: 'music' }, 'windows')
  await $.session.start(START)

  for (const long of PARTS['gymnopedie']!) {
    await clock.advance(long * 1000)
  }
  await clock.advance(5100)
  expect(heard.filter(one => one.gain > 0).map(one => one.asset).slice(-1)).toEqual(['sounds/raindrop-1.wav'])
})

test('a Mac keeps the computed music: there the app would play every open chat at once', async ($, on) => {
  const clock = mock.clock(on)
  const { heard, themes } = stage(on, { look: 'signal', place: 'post', sound: 'music' }, 'macos')
  await $.session.start(START)
  await clock.advance(1000)
  expect(heard).toEqual([])
  expect(themes[0]!.includes('ambience')).toBe(true)
  expect(/white|pink|crackle/.test(themes[0]!)).toBe(false)
})
