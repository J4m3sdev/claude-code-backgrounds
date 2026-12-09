# halftone-moon

A background theme for the Claude desktop app: a large moon printed as a halftone of dots, slowly changing phase.

## Install

```
/plugin install halftone-moon --marketplace J4m3sdev/claude-code-backgrounds
```

## What it looks like

A large moon sits right of the conversation (above it on a tall window), printed like a newspaper photo: a grid of warm white dots on near-black, big dots where it is bright and small ones in shadow. You can see its dark seas and ringed craters. The light swings slowly around it, from full to a thin crescent on one side, back to full, then a crescent on the other, over five minutes. The shadowed part never goes fully dark: it keeps a faint earthshine of tiny dots. Around it a faint grid of specks holds a few stars that slowly brighten and fade. The sidebar and prompt box sit behind glass (blur 12, `#060504` at 58%). The accent is `#D9CBA8`. It is dark-only.

## How it's drawn

- `hooks/moon.ts` is a GPU shader that draws the whole scene at 30 fps. The screen is a fixed grid of dot cells (7 by 7 points). Each frame every cell works out how bright the moon is at its centre, from the light's angle, the seas and the craters, and draws one round dot whose area matches that brightness, with smooth edges. Everything changes slowly, so no spot flickers.
- `hooks/still.js` is the same scene as a still SVG, made from the shader by `tools/still.mjs` at the repository's root. The app shows it on its own under Reduce Motion, on mobile, or when the graphics card can't keep up.
- `hooks/look.ts` holds the theme colors and the glass, and `hooks/register.tsx` sets them when a session starts and draws the backdrop. `hooks/make-colors.js` is the generated theme helper that turns a few anchor colors into a full palette.

## How to change it

- **Colors and glass:** edit `hooks/look.ts`.
- **The scene:** edit `hooks/moon.ts`. The moon's place and size are `mx`, `my` and `R`, the light's swing is `phi` (its period is the 300), the seas are `sea`, the craters are the loop, and the dot color is in the last line.
- **Preview without the app:** from the repository's root, `node tools/render.mjs plugins/halftone-moon out.png --time 60` draws one frame to a PNG, running the shader on the CPU.
- **The still scene:** after changing the shader, run `node tools/still.mjs plugins/halftone-moon` from the repository's root to rebuild `hooks/still.js`. `tools/build.json` says which moment it captures.

Check your changes with `claude plugin validate --strict .` and `claude plugin test .` from this folder.

## How to turn it off

```
claude plugin disable halftone-moon
```

or `claude plugin uninstall halftone-moon` to remove it. In the desktop app: **+** next to the prompt box, then **Plugins**, and turn it off there. Only one background should be on at a time, because each one sets the app's theme.
