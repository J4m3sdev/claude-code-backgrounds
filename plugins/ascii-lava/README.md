# ascii-lava

A background theme for the Claude desktop app: soft blobs of lava, drawn in characters, rising and sinking like a lava lamp.

## Install

```
/plugin install ascii-lava --marketplace J4m3sdev/claude-code-backgrounds
```

## What it looks like

Eight blobs of lava drift slowly up and down across the window, swelling and shrinking a little as they go. When two come close they flow together into one shape and pull apart again later. Low down they are hot amber, and they cool to magenta as they rise. Each blob is drawn in denser characters toward its bright, paler core, from `=` and `*` at the edge to `o`, `O` and `@` inside, with a faint halo of `.` and `:` around it. A pool of lava with a rolling surface lies along the bottom, and blobs that sink into it join it. The ground is a deep plum that glows faintly around the lava. The sidebar and prompt box sit behind glass (blur 14, `#07030a` at 60%). The accent is `#FF6F91`. It is dark-only.

## How it's drawn

- `hooks/lava.ts` is a GPU shader that draws the whole scene at 30 fps. The screen is a fixed grid of character cells (6 by 8 points). Each frame every cell adds up how close it is to each blob and to the pool, and that sum picks the character from a small 5x7 pixel font, so the characters stay sharp and blobs that come near each other merge. Each blob takes 50 to 90 seconds to rise and fall. Everything changes slowly, so no spot flickers.
- `hooks/still.js` is the same scene as a still SVG, made from the shader by `tools/still.mjs` at the repository's root. The app shows it on its own under Reduce Motion, on mobile, or when the graphics card can't keep up.
- `hooks/look.ts` holds the theme colors and the glass, and `hooks/register.tsx` sets them when a session starts and draws the backdrop. `hooks/make-colors.js` is the generated theme helper that turns a few anchor colors into a full palette.

## How to change it

- **Colors and glass:** edit `hooks/look.ts`.
- **The scene:** edit `hooks/lava.ts`. The blobs are the loop: their spread across the window is `cx`, how far they rise and fall is the `0.34`, their periods are in `by` and `bx`, and their size is `r`. The pool is `depth`, and the colors are the `heat` and `core` mixes.
- **Preview without the app:** from the repository's root, `node tools/render.mjs plugins/ascii-lava out.png --time 60` draws one frame to a PNG, running the shader on the CPU.
- **The still scene:** after changing the shader, run `node tools/still.mjs plugins/ascii-lava` from the repository's root to rebuild `hooks/still.js`. `tools/build.json` says which moment it captures.

Check your changes with `claude plugin validate --strict .` and `claude plugin test .` from this folder.

## How to turn it off

```
claude plugin disable ascii-lava
```

or `claude plugin uninstall ascii-lava` to remove it. In the desktop app: **+** next to the prompt box, then **Plugins**, and turn it off there. Only one background should be on at a time, because each one sets the app's theme.
