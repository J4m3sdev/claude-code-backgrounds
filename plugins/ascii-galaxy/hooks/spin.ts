// Draws the three galaxies as turning ASCII on the GPU.
// The screen is a fixed grid of character cells. Each frame, every cell inside a galaxy's
// tilted disk asks how bright the turning galaxy is there and draws the matching character
// from a small pixel font, so the characters stay upright and sharp while the arms sweep round.
// Outside the three disks it draws nothing, so the scene's own stars, shooting stars
// show through. Where shaders don't play, the Svg's still galaxies show.
import {
  PI, abs, atan, cos, exp, floor, int, length, log, max, min, mix, picture, pow, shader, sin,
  size, smoothstep, step, table, time, unsigned, vec2, vec3, vec4,
} from 'claude-code/shader'

// The scene's frame is 1300 by 1000, drawn with xMidYMid slice.
const FW = 1300
const FH = 1000
// One character cell, in points: a 5 by 7 glyph with a gap after it.
const CELLW = 6
const CELLH = 8

// Glyphs, darkest to brightest: space . : ; + * o x O # % @  (7 rows of 5 bits each)
const FONT = table([
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 12, 12,
  0, 12, 12, 0, 12, 12, 0,
  0, 12, 12, 0, 12, 4, 8,
  0, 4, 4, 31, 4, 4, 0,
  0, 4, 21, 14, 21, 4, 0,
  0, 0, 14, 17, 17, 17, 14,
  0, 0, 17, 10, 4, 10, 17,
  14, 17, 17, 17, 17, 17, 14,
  10, 10, 31, 10, 31, 10, 10,
  24, 25, 2, 4, 8, 19, 3,
  14, 17, 23, 21, 23, 16, 14,
], 'int')

const hash = (x: number, y: number): number => {
  const a = int(x) * 374761393 + int(y) * 668265263
  const b = int((a ^ (a >>> 13)) * 1274126177)
  return unsigned(int(b ^ (b >>> 16))) / 4294967296
}
const vnoise = (x: number, y: number): number => {
  const ix = floor(x)
  const iy = floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy)
  const b = hash(ix + 1, iy)
  const c = hash(ix, iy + 1)
  const d = hash(ix + 1, iy + 1)
  return mix(mix(a, b, ux), mix(c, d, ux), uy)
}
const fbm = (x: number, y: number): number =>
  0.5 * vnoise(x, y) + 0.3 * vnoise(2.03 * x + 17, 2.03 * y) + 0.2 * vnoise(4.1 * x, 4.1 * y + 9)

