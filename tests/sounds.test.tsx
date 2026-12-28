import { expect, mock, test } from 'claude-code/testing'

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
      on('session.start', (_, e) => ({ cwd: e.cwd }))
      await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
      expect(out.join(' ')).toBe('')
    })
  }
}
