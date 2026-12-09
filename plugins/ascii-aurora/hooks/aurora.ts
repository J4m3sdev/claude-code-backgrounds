// ASCII Aurora, drawn on the GPU: green and violet curtains ripple slowly over a dark mountain ridge,
// under faint twinkling stars. The screen is a fixed grid of character cells; each frame every cell works
// out what it shows and draws that character from a small 5x7 pixel font, so the characters stay sharp.
// Everything moves slowly (no spot changes faster than about once a second), so nothing flashes.
import {
  PI, abs, exp, floor, int, max, min, mix, picture, pow, shader, sin, size, smoothstep, step,
  table, time, unsigned, vec2, vec4,
} from 'claude-code/shader'

// One character cell, in points: a 5 by 7 glyph with a gap after it.
const CELLW = 6
const CELLH = 8

// Glyphs, 7 rows of 5 bits: space . : | I (the curtains, faint to bold), ^ % (the mountains), + * (stars)
const FONT = table([
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 12, 12,
  0, 12, 12, 0, 12, 12, 0,
  4, 4, 4, 4, 4, 4, 4,
  14, 4, 4, 4, 4, 4, 14,
  4, 10, 17, 0, 0, 0, 0,
  24, 25, 2, 4, 8, 19, 3,
  0, 4, 4, 31, 4, 4, 0,
  0, 4, 21, 14, 21, 4, 0,
], 'int')

