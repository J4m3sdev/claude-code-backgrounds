# ascii-ocean

A background theme for the Claude desktop app: a calm night sea of characters rolling under a low moon.

## Install

```
/plugin install ascii-ocean --marketplace J4m3sdev/claude-code-backgrounds
```

## What it looks like

A full moon hangs low on the right (centred on a tall window), drawn in round and dense characters with darker seas on its face and a soft halo around it. Stars twinkle slowly in the sky, fewer near the moon. Below a thin horizon line the sea rolls toward you in `~`, `-` and `.`, finer and calmer in the distance and broader up close. Under the moon a silver path of glints in `-`, `=` and `*` shimmers across the water, narrow at the horizon and widening toward you. The sidebar and prompt box sit behind glass (blur 14, `#030810` at 60%). The accent is `#86B6F0`. It is dark-only.

## How it's drawn

- `hooks/ocean.ts` is a GPU shader that draws the whole scene at 30 fps. The screen is a fixed grid of character cells (6 by 8 points). Each frame every cell works out whether it is sky, moon or sea, and for the sea how high the water is there, then draws the matching character from a small 5x7 pixel font, so the characters stay sharp. The swells pass any spot about once every four to seven seconds. Everything changes slowly, so no spot flickers.
- `hooks/still.js` is the same scene as a still SVG, made from the shader by `tools/still.mjs` at the repository's root. The app shows it on its own under Reduce Motion, on mobile, or when the graphics card can't keep up.
- `hooks/look.ts` holds the theme colors and the glass, and `hooks/register.tsx` sets them when a session starts and draws the backdrop. `hooks/make-colors.js` is the generated theme helper that turns a few anchor colors into a full palette.

## How to change it

- **Colors and glass:** edit `hooks/look.ts`.
- **The scene:** edit `hooks/ocean.ts`. The horizon is `yh`, the moon's place and size are `mx`, `my` and `mr`, the three swells are `ph1` to `ph3`, and the moon's path is `w` and `glint`.
- **Preview without the app:** from the repository's root, `node tools/render.mjs plugins/ascii-ocean out.png --time 60` draws one frame to a PNG, running the shader on the CPU.
- **The still scene:** after changing the shader, run `node tools/still.mjs plugins/ascii-ocean` from the repository's root to rebuild `hooks/still.js`. `tools/build.json` says which moment it captures.

Check your changes with `claude plugin validate --strict .` and `claude plugin test .` from this folder.

## How to turn it off

```
claude plugin disable ascii-ocean
```

or `claude plugin uninstall ascii-ocean` to remove it. In the desktop app: **+** next to the prompt box, then **Plugins**, and turn it off there. Only one background should be on at a time, because each one sets the app's theme.
