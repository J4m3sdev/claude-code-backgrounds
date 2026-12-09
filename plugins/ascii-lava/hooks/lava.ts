// ASCII Lava, drawn on the GPU: soft blobs of lava, drawn in characters, rise and sink slowly like a lava
// lamp, merging when they meet and pulling apart again. They are amber where they are low and hot, magenta
// where they have risen and cooled, with a dense bright core. A pool of lava lies along the bottom. The screen
// is a fixed grid of character cells; each frame every cell works out how deep inside the lava it is and
// draws that character from a small 5x7 pixel font. The blobs take 50 to 90 seconds to rise and fall, so
// nothing flashes.
import {
  PI, floor, int, max, min, mix, picture, shader, sin, size, smoothstep, table, time, unsigned, vec4,
} from 'claude-code/shader'

// One character cell, in points: a 5 by 7 glyph with a gap after it.
const CELLW = 6
const CELLH = 8

// Glyphs, thin to dense: space . : = * o O @  (7 rows of 5 bits each)
const FONT = table([
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 12, 12,
  0, 12, 12, 0, 12, 12, 0,
  0, 0, 31, 0, 31, 0, 0,
  0, 4, 21, 14, 21, 4, 0,
  0, 0, 14, 17, 17, 17, 14,
  14, 17, 17, 17, 17, 17, 14,
  14, 17, 23, 21, 23, 16, 14,
], 'int')

// One blob's share of the lava field at (X, y). Its settings, each 0 to 1: k0 its place across the window,
// k1 and k2 its sideways and up-and-down periods, k3 and k4 the starting points of both, k5 its size, and
// k6 and k7 how fast and from where it swells. Its share is 2 at its centre, 1 at its surface and 0 at a
// little over twice its radius, so blobs that come near each other merge.
const lump = (X: number, y: number, t: number, A: number, i: number,
  k0: number, k1: number, k2: number, k3: number, k4: number, k5: number, k6: number, k7: number): number => {
  const TAU = 2 * PI
  const cx = A * (0.06 + 0.88 * (i + 0.5) / 8 + 0.06 * (k0 - 0.5))
  const bx = cx + 0.07 * sin(TAU * t / (70 + 40 * k1) + TAU * k3)
  const by = 0.52 + 0.34 * sin(TAU * t / (50 + 40 * k2) + TAU * k4)
  const r = (0.05 + 0.045 * k5) * (1 + 0.12 * sin(TAU * t / (23 + 11 * k6) + TAU * k7))
  const dx = X - bx
  const dy = (y - by) * 0.85
  const q = min(1, (dx * dx + dy * dy) / (4.84 * r * r))
  return 2 * (1 - q) * (1 - q) * (1 - q)
}

const frame = picture(p => {
  const W = size.x
  const H = size.y
  const A = W / H
  const ptx = p.uv.x * W
  const pty = (1 - p.uv.y) * H
  const col = floor(ptx / CELLW)
  const row = floor(pty / CELLH)
  // the cell's centre: X across and y down, both in window heights
  const X = (col + 0.5) * CELLW / H
  const y = (row + 0.5) * CELLH / H
  const t = time

  // the lava field: eight blobs and the pool
  let F = lump(X, y, t, A, 0, 0.768, 0.537, 0.548, 0.37, 0.183, 0.097, 0.616, 0.759)
    + lump(X, y, t, A, 1, 0.664, 0.883, 0.351, 0.239, 0.066, 0.704, 0.789, 0.89)
    + lump(X, y, t, A, 2, 0.979, 0.624, 0.94, 0.063, 0.061, 0.683, 0.4, 0.793)
    + lump(X, y, t, A, 3, 0.855, 0.415, 0.1, 0.125, 0.095, 0.075, 0.061, 0.544)
    + lump(X, y, t, A, 4, 0.887, 0.254, 0.418, 0.249, 0.239, 0.196, 0.171, 0.442)
    + lump(X, y, t, A, 5, 0.442, 0.117, 0.93, 0.203, 0.965, 0.944, 0.925, 0.263)
    + lump(X, y, t, A, 6, 0.095, 0.71, 0.531, 0.811, 0.106, 0.516, 0.953, 0.231)
    + lump(X, y, t, A, 7, 0.272, 0.587, 0.622, 0.039, 0.711, 0.461, 0.26, 0.986)
  // the pool along the bottom, its surface rolling slowly
  const depth = 0.055 + 0.018 * sin(X * 4.1 + t * 0.07) + 0.01 * sin(X * 9.3 - t * 0.05)
  const pq = min(1, ((1.03 - y) * (1.03 - y)) / (4.84 * depth * depth))
  F = F + 2 * (1 - pq) * (1 - pq) * (1 - pq)

  // hot amber low down, cooling to magenta as it rises; the core is paler and brighter
  const heat = smoothstep(0.1, 0.95, y)
  let cr = mix(0.96, 1, heat)
  let cg = mix(0.26, 0.56, heat)
  let cb = mix(0.62, 0.16, heat)
  const core = smoothstep(1.7, 2.6, F)
  cr = mix(cr, 1, core * 0.6)
  cg = mix(cg, 0.88, core * 0.6)
  cb = mix(cb, 0.72, core * 0.6)
  const lum = 0.22 + 0.8 * smoothstep(0.6, 1.9, F)

  // outside the surface a faint halo of dots, inside denser characters toward the core
  const glyph = F < 0.6 ? 0 : F < 0.82 ? 1 : F < 1 ? 2 : F < 1.12 ? 3 : F < 1.3 ? 4 : F < 1.55 ? 5 : F < 1.85 ? 6 : 7

  // the ground: deep plum, warmer at the bottom, with a soft glow around the lava
  const yP = pty / H
  const glow = 0.075 * smoothstep(0.1, 1.1, F)
  const br = mix(0.03, 0.06, yP) + glow * cr
  const bg = mix(0.008, 0.016, yP) + glow * cg * 0.6
  const bb = mix(0.035, 0.035, yP) + glow * cb * 0.7

  const lx = floor(ptx - col * CELLW)
  const ly = floor(pty - row * CELLH)
  const bits = FONT.at(glyph * 7 + min(6, ly))
  const lit = lx < 5 && ly < 7 ? unsigned((bits >> int(4 - lx)) & 1) : 0
  return vec4(br + cr * lum * lit, bg + cg * lum * lit, bb + cb * lum * lit, 1)
})

export default shader({ fps: 30, passes: [frame] })
