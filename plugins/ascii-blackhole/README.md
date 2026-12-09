# ascii-blackhole

A background theme for the Claude desktop app: a glowing disk of characters turning around a black hole.

## Install

```
/plugin install ascii-blackhole --marketplace J4m3sdev/claude-code-backgrounds
```

## What it looks like

A black hole sits right of the conversation (above it on a tall window). Its disk is drawn in characters, white-hot near the middle, amber further out and deep orange-red at the rim, and the side turning toward you is brighter. The inner disk turns faster than the outer disk, so its streaks slowly shear. The far side of the disk is bent up over the top of the black shadow, with a fainter band underneath, and a thin bright ring hugs the shadow's edge. The near side of the disk passes in front of the shadow. Dim stars drift slowly past, and near the hole their light bends, so they curve around it. The sidebar and prompt box sit behind glass (blur 12, `#000000` at 60%). The accent is `#FFB45A`. It is dark-only.

## How it's drawn

- `hooks/blackhole.ts` is a GPU shader that draws the whole scene at 30 fps. The screen is a fixed grid of character cells (6 by 8 points). Each frame every cell works out how bright the disk, the bent band and the ring are there and draws the matching character from a small 5x7 pixel font, from `.` to `@`, so the characters stay sharp. The disk turns with a period of about 30 seconds at its inner edge and much longer further out. Everything changes slowly, so no spot flickers.
- `hooks/still.js` is the same scene as a still SVG, made from the shader by `tools/still.mjs` at the repository's root. The app shows it on its own under Reduce Motion, on mobile, or when the graphics card can't keep up.
- `hooks/look.ts` holds the theme colors and the glass, and `hooks/register.tsx` sets them when a session starts and draws the backdrop. `hooks/make-colors.js` is the generated theme helper that turns a few anchor colors into a full palette.

## How to change it

- **Colors and glass:** edit `hooks/look.ts`.
- **The scene:** edit `hooks/blackhole.ts`. The hole's place and size are `hx`, `hy` and `rs`, the disk's tilt and reach are `ci`, `rin` and `rout`, its speed is `spin`, and the colors are the `heat` mix.
- **Preview without the app:** from the repository's root, `node tools/render.mjs plugins/ascii-blackhole out.png --time 60` draws one frame to a PNG, running the shader on the CPU.
- **The still scene:** after changing the shader, run `node tools/still.mjs plugins/ascii-blackhole` from the repository's root to rebuild `hooks/still.js`. `tools/build.json` says which moment it captures.

Check your changes with `claude plugin validate --strict .` and `claude plugin test .` from this folder.

## How to turn it off

```
claude plugin disable ascii-blackhole
```

or `claude plugin uninstall ascii-blackhole` to remove it. In the desktop app: **+** next to the prompt box, then **Plugins**, and turn it off there. Only one background should be on at a time, because each one sets the app's theme.
