import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// ASCII Ocean: a deep blue-black ground, cool white words and a moonlit-blue accent.

export const SCENE = 'ascii-ocean'
export const SCENE_ALT = 'A calm night sea drawn in tildes and dashes, rolling under a low full moon that lays a shimmering silver path across the water, with stars above'

const { theme, problems } = makeColors({
  label: 'ASCII Ocean',
  only: 'dark',
  roles: { accent: '#86B6F0', danger: '#e5534b', success: '#57ab5a', warning: '#d6a24a', pro: '#a98fd8' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#06090f',
        'surface-1': '#0c1119',
        'surface-2': '#121925',
        'surface-3': '#192232',
        'text-primary': '#E4ECF6',
        'text-secondary': '#b9c6d6',
        'text-muted': '#8a9bb0',
      },
    },
  },
})

// What makeColors flagged. A line starting "Desktop won't paint" would stop the whole look.
export const PROBLEMS = problems

// Glass: a medium blur and a dark blue fill at 60%, so the sea shows softly through the sidebar and prompt box.
export const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE, glass: { blur: 14, tint: '#030810', opacity: 0.6 } },
}
