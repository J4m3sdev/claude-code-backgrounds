import type { Register } from 'claude-code'

import { DOTS } from './dots-scene'
import { LOOK, PROBLEMS, SCENE, SCENE_ALT } from './look'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = PROBLEMS.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    const set = await $.theme.set(LOOK)

    // A small note of whether the app drew it, for checking the mod works.
    const at = await $.clock.now()
    await $.fs.write(`${$.plugin.root}/status.json`, `${JSON.stringify({ ...set, at }, null, 2)}\n`)

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    const isMine =
      e.props.scene === SCENE &&
      (e.props.plugin === $.plugin.name || e.props.plugin.startsWith(`${$.plugin.name}@`))

    if (!isMine || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    // One drawing alone: the app plays a scene's motion only when the backdrop is a single Svg that passes
    // its own check; anything else it shows still.
    return <Svg source={DOTS} alt={SCENE_ALT} />
  })
}
