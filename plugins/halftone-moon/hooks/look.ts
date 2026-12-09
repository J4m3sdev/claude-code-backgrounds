import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// Halftone Moon: a warm near-black ground, paper-white words and a pale moon-gold accent.

export const SCENE = 'halftone-moon'
export const SCENE_ALT = 'A large moon printed as a halftone of warm white dots on near-black, with dark seas and ringed craters, its lit side slowly swinging from full to crescent, among faint dotted stars'

const { theme, problems } = makeColors({
  label: 'Halftone Moon',
  only: 'dark',
  roles: { accent: '#D9CBA8', danger: '#e5534b', success: '#57ab5a', warning: '#d6a24a', pro: '#a98fd8' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0b0a09',
        'surface-1': '#131110',
        'surface-2': '#1b1916',
        'surface-3': '#23201c',
        'text-primary': '#F1EBDF',
        'text-secondary': '#cfc6b6',
        'text-muted': '#a39a8a',
      },
    },
  },
})

// What makeColors flagged. A line starting "Desktop won't paint" would stop the whole look.
export const PROBLEMS = problems

// Glass: a medium blur and a warm black fill at 58%, so the dots show softly through the sidebar and prompt box.
export const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE, glass: { blur: 12, tint: '#060504', opacity: 0.58 } },
}
