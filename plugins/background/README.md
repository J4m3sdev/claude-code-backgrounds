# background

A background theme for the Claude desktop app: a black field of tiny halftone dots lit by drifting clouds.

## Install

```
/plugin install background --marketplace J4m3sdev/claude-code-backgrounds
```

## What it looks like

A near-black screen covered in a fixed grid of tiny dots. Soft clouds drift slowly from bottom-left to top-right in three layers (far clouds small and gray, near ones big and white). Where a cloud passes, the dots grow and brighten to white, fading smoothly from the cloud's rim to its core, and between the dots it stays pure black. About a fifth to a third of the window is lit at any time. The sidebar and prompt box sit behind frosted glass (blur 36, near-black at 85%), and the app colors are plain black and zinc gray. It is dark-only.

## How it's drawn

- `hooks/dots-scene.ts` holds one SVG, drawn alone so the app can play its motion. Each cloud is a density field cut into nested outlines (rim, body, core, peak). Each outline is a flat gray, feathered into the level below by wide see-through strokes, which makes a smooth brightness field.
- A fixed dot screen (a full-screen pattern with `mix-blend-mode: multiply`) multiplies that field, and one gray rect with `mix-blend-mode: color-burn` turns the result into dots. Every dot's size and brightness follow the cloud continuously, and the dots themselves never move.
- Motion is CSS inside `@media (prefers-reduced-motion: no-preference)`, so it stops when the system's Reduce Motion setting is on. The layers drift, each cloud slowly turns and swells, and each outline shifts and swells on its own 10 to 17 second cycle. The drift loops seamlessly.
- `hooks/look.ts` sets the colors and glass. `hooks/register.tsx` applies them when a session starts and draws the backdrop. `hooks/make-colors.js` is the generated theme helper that turns a few anchor colors into a full palette. On each new session the plugin also writes a small `status.json` in its folder noting whether the app drew the look; it is git-ignored.
- `hooks/forest-scene.ts` is an older scene, an aurora over a forest lake with twinkling stars and fireflies. It is kept for reference and is not used by default.

## How to change it

- **Colors and glass:** edit `hooks/look.ts` (the `makeColors` call for colors, `LOOK` for glass blur, tint and opacity).
- **The dots and clouds:** edit `tools/gen-dots.js`, then rebuild the scene from this folder:

  ```
  node tools/write-dots-scene.js
  ```

  That rewrites `hooks/dots-scene.ts`. `node tools/gen-dots.js out.svg` writes the SVG on its own, and `--still` freezes every animation. The scene must stay under 131,072 characters.
- **Check a scene:** `node tools/check.js scene.svg` is a port of the app's backdrop checker. It prints a JSON report and exits 0 only when the scene passes; a scene that fails is shown still.
- **The forest scene:** edit `tools/gen.js` and run `node tools/write-scene.js` to rebuild `hooks/forest-scene.ts`. To show it instead of the dots, import `FOREST` instead of `DOTS` in `hooks/register.tsx` and update `hooks/background.test.tsx` to match.
- **Tests:** `claude plugin test` runs `hooks/background.test.tsx`. Validate with `claude plugin validate .`.

## How to turn it off

```
claude plugin disable background
```

or `claude plugin uninstall background` to remove it. In the desktop app: **+** next to the prompt box, then **Plugins**, and turn it off there. Only one background should be on at a time, because each one sets the app's theme.
