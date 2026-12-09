import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// ASCII Black Hole: a warm near-black ground, parchment-white words and an amber accent.

export const SCENE = 'ascii-blackhole'
export const SCENE_ALT = 'A glowing disk of amber characters turning around a black hole, its far side bent over the dark shadow, ringed by a thin line of light, with dim stars drifting past'

const { theme, problems } = makeColors({
  label: 'ASCII Black Hole',
  only: 'dark',
  roles: { accent: '#FFB45A', danger: '#e5534b', success: '#57ab5a', warning: '#d6a24a', pro: '#a98fd8' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0806',
        'surface-1': '#12100c',
        'surface-2': '#1a1611',
        'surface-3': '#221d16',
        'text-primary': '#F3E9DA',
        'text-secondary': '#d1c4b0',
        'text-muted': '#a69883',
      },
    },
  },
})

// What makeColors flagged. A line starting "Desktop won't paint" would stop the whole look.
export const PROBLEMS = problems

// Glass: a medium blur and black at 60%, so the disk glows softly through the sidebar and prompt box.
export const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE, glass: { blur: 12, tint: '#000000', opacity: 0.6 } },
}
