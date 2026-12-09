# denham-ascii-backdrop

A background theme for the Claude desktop app: three slowly turning ASCII galaxies on black.

## Install

```
/plugin install denham-ascii-backdrop --marketplace J4m3sdev/claude-code-backgrounds
```

## What it looks like

A large barred spiral sits on the right, a small spiral at the lower left and an edge-on galaxy at the upper left. They are drawn in characters, in blue-white and violet, with a warm white core and pink and bright-blue star-forming knots along the arms. Around them are twinkling stars, six shooting stars and tiny distant galaxies. The colors are a near-black ground, bone-white text and a blue accent (`#7C9DFF`). The sidebar and prompt box sit behind light glass (blur 10, black at 55%). It is dark-only.

## How it's drawn

Two layers:

- `hooks/scene.js` is an SVG of the whole scene: galaxies, stars, shooting stars and CSS twinkles. It is the still fallback. It is shown on its own under Reduce Motion, on mobile, or when the graphics card can't keep up, and in those cases nothing turns.
- `hooks/spin.ts` is a GPU shader drawn on top at 30 fps. The screen is a fixed grid of character cells (6 by 8 points). Each cell inside a galaxy's tilted disk works out how bright the turning galaxy is there and draws the matching character from a small 5x7 pixel font, so the characters stay sharp and upright while the arms sweep round. The galaxies turn with periods of 360, 300 and 240 seconds. Outside the three disks the shader draws nothing, so the SVG's stars and shooting stars show through.

`hooks/register.tsx` sets the theme colors and glass when a session starts, and draws the backdrop. `hooks/make-colors.js` is the generated theme helper that turns a few anchor colors into a full palette.

## How to change it

- **Colors and glass:** edit `hooks/register.tsx`. The accent, status colors and surface and text anchors are in the `makeColors` call, and the glass (`blur`, `tint`, `opacity`) is in `LOOK`.
- **The still scene (stars, shooting stars, galaxy look):** `tools/make_galaxy3.py` writes the SVG and a matching `.ts` file. Run:

  ```
  SB=0.45 SS=0.45 python3 -I tools/make_galaxy3.py g3.svg
  ```

  then copy the `g3.ts` it writes to `hooks/scene.js`. `SB` and `SS` scale the big and small galaxies. The scene must stay under 131,072 characters.
- **The turning galaxies:** edit `hooks/spin.ts`. Galaxy positions, sizes, tilt, spin periods, colors and the character set are all in that one file.
- **Preview without the app:** `python3 tools/preview_shader.py out.ppm [time] [width] [height]` is a CPU copy of the galaxy part of the shader and writes a still image.

Check your changes with `claude plugin validate .` from this folder.

## How to turn it off

```
claude plugin disable denham-ascii-backdrop
```

or `claude plugin uninstall denham-ascii-backdrop` to remove it. In the desktop app: **+** next to the prompt box, then **Plugins**, and turn it off there. Only one background should be on at a time, because each one sets the app's theme.
