import { expect, test } from 'claude-code/testing'

import { DOTS } from './dots-scene'
import { LOOK, PROBLEMS, SCENE } from './look'

const BACKDROP = {
  plugin: 'background',
  component: 'Backdrop',
  requestId: 'backdrop',
  props: { scene: SCENE, plugin: 'background', glass: { blur: 32, opacity: 0.45 } },
} as const

test('a new session sets the dot field scene, its glass and the colors', async ($, on) => {
  let asked: any
  on('theme.set', (_, e) => {
    asked = e
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('fs.write', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 0 }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(asked.backdrop).toEqual(LOOK.backdrop)
  expect(asked.backdrop.scene).toBe('dot-field')
  expect(asked.backdrop.glass.blur).toBeGreaterThan(0)
  expect(asked.colors.label).toBe('Dot Field')
})

test('the desktop app would paint the colors', () => {
  expect(PROBLEMS.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
})

test('the scene is one drawing alone, within the size the app takes, on desktop and mobile', async $ => {
  expect(DOTS.length).toBeLessThanOrEqual(131072)
  expect(DOTS.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)

  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BACKDROP, surface })

    expect(await ui.findAll({ type: 'Svg' })).toHaveLength(1)
    const picture = await ui.find({ type: 'Svg' })
    expect(picture?.props.source).toBe(DOTS)
    expect(String(picture?.props.alt)).toContain('dots')
    await ui.unmount()
  }
})

test("another mod's scene is left alone", async $ => {
  const ui = await $.ui.mount({
    ...BACKDROP,
    props: { ...BACKDROP.props, scene: 'lagoon', plugin: 'someone-else' },
    surface: 'desktop',
  })

  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})
