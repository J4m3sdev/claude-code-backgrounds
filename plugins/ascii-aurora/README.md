# ascii-aurora

A background theme for the Claude desktop app: green and violet aurora curtains, drawn in characters, rippling over a dark mountain ridge.

## Install

```
/plugin install ascii-aurora --marketplace J4m3sdev/claude-code-backgrounds
```

## What it looks like

Three curtains of aurora hang across the sky. Each is brightest along its wavy lower edge, green there with a hint of pink right on the edge, turning teal and then violet as it fades upward. Vertical rays drift slowly sideways through them, the curtains sway and fold, and their brightness breathes over about a minute. Below them two ridges of dark mountains are drawn with `^` crests, the far ridge a shade lighter. Faint stars twinkle wherever the aurora is dim. The sidebar and prompt box sit behind glass (blur 14, `#03060a` at 60%). The accent is `#5CE0A0`. It is dark-only.

## How it's drawn

- `hooks/aurora.ts` is a GPU shader that draws the whole scene at 30 fps. The screen is a fixed grid of character cells (6 by 8 points). Each frame every cell works out what it shows (sky, curtain or mountain) and draws that character from a small 5x7 pixel font, so the characters stay sharp. Curtain brightness picks the character, from `.` through `:` and `|` to `I`, and sets its color's strength. Everything changes slowly, so no spot flickers.
- `hooks/still.js` is the same scene as a still SVG, made from the shader by `tools/still.mjs` at the repository's root. The app shows it on its own under Reduce Motion, on mobile, or when the graphics card can't keep up.
- `hooks/look.ts` holds the theme colors and the glass, and `hooks/register.tsx` sets them when a session starts and draws the backdrop. `hooks/make-colors.js` is the generated theme helper that turns a few anchor colors into a full palette.

## How to change it

- **Colors and glass:** edit `hooks/look.ts`.
- **The scene:** edit `hooks/aurora.ts`. The three `curtain(...)` calls set each curtain's height, sway, speed and color fade, the two ridges are `far` and `near`, and the character set is the `FONT` table.
- **Preview without the app:** from the repository's root, `node tools/render.mjs plugins/ascii-aurora out.png --time 60` draws one frame to a PNG, running the shader on the CPU.
- **The still scene:** after changing the shader, run `node tools/still.mjs plugins/ascii-aurora` from the repository's root to rebuild `hooks/still.js`. `tools/build.json` says which moment it captures.

Check your changes with `claude plugin validate --strict .` and `claude plugin test .` from this folder.

## How to turn it off

```
claude plugin disable ascii-aurora
```

or `claude plugin uninstall ascii-aurora` to remove it. In the desktop app: **+** next to the prompt box, then **Plugins**, and turn it off there. Only one background should be on at a time, because each one sets the app's theme.
