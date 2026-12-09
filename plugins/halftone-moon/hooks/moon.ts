// Halftone Moon, drawn on the GPU: a large moon printed as a halftone, a grid of round dots whose size is the
// brightness there, so bright ground is big dots and shadow is small ones. The light swings slowly round it,
// from full to a thin crescent on one side, back to full, then a crescent on the other, over about five
// minutes. It never goes fully dark: the shadowed part keeps a faint earthshine. Faint stars sit in the grid
// around it. Everything changes slowly, so nothing flashes.
import {
  PI, cos, floor, max, min, mix, picture, shader, sin, size, smoothstep, sqrt, step, time, unsigned, int, vec4,
} from 'claude-code/shader'

// One dot cell, in points.
const CELL = 7

// A 32-bit integer hash of a whole-number pair, 0 to 1.
const hash = (x: number, y: number): number => {
  const a = int(x) * 374761393 + int(y) * 668265263
  const b = (a ^ (a >>> 13)) * 1274126177
  return unsigned(b ^ (b >>> 16)) / 4294967296
}
const vnoise = (x: number, y: number): number => {
  const ix = floor(x)
  const iy = floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), ux), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy)
}

const frame = picture(p => {
  const W = size.x
  const H = size.y
  const ptx = p.uv.x * W
  const pty = (1 - p.uv.y) * H
  const col = floor(ptx / CELL)
  const row = floor(pty / CELL)
  // this pixel's offset from its cell's centre, in points
  const ox = ptx - (col + 0.5) * CELL
  const oy = pty - (row + 0.5) * CELL
  const t = time

  // the moon sits right of the words on a wide window, above them on a tall one
  const tall = step(W, H)
  const mx = mix(0.72 * W, 0.5 * W, tall)
  const my = mix(0.5 * H, 0.3 * H, tall)
  const R = mix(0.37 * H, 0.42 * W, tall)
  // the cell's centre on the moon's face, -1 to 1 across it (y down)
  const nx = ((col + 0.5) * CELL - mx) / R
  const ny = ((row + 0.5) * CELL - my) / R
  const rr = nx * nx + ny * ny

  let b = 0
  if (rr < 1) {
    const nz = sqrt(1 - rr)
    // the light swings from one side to the other and back over 300 seconds; at its widest the moon is a
    // thin crescent, never dark
    const phi = 2.55 * sin(t * 2 * PI / 300)
    const lit = nx * sin(phi) - 0.12 * ny + nz * cos(phi)
    const day = smoothstep(-0.04, 0.22, lit)

    // the dark seas: large soft patches
    const sea = 0.6 * vnoise(nx * 2.3 + 7, ny * 2.3 + 3) + 0.3 * vnoise(nx * 5.1 + 1, ny * 5.1 + 9) + 0.1 * vnoise(nx * 11, ny * 11)
    let albedo = 1 - 0.5 * smoothstep(0.4, 0.62, sea)

    // craters: a dark floor and a bright rim
    for (let i = 0; i < 14; i++) {
      const cx = hash(i, 11) * 1.5 - 0.75
      const cy = hash(i, 23) * 1.5 - 0.75
      const cr = 0.035 + 0.13 * hash(i, 37) * hash(i, 41)
      const dx = (nx - cx) / cr
      const dy = (ny - cy) / cr
      const d = sqrt(dx * dx + dy * dy)
      const rim = smoothstep(0.7, 1, d) * (1 - smoothstep(1, 1.3, d))
      albedo = albedo * (d < 0.85 ? 0.68 : 1) + 0.35 * rim * step(cx * cx + cy * cy, 0.9)
    }
    // the edge of the disk darkens a little
    const limb = 0.55 + 0.45 * nz
    b = min(1, albedo * limb * (0.07 + 0.93 * day * max(0, lit + 0.25) / 1.25))
  } else {
    // around the moon, a faint grid of tiny dots, and a few stars that slowly brighten and fade
    b = 0.012
    const h = hash(col, row)
    if (h < 0.012 && rr > 1.3) {
      b = (0.12 + 0.3 * hash(row, col)) * (0.5 + 0.5 * sin(t * 2 * PI / (5 + 6 * hash(col + 9, row)) + h * 900))
    }
  }

  // the dot: its area is the brightness, so its radius is the square root
  const rad = 0.58 * CELL * sqrt(b)
  const dist = sqrt(ox * ox + oy * oy)
  const ink = 1 - smoothstep(rad - 0.5, rad + 0.5, dist)
  const tone = 0.65 + 0.35 * b
  const gr = 0.03
  const gg = 0.028
  const gb = 0.026
  return vec4(gr + (0.95 * tone - gr) * ink, gg + (0.89 * tone - gg) * ink, gb + (0.77 * tone - gb) * ink, 1)
})

export default shader({ fps: 30, passes: [frame] })
