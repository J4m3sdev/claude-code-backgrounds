import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// 0.10.0 (2026-11-16). James asked for an animated dot-matrix background ("can we do this bacground for claude
// code?"), then "no no purple just the black", then showed a reference: "THATS THE STYLE". So: a near-black screen
// of small square gray dots, dithered, with cloud-shaped dark voids where the dots thin out and vanish, drifting
// slowly from bottom-left to top-right, plus a faint lighter wave every 36 s. The picture is dots-scene.ts, made by
// tools/gen-dots.js. The forest (0.9.0) stays in forest-scene.ts and in
// ~/.claude/backups/coast-background-switch-20261114/background-0.9.0.
// 0.11.0 (2026-11-17). James: "can we make it smoother you think?". Same look, drawn a cheaper way (the dither is
// built ahead of time and the voids move one dot at a time), so it now changes 8 times a second instead of 2 for
// about the same work.
// 0.12.0 (2026-11-17). James: "i dont mind my mac ork harder i just want it as smooth as possible". The voids now
// glide continuously (no steps): the dots and dither patterns stay fixed on the grid and only the voids' clipped
// outlines move, so a passing edge eats into a dot gradually. The app redraws it as often as the screen allows.
// 0.13.0 (2026-11-17). James: "a lot better but maybe zoom out no?". Everything a third smaller (dots 4 units apart
// instead of 6), with 16 smaller voids spread evenly across the window.
// 0.14.0 (2026-11-17), inverted, from James's written brief: near-black with tiny faint dots at rest; where the waves
// are strong the dots grow and brighten through a gray ramp to white, fading out gradually (smoothstep); flowing
// braided bands and ring-like ripples instead of round islands; about a quarter of the window lit; a slow drift from
// bottom-left to top-right with each strand swelling and fading on a 10 to 16 s cycle. Glass: blur 36 and a
// near-black fill at 85%; the app draws the panel border from the theme as white at 10%, about #29292B on that fill.
// 0.15.0 (2026-11-17). James: "you need to think like looking strait up at the clouds". Same dots, ramp and glass;
// the waves became clouds as seen lying on your back: soft heaps with scalloped, cauliflower edges, grey rims and
// white middles, in three layers (far: small, faint, slow; near: big, bright, faster) drifting from bottom-left to
// top-right, each slowly churning and changing shape. The dots stay fixed on the grid while the clouds pass over.
// 0.16.0 (2026-11-17). James: "can we upgrade the background", after adding the frontend-design skill. Same clouds,
// now printed as a true halftone: each dot sizes and brightens itself smoothly to the cloud above it, so the light
// fades evenly from rim to core instead of the seven stepped gray bands of 0.15.0. Pure black between the dots. The
// motion is CSS, so it stops when the Mac's Reduce Motion setting is on. About the same drawing work as 0.15.0.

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