// A 32-bit integer hash of a whole-number pair, 0 to 1.
const hash = (x: number, y: number): number => {
  const a = int(x) * 374761393 + int(y) * 668265263
  const b = (a ^ (a >>> 13)) * 1274126177
  return unsigned(b ^ (b >>> 16)) / 4294967296
}
// Smooth noise along one line, 0 to 1.
const noise1 = (x: number, seed: number): number => {
  const ix = floor(x)
  const f = x - ix
  return mix(hash(ix, seed), hash(ix + 1, seed), f * f * (3 - 2 * f))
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
  const t = time

  // two mountain ridges, far and near, each two ridged octaves of noise
  const f1 = 1 - abs(2 * noise1(X * 2.4 + 21, 11) - 1)
  const f2 = 1 - abs(sin(X * 13.1 + 2) * sin(X * 5.7))
  const far = 0.85 - 0.17 * pow(f1, 2.5) - 0.03 * f2
  const n1 = 1 - abs(2 * noise1(X * 3.6 + 11, 17) - 1)
  const n2 = 1 - abs(sin(X * 17.3 + 4) * sin(X * 7.9 + 1))
  const near = 0.95 - 0.14 * pow(n1, 2.5) - 0.03 * n2
  const ridge = min(far, near)

  // rays: vertical streaks that drift slowly sideways, shared by the curtains
  const rayA = noise1(X * 46 + t * 0.22, 3)
  const rayB = noise1(X * 97 - t * 0.3, 7)

  // one curtain: its lower edge sways, the rays run up from it and fade with height
  const curtain = (base: number, amp: number, freq: number, speed: number, phase: number, tall: number, seed: number): vec2 => {
    const edge = base + amp * sin(2 * PI * freq * X + speed * t + phase) + 0.45 * amp * sin(2 * PI * freq * 2.3 * X - speed * 1.3 * t + seed)
      + 0.025 * sin(X * 7.1 + seed * 3 + t * 0.05) * sin(X * 3.3 - seed - t * 0.03)
    const d = edge - y
    // brightest along the lower edge, fading upward; a thin glow just below the edge
    const prof = d >= 0 ? (0.35 * exp(-d / tall) + 0.65 * exp(-d / 0.035)) * smoothstep(0, 0.008, d) : 0.45 * exp(d / 0.005)
    const ray = mix(rayA, rayB, 0.3 + 0.25 * sin(seed * 1.7 + y * 9)) * (0.85 + 0.15 * sin(X * 31 + seed * 5 + t * 0.07))
    const fold = 0.5 + 0.5 * sin(2 * PI * freq * 2.7 * X - speed * 1.7 * t + phase * 2)
    const patch = 0.45 + 0.55 * smoothstep(-0.4, 0.6, sin(X * 2.3 + seed * 5 + t * 0.02) * sin(X * 0.9 - seed + t * 0.013))
    const breathe = 0.82 + 0.18 * sin(t * 0.09 + seed)
    return vec2(prof * (0.15 + 0.85 * ray * ray) * (0.55 + 0.45 * fold) * patch * breathe, max(d, 0))
  }

  let glyph = 0
  let cr = 0
  let cg = 0
  let cb = 0
  // the sky behind: near-black at the top, a deep blue-green at the horizon
  const yP = pty / H
  let br = mix(0.008, 0.02, yP)
  let bg = mix(0.012, 0.045, yP)
  let bb = mix(0.03, 0.07, yP)

  if (y > ridge) {
    // the mountains: dark silhouettes, the far ridge a shade lighter, each crest lit faintly by the aurora
    const isNear = step(near, y)
    const below = y - mix(far, near, isNear)
    const h = hash(col + 31, row)
    br = mix(0.012, 0.003, isNear)
    bg = mix(0.018, 0.005, isNear)
    bb = mix(0.03, 0.009, isNear)
    if (below < 0.011) {
      glyph = 5
      cr = mix(0.2, 0.13, isNear)
      cg = mix(0.42, 0.3, isNear)
      cb = mix(0.38, 0.28, isNear)
    } else if (h < mix(0.09, 0.05, isNear)) {
      glyph = isNear > 0.5 ? 6 : 2
      cr = mix(0.08, 0.05, isNear)
      cg = mix(0.11, 0.07, isNear)
      cb = mix(0.16, 0.1, isNear)
    }
  } else {
    const c1 = curtain(0.5, 0.06, 0.45, 0.07, 0, 0.24, 1)
    const c2 = curtain(0.36, 0.05, 0.8, -0.09, 2.1, 0.16, 5)
    const c3 = curtain(0.62, 0.035, 1.2, 0.08, 4.2, 0.1, 9)
    const I = c1.x + 0.85 * c2.x + 0.7 * c3.x
    const dEff = (c1.x * c1.y + 0.85 * c2.x * c2.y + 0.7 * c3.x * c3.y) / (I + 0.0001)
    const a = min(1, I * 2.5)
    // green at the lower edge, teal above, violet at the top, a hint of pink right on the edge
    const m1 = smoothstep(0.03, 0.12, dEff)
    const m2 = smoothstep(0.1, 0.26, dEff)
    const fringe = 0.4 * exp(-dEff / 0.006)
    cr = mix(mix(mix(0.3, 0.28, m1), 0.62, m2), 1, fringe)
    cg = mix(mix(mix(1, 0.86, m1), 0.42, m2), 0.48, fringe)
    cb = mix(mix(mix(0.62, 0.9, m1), 1, m2), 0.72, fringe)
    const lum = 0.25 + 0.85 * a
    cr = cr * lum
    cg = cg * lum
    cb = cb * lum
    glyph = a < 0.1 ? 0 : a < 0.2 ? 1 : a < 0.34 ? 2 : a < 0.6 ? 3 : 4
    // a faint glow of the aurora on the sky around it
    bg = bg + 0.035 * min(1, I)
    bb = bb + 0.02 * min(1, I)
    // stars, where the aurora is faint, each twinkling on its own slow cycle
    const h = hash(col, row)
    if (glyph < 2 && h < 0.011 && y < ridge - 0.03) {
      const tw = 0.45 + 0.55 * (0.5 + 0.5 * sin(t * 2 * PI / (3 + 6 * hash(row + 7, col)) + h * 600))
      glyph = h < 0.002 ? 8 : h < 0.005 ? 7 : 1
      cr = 0.82 * tw
      cg = 0.86 * tw
      cb = 1 * tw
    }
  }

  const lx = floor(ptx - col * CELLW)
  const ly = floor(pty - row * CELLH)
  const bits = FONT.at(glyph * 7 + min(6, ly))
  const lit = lx < 5 && ly < 7 ? unsigned((bits >> int(4 - lx)) & 1) : 0
  return vec4(br + cr * lit, bg + cg * lit, bb + cb * lit, 1)
})

export default shader({ fps: 30, passes: [frame] })
