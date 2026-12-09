import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// ASCII Aurora: a cool near-black ground, pale green-white words and an aurora-green accent.

export const SCENE = 'ascii-aurora'
export const SCENE_ALT = 'Green and violet aurora curtains drawn in characters, rippling slowly over a dark mountain ridge under twinkling stars'

const { theme, problems } = makeColors({
  label: 'ASCII Aurora',
  only: 'dark',
  roles: { accent: '#5CE0A0', danger: '#e5534b', success: '#57ab5a', warning: '#d6a24a', pro: '#a98fd8' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#07090d',
        'surface-1': '#0d1117',
        'surface-2': '#131922',
        'surface-3': '#1a212c',
        'text-primary': '#E6F1EC',
        'text-secondary': '#bccbc5',
        'text-muted': '#8fa19a',
      },
    },
  },
})

// What makeColors flagged. A line starting "Desktop won't paint" would stop the whole look.
export const PROBLEMS = problems

// Glass: a medium blur and a dark blue-black fill at 60%, so the curtains glow softly through the sidebar and prompt box.
export const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE, glass: { blur: 14, tint: '#03060a', opacity: 0.6 } },
}
