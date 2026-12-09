import type { Register } from 'claude-code'

import { LOOK, PROBLEMS, SCENE, SCENE_ALT } from './look'
import { STILL } from './still.js'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = PROBLEMS.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    await $.theme.set(LOOK)

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    const isMine =
      e.props.scene === SCENE &&
      (e.props.plugin === $.plugin.name || e.props.plugin.startsWith(`${$.plugin.name}@`))

    if (!isMine || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)

    // The scene moves on the GPU (blackhole.ts). The Svg is the same scene, still, for when shaders don't play.
    return <Shader module="./blackhole.ts"><Svg source={STILL} alt={SCENE_ALT} /></Shader>
  })
}
