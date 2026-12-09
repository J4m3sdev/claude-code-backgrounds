import { expect, test } from 'claude-code/testing'

import { LOOK, PROBLEMS, SCENE } from './look'
import { STILL } from './still.js'

const BACKDROP = {
  plugin: 'ascii-blackhole',
  component: 'Backdrop',
  requestId: 'backdrop',
  props: { scene: SCENE, plugin: 'ascii-blackhole', glass: { blur: 32, opacity: 0.45 } },
} as const

test('a new session sets the scene, its glass and the colors', async ($, on) => {
  let asked: any
  on('theme.set', (_, e) => {
    asked = e
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(asked.backdrop).toEqual(LOOK.backdrop)
  expect(asked.backdrop.scene).toBe('ascii-blackhole')
  expect(asked.colors.label).toBe('ASCII Black Hole')
})

test('the desktop app would paint the colors', () => {
  expect(PROBLEMS.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
})

test('the backdrop is the shader over the still scene, on desktop and mobile', async $ => {
  expect(STILL.length).toBeLessThanOrEqual(131072)
  expect(STILL.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)

  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BACKDROP, surface })

    const shader = await ui.find({ type: 'Shader' })
    expect(String(shader?.props.module).endsWith('blackhole.ts')).toBe(true)
    expect(await ui.findAll({ type: 'Svg' })).toHaveLength(1)
    const picture = await ui.find({ type: 'Svg' })
    expect(picture?.props.source).toBe(STILL)
    await ui.unmount()
  }
})

test("another mod's scene is left alone", async $ => {
  const ui = await $.ui.mount({
    ...BACKDROP,
    props: { ...BACKDROP.props, scene: 'lagoon', plugin: 'someone-else' },
    surface: 'desktop',
  })

  expect(await ui.find({ type: 'Shader' })).toBeUndefined()
  await ui.unmount()
})
