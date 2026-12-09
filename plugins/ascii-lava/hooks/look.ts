import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// ASCII Lava: a deep plum ground, blush-white words and a warm pink accent.

export const SCENE = 'ascii-lava'
export const SCENE_ALT = 'Soft blobs of lava drawn in characters, rising and sinking slowly like a lava lamp, amber near the bottom and magenta near the top, merging and pulling apart over a deep plum ground'

const { theme, problems } = makeColors({
  label: 'ASCII Lava',
  only: 'dark',
  roles: { accent: '#FF6F91', danger: '#e5534b', success: '#57ab5a', warning: '#d6a24a', pro: '#a98fd8' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0c070b',
        'surface-1': '#140c12',
        'surface-2': '#1c1219',
        'surface-3': '#251821',
        'text-primary': '#F5E6EC',
        'text-secondary': '#d4c0c9',
        'text-muted': '#a9939d',
      },
    },
  },
})

// What makeColors flagged. A line starting "Desktop won't paint" would stop the whole look.
export const PROBLEMS = problems

// Glass: a medium blur and a plum-black fill at 60%, so the lava glows softly through the sidebar and prompt box.
export const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE, glass: { blur: 14, tint: '#07030a', opacity: 0.6 } },
}
