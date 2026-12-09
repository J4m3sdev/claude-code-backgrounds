import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// The look for this background: a near-black screen of small dots on a fixed grid, printed like a halftone.
// Soft clouds drift over the dots from bottom-left to top-right in three layers (far clouds small and gray, near
// ones larger and brighter). Under a cloud each dot grows and brightens smoothly toward white, fading evenly from the
// cloud's rim to its core, with pure black between the dots. The picture itself is the SVG in dots-scene.ts, built by
// tools/gen-dots.js; its motion is CSS, so it stops when the system's Reduce Motion setting is on. This file sets
// the scene id, the app colors (dark only) and the frosted glass over the sidebar and prompt box.
// An older forest scene is kept in forest-scene.ts and is not used by default.

export const SCENE = 'dot-field'
export const SCENE_ALT = 'A black field of tiny dots, printed like a halftone, where soft drifting clouds make the dots grow and brighten to white'

const { theme, problems } = makeColors({
  label: 'Dot Field',
  only: 'dark',
  roles: { accent: '#d4d4d8', danger: '#ef4444', success: '#22c55e', warning: '#f59e0b', pro: '#a1a1aa' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0a0a',
        'surface-1': '#111113',
        'surface-2': '#18181b',
        'surface-3': '#1f1f23',
        'text-primary': '#f4f4f5',
        'text-secondary': '#b4b4bb',
        'text-muted': '#8f8f98',
      },
    },
  },
})

// What makeColors flagged. A line starting "Desktop won't paint" would stop the whole look; the others are small
// contrast notes that still paint. These colors have none.
export const PROBLEMS = problems

// Frosted glass: a strong blur (36 points) and a near-black fill at 85%, so the lit dots show through the sidebar and
// the prompt box only as a soft white glow while the words stay easy to read.
export const LOOK: ThemeSetArgs = {
  backdrop: { scene: SCENE, glass: { blur: 36, tint: '#0b0b0c', opacity: 0.85 } },
  colors: theme,
}
