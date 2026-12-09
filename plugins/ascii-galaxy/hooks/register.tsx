import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE } from './scene.js'

// ASCII Galaxy: black ground, bone-white words, a galaxy-blue accent.
const { theme, problems } = makeColors({
  label: 'ASCII Galaxy',
  only: 'dark',
  roles: { accent: '#7C9DFF', danger: '#d9534a', success: '#7fa868', warning: '#d6a24a', pro: '#b08fd0' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0908',
        'surface-1': '#13110f',
        'surface-2': '#1a1714',
        'surface-3': '#211d19',
        'text-primary': '#EDE6D6',
        'text-secondary': '#cfc6b4',
        'text-muted': '#a99f8c',
      },
    },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'ascii-galaxy', glass: { blur: 10, tint: '#000000', opacity: 0.55 } },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    const set = await $.theme.set(LOOK)

    if (!set.isDrawn) {
      $.ui.status(set.reason)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)
    // The galaxies turn on the GPU (spin.ts); the Svg underneath is the finished still scene.
    return <Shader module="./spin.ts"><Svg source={SCENE} alt="Slowly turning ASCII galaxies in blue-white and violet, twinkling stars and shooting stars" isInteractive /></Shader>
  })
}
