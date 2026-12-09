# claude-code-backgrounds

A Claude Code plugin marketplace of animated background themes for the Claude desktop app. Each background is one plugin, and you can install any of them with one line.

## The backgrounds

| Plugin | What it looks like |
| --- | --- |
| `ascii-galaxy` | Three slowly turning ASCII galaxies in blue-white and violet on black: a large barred spiral on the right, a small spiral at the lower left and an edge-on galaxy at the upper left. Twinkling stars, shooting stars and tiny distant galaxies fill the sky, and the accent color is blue (`#7C9DFF`). |
| `background` | A black field of tiny dots, printed like a halftone. Soft clouds drift across it and make the dots grow and brighten to white. The sidebar and prompt box sit behind frosted glass, and the app colors are plain black and zinc gray. |
| `ascii-aurora` | Green and violet aurora curtains, drawn in characters, ripple slowly over two dark mountain ridges under twinkling stars. The accent is aurora green (`#5CE0A0`). |
| `ascii-blackhole` | A glowing disk of amber characters turns around a black hole, its far side bent up over the shadow, with a thin ring of light and dim stars curving past. The accent is amber (`#FFB45A`). |
| `ascii-ocean` | A calm night sea of `~` and `-` rolls toward you under a low moon, which lays a shimmering silver path of glints across the water. The accent is moonlit blue (`#86B6F0`). |
| `halftone-moon` | A large moon printed as a halftone of warm white dots, with dark seas and craters, slowly passing from full to crescent and back over five minutes. The accent is pale gold (`#D9CBA8`). |
| `ascii-lava` | Soft blobs of lava, drawn in characters, rise, sink and merge like a lava lamp, amber where hot and magenta where cool, on deep plum. The accent is warm pink (`#FF6F91`). |

All of them are dark-only. Each plugin has its own README with how it is drawn and how to change it:
[`plugins/ascii-galaxy`](plugins/ascii-galaxy/README.md), [`plugins/background`](plugins/background/README.md), [`plugins/ascii-aurora`](plugins/ascii-aurora/README.md), [`plugins/ascii-blackhole`](plugins/ascii-blackhole/README.md), [`plugins/ascii-ocean`](plugins/ascii-ocean/README.md), [`plugins/halftone-moon`](plugins/halftone-moon/README.md) and [`plugins/ascii-lava`](plugins/ascii-lava/README.md).

### Screenshots

> Screenshots of `ascii-galaxy` and `background` are coming; placeholders below. The others are frames drawn from each background's own shader code.

**ascii-galaxy**

<!-- TODO: add screenshot, e.g. ![ascii-galaxy](docs/screenshots/ascii-galaxy.png) -->
_Screenshot placeholder: ascii-galaxy_

**background**

<!-- TODO: add screenshot, e.g. ![background](docs/screenshots/background.png) -->
_Screenshot placeholder: background_

**ascii-aurora**

![ascii-aurora](docs/screenshots/ascii-aurora.png)

**ascii-blackhole**

![ascii-blackhole](docs/screenshots/ascii-blackhole.png)

**ascii-ocean**

![ascii-ocean](docs/screenshots/ascii-ocean.png)

**halftone-moon**

![halftone-moon](docs/screenshots/halftone-moon.png)

**ascii-lava**

![ascii-lava](docs/screenshots/ascii-lava.png)

## Install

In a terminal:

```
/plugin install <name> --marketplace J4m3sdev/claude-code-backgrounds
```

For example:

```
/plugin install ascii-galaxy --marketplace J4m3sdev/claude-code-backgrounds
/plugin install background --marketplace J4m3sdev/claude-code-backgrounds
/plugin install ascii-aurora --marketplace J4m3sdev/claude-code-backgrounds
/plugin install ascii-blackhole --marketplace J4m3sdev/claude-code-backgrounds
/plugin install ascii-ocean --marketplace J4m3sdev/claude-code-backgrounds
/plugin install halftone-moon --marketplace J4m3sdev/claude-code-backgrounds
/plugin install ascii-lava --marketplace J4m3sdev/claude-code-backgrounds
```

In the desktop app: click **+** next to the prompt box, choose **Plugins**, choose **Add marketplace**, enter `J4m3sdev/claude-code-backgrounds`, then choose **Add plugin** for the background you want.

## Use one background at a time

Each background sets the app's theme (its colors, glass and backdrop). If two are on, they fight over the theme and one overrides the other, so keep only one on at a time. Before you switch, turn the current one off.

## Turn a background off

In a terminal:

```
claude plugin disable <name>
```

Or remove it completely:

```
claude plugin uninstall <name>
```

In the desktop app: **+** next to the prompt box, **Plugins**, then turn the plugin off or remove it. Your normal theme comes back the next time a session starts.

To see what is installed, run `claude plugin list`.

## Repository layout

```
.claude-plugin/marketplace.json   the marketplace listing
plugins/<name>/                   one folder per background
  .claude-plugin/plugin.json      plugin manifest
  hooks/                          the code the app loads (colors, scene, shader)
  tools/                          scripts that rebuild the pictures
  README.md                       what it looks like, how it's drawn, how to change it, how to turn it off
tools/                            shared scripts: preview a background's shader as a PNG, rebuild its still scene
docs/screenshots/                 one picture of each background
```

## License

MIT. See [LICENSE](LICENSE). Copyright (c) 2026 J4m3sdev.