const frame = picture(p => {
  const k = max(size.x / FW, size.y / FH)
  const ox = (size.x - FW * k) * 0.5
  const oy = (size.y - FH * k) * 0.5
  const tall = step(size.x, size.y)
  // this pixel, and the centre of its character cell, in points from the top left
  const ptx = p.uv.x * size.x
  const pty = (1 - p.uv.y) * size.y
  const col = floor(ptx / CELLW)
  const row = floor(pty / CELLH)
  const cx = (col + 0.5) * CELLW
  const cy = (row + 0.5) * CELLH

  // a point (in points) into one galaxy's disk plane, in units of its radius
  const disk = (qx: number, qy: number, gx: number, gy: number, R: number, ci: number, paDeg: number): vec2 => {
    const pa = paDeg * PI / 180
    const X = (qx - ox) / k - gx
    const Y = (qy - oy) / k - gy
    return vec2((X * cos(pa) + Y * sin(pa)) / R, (-X * sin(pa) + Y * cos(pa)) / (R * ci))
  }
  const bx = 1125 - 475 * tall
  const by = 440 - 130 * tall
  const sx = 180 + 470 * tall
  const sy = 760 + 110 * tall
  const ex = 190 + 460 * tall
  const ey = 250 + 520 * tall
  const pb = disk(ptx, pty, bx, by, 400, 0.5, -28)
  const ps = disk(ptx, pty, sx, sy, 175, 0.829, 24)
  const pe = disk(ptx, pty, ex, ey, 200, 0.122, -16)
  // which galaxy this pixel belongs to: the big spiral, the edge-on one, or the small spiral
  const g = step(length(pb), 1.25)
  const ge = (1 - g) * step(length(pe), 1.25)
  const gs = 1 - g - ge
  const pixelR = g * length(pb) + ge * length(pe) + gs * length(ps)
  const cover = 1 - smoothstep(1.1, 1.16, pixelR)
  if (cover <= 0) {
    return vec4(0)
  }

  // the cell centre in the chosen disk, turned with time
  const cb = disk(cx, cy, bx, by, 400, 0.5, -28)
  const cs = disk(cx, cy, sx, sy, 175, 0.829, 24)
  const ce = disk(cx, cy, ex, ey, 200, 0.122, -16)
  const d0 = vec2(cb * g + ce * ge + cs * gs)
  const period = 360 * g + 300 * ge + 240 * gs
  const ang = time * 2 * PI / period
  const u = d0.x * cos(ang) - d0.y * sin(ang)
  const v = d0.x * sin(ang) + d0.y * cos(ang)
  const r = length(vec2(u, v))
  const seed = 3 * g + 17 * ge + 9 * gs
  const wind = 2.7 * g + 2.5 * ge + 2.3 * gs
  const core = 0.10 * g + 0.07 * ge + 0.14 * gs
  const barLen = mix(0.001, 0.2, g)
  const twist = 1.3 * gs
  const gain = 1.25 + 0.15 * ge
  // seen edge-on, the bulge stays round and a dark dust lane runs along the middle
  const rb = length(vec2(d0.x, d0.y * mix(1, 0.122 / 0.32, ge)))
  const height = d0.y * 0.122 * 200 + 2.5
  const dustLane = 1 - 0.9 * ge * exp(-(height / 4.5) * (height / 4.5)) * step(0.16, abs(d0.x))

  // the galaxy's brightness here
  const th = atan(v, u)
  const warp = 0.45 * (fbm(u * 3 + seed, v * 3) - 0.5)
  const ph = th - wind * log(max(r, 0.03)) + twist + warp
  const arm = pow(0.5 + 0.5 * cos(2 * ph), 3.5)
  const spur = pow(0.5 + 0.5 * cos(6 * ph + 9 * r), 6) * 0.35
  const lane = pow(0.5 + 0.5 * cos(2 * (ph + 0.42)), 10)
  const n = fbm(u * 6 + seed, v * 6 - seed)
  const n2 = vnoise(u * 17 - seed, v * 17 + seed * 2)
  const rampIn = min(1, r / (core * 2.2 + barLen * g))
  const inLane = step(core * 1.4, r) * (1 - step(0.85, r))
  const diskV = exp(-r / 0.34) * (0.06 + (1.6 * arm + spur) * (0.45 + n) * rampIn) * (1 - 0.8 * lane * inLane)
  const bulge = 1.5 * exp(-(rb / core) * (rb / core)) + 0.35 * exp(-rb / (core * 0.9))
  const bar = g * 0.9 * exp(-(u / barLen) * (u / barLen) - (v / 0.055) * (v / 0.055))
  const fade = 1 - min(1, max(0, (r - 0.88) / 0.24))
  let t = min(1, (diskV * dustLane + bulge + bar) * fade * gain)

  // its colour: warm white core, pale bulge, blue-white arms, blue disk, violet rim
  let tint = vec3(0.459, 0.439, 0.839)
  if (r < 0.62) { tint = vec3(0.486, 0.616, 1) }
  if (arm > 0.35) { tint = vec3(0.761, 0.839, 1) }
  if (bulge + bar > 0.75 * (diskV + 0.01)) { tint = vec3(0.937, 0.902, 0.824) }
  if (bulge + bar > 0.9) { tint = vec3(1, 0.969, 0.918) }
  let glyph = floor(t * 11 + 0.5)
  // star-forming knots along the arms: pink and bright blue
  const cellHash = hash(col * 7 + seed, row * 13)
  if (arm > 0.45 && n2 > 0.66 && r > core * 2 && r < 0.9) {
    t = max(t, 0.75)
    tint = n2 > 0.72 && cellHash < 0.6 ? vec3(1, 0.553, 0.78) : vec3(0.663, 0.784, 1)
    glyph = cellHash < 0.5 ? 5 : 4
  }
  // a faint scatter of halo stars
  if (t < 0.06 && cellHash < 0.018 && r < 1.1) {
    t = 0.06
    glyph = 1
    tint = vec3(0.459, 0.439, 0.839)
  }
  glyph = t < 0.06 ? 0 : max(1, min(11, glyph))
  const alpha = t >= 0.6 ? 1 : t >= 0.3 ? 0.76 : 0.5

  // is this pixel lit in the glyph?
  const lx = floor(ptx - col * CELLW)
  const ly = floor(pty - row * CELLH)
  const bits = FONT.at(glyph * 7 + min(6, ly))
  const lit = lx < 5 && ly < 7 ? unsigned((bits >> int(4 - lx)) & 1) : 0

  // a soft glow under the characters, from the core out along the disk
  const glow = vec3(1, 0.97, 0.93) * 0.3 * exp(-(pixelR / 0.22) * (pixelR / 0.22)) + vec3(0.55, 0.6, 1) * 0.07 * exp(-pixelR / 0.45)
  const rgb = glow + tint * alpha * lit
  return vec4(rgb * cover, cover)
})

export default shader({ fps: 30, passes: [frame] })
