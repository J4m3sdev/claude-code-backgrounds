// ASCII Ocean, drawn on the GPU: a calm night sea of ~ and - rolls toward you under a low moon, which lays a
// shimmering silver path across the water. The screen is a fixed grid of character cells; each frame every
// cell works out what it shows (sky, moon or sea) and draws that character from a small 5x7 pixel font.
// The swells pass any spot at most about once every four seconds, so nothing flashes.
import {
  PI, exp, floor, int, max, min, mix, picture, shader, sin, size, smoothstep, sqrt, step, table, time,
  unsigned, vec4,
} from 'claude-code/shader'

// One character cell, in points: a 5 by 7 glyph with a gap after it.
const CELLW = 6
const CELLH = 8

// Glyphs, 7 rows of 5 bits: space . - ~ = * + (sea and stars), o O # % @ (the moon), _ (the horizon)
const FONT = table([
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 12, 12,
  0, 0, 0, 31, 0, 0, 0,
  0, 0, 8, 21, 2, 0, 0,
  0, 0, 31, 0, 31, 0, 0,
  0, 4, 21, 14, 21, 4, 0,
  0, 4, 4, 31, 4, 4, 0,
  0, 0, 14, 17, 17, 17, 14,
  14, 17, 17, 17, 17, 17, 14,
  10, 10, 31, 10, 31, 10, 10,
  24, 25, 2, 4, 8, 19, 3,
  14, 17, 23, 21, 23, 16, 14,
  0, 0, 0, 0, 0, 0, 31,
], 'int')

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
  const col = floor(ptx / CELLW)
  const row = floor(pty / CELLH)
  // the cell's centre: X across and y down, both in window heights
  const X = (col + 0.5) * CELLW / H
  const y = (row + 0.5) * CELLH / H
  const A = W / H
  const t = time

  const tall = step(W, H)
  const yh = mix(0.46, 0.5, tall)
  const mx = mix(0.75 * A, 0.5 * A, tall)
  const my = mix(0.25, 0.24, tall)
  const mr = 0.06

  let glyph = 0
  let cr = 0
  let cg = 0
  let cb = 0
  // the ground behind the characters, worked out per pixel so it stays smooth
  const yP = pty / H
  const XP = ptx / H
  const dP = sqrt((XP - mx) * (XP - mx) + (yP - my) * (yP - my))
  const halo = dP < mr ? 0.1 : 0.1 * exp(-(dP - mr) / 0.09)
  let br = mix(0.006, 0.03, min(1, yP / yh)) + 0.5 * halo
  let bg = mix(0.01, 0.055, min(1, yP / yh)) + 0.6 * halo
  let bb = mix(0.03, 0.11, min(1, yP / yh)) + 0.85 * halo
  if (yP > yh) {
    // the sea is darker than the sky, lighter toward the horizon
    const fall = smoothstep(0, 0.25, yP - yh)
    br = mix(0.02, 0.004, fall)
    bg = mix(0.04, 0.01, fall)
    bb = mix(0.08, 0.025, fall)
  }

  if (y < yh) {
    const d = sqrt((X - mx) * (X - mx) + (y - my) * (y - my))
    if (d < mr) {
      // the moon: pale and bright, darker seas on its face, dimmer toward its edge
      const limb = sqrt(max(0, 1 - (d / mr) * (d / mr)))
      const seas = vnoise((X - mx) * 34 + 5, (y - my) * 34 + 2)
      const b = (0.55 + 0.45 * limb) * (1 - 0.3 * smoothstep(0.45, 0.75, seas))
      glyph = b > 0.85 ? 11 : b > 0.72 ? 10 : b > 0.6 ? 9 : b > 0.48 ? 8 : 7
      cr = 0.94 * b
      cg = 0.95 * b
      cb = 1 * b
    } else {
      // stars, fewer near the moon, each twinkling on its own slow cycle
      const h = hash(col, row)
      if (h < 0.012 * smoothstep(mr * 2, mr * 5, d) && y < yh - 0.02) {
        const tw = 0.45 + 0.55 * (0.5 + 0.5 * sin(t * 2 * PI / (3 + 6 * hash(row + 3, col)) + h * 700))
        glyph = h < 0.002 ? 5 : h < 0.005 ? 6 : 1
        cr = 0.8 * tw
        cg = 0.85 * tw
        cb = 1 * tw
      }
    }
  } else {
    // the sea, in perspective: Z is how far away the water is, Xw how far across
    const zz = y - yh
    const Z = 0.9 / (zz + 0.004)
    const Xw = (X - A * 0.5) * Z * 2.2
    // how much water one row of characters covers: a wave shorter than a few rows is left out there
    const foot = Z * Z / 0.9 * CELLH / H
    const f1 = 1 - smoothstep(0.35, 0.8, foot)
    const f2 = 1 - smoothstep(0.2, 0.45, foot)
    const f3 = 1 - smoothstep(0.11, 0.25, foot)
    // swells rolling toward you, plus a slow chop
    const ph1 = 3.9 * (0.12 * Xw + 0.99 * Z) + 0.9 * t
    const ph2 = 7 * (-0.45 * Xw + 0.89 * Z) + 1.2 * t
    const ph3 = 12.6 * (0.6 * Xw + 0.8 * Z) + 1.5 * t
    const chop = vnoise(Xw * 0.8 + t * 0.05, Z * 5 + t * 0.2) - 0.5
    // far off, the sea is long faint streaks
    const streak = vnoise(X * 9 + t * 0.03, row * 0.7) - 0.5
    const h = (0.5 * f1 * sin(ph1) + 0.3 * f2 * sin(ph2) + 0.2 * f3 * sin(ph3) + 0.25 * f2 * chop + 0.7 * (1 - f1) * streak)
      / (0.5 * f1 + 0.3 * f2 + 0.2 * f3 + 0.12 * f2 + 0.35 * (1 - f1))
    const near = f2
    // the moon's path: a column of light under the moon, widening toward you
    const dx = X - mx
    const w = 0.012 + 0.32 * zz
    const path = exp(-(dx / w) * (dx / w))
    const facet = mix(streak * 2.2, 0.55 * sin(ph2 + 0.7) + 0.45 * sin(ph3 * 1.3 + 2.1 * chop), f3)
    const glint = path * smoothstep(0.15, 0.85, facet)
    const depth = smoothstep(0, 0.4, zz)
    const lum = (0.38 + 0.5 * depth) * (0.45 + 0.55 * smoothstep(-0.5, 0.7, h))
    cr = mix(0.13, 0.2, depth) * lum * 1.6
    cg = mix(0.22, 0.38, depth) * lum * 1.6
    cb = mix(0.38, 0.66, depth) * lum * 1.6
    glyph = h > 0.42 ? 3 : h > 0.02 ? 2 : h > -0.5 ? 1 : 0
    if (zz < 0.006) {
      glyph = 12
      cr = 0.16
      cg = 0.26
      cb = 0.42
    }
    if (glint > 0.25) {
      glyph = glint > 0.7 ? 5 : glint > 0.45 ? 4 : 2
      const s = 0.45 + 0.55 * glint
      cr = 0.9 * s
      cg = 0.93 * s
      cb = 1 * s
    } else if (path > 0.35 && glyph > 0) {
      // the water under the moon is a shade lighter even between the glints
      cr = mix(cr, 0.55, 0.35 * path)
      cg = mix(cg, 0.62, 0.35 * path)
      cb = mix(cb, 0.78, 0.35 * path)
    }
  }

  const lx = floor(ptx - col * CELLW)
  const ly = floor(pty - row * CELLH)
  const bits = FONT.at(glyph * 7 + min(6, ly))
  const lit = lx < 5 && ly < 7 ? unsigned((bits >> int(4 - lx)) & 1) : 0
  return vec4(br + cr * lit, bg + cg * lit, bb + cb * lit, 1)
})

export default shader({ fps: 30, passes: [frame] })
