// ASCII Black Hole, drawn on the GPU: a glowing disk of characters turns around a black hole, with the far
// side of the disk bent up over the top of the shadow, a thin bright ring of light hugging the shadow, and
// dim stars drifting past that curve around it. The screen is a fixed grid of character cells; each frame
// every cell works out how bright it is and draws that character from a small 5x7 pixel font.
// Everything moves slowly (no spot changes faster than about once a second), so nothing flashes.
import {
  PI, abs, atan, exp, floor, fract, int, max, min, mix, picture, pow, shader, sin, size, smoothstep,
  sqrt, step, table, time, unsigned, vec4,
} from 'claude-code/shader'

// One character cell, in points: a 5 by 7 glyph with a gap after it.
const CELLW = 6
const CELLH = 8

// Glyphs, faint to bright: space . : ; + * o x O # % @  (7 rows of 5 bits each)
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

// A 32-bit integer hash of a whole-number pair, 0 to 1.
const hash = (x: number, y: number): number => {
  const a = int(x) * 374761393 + int(y) * 668265263
  const b = (a ^ (a >>> 13)) * 1274126177
  return unsigned(b ^ (b >>> 16)) / 4294967296
}

const frame = picture(p => {
  const W = size.x
  const H = size.y
  const ptx = p.uv.x * W
  const pty = (1 - p.uv.y) * H
  const col = floor(ptx / CELLW)
  const row = floor(pty / CELLH)
  const t = time

  // the hole sits right of the words on a wide window, above them on a tall one
  const tall = step(W, H)
  const hx = mix(0.76 * W, 0.5 * W, tall)
  const hy = mix(0.46 * H, 0.3 * H, tall)
  const S = mix(H, W * 1.2, tall)
  // the cell's centre, from the hole, in units of S (y down)
  const X = ((col + 0.5) * CELLW - hx) / S
  const Y = ((row + 0.5) * CELLH - hy) / S
  const rho = sqrt(X * X + Y * Y)
  const psi = atan(Y, X)
  const rs = 0.075

  // the disk, seen from a little above its plane: inner parts turn faster than outer ones
  const ci = 0.2
  const v = Y / ci
  const r = sqrt(X * X + v * v)
  const th = atan(v, X)
  const rin = 0.11
  const rout = 0.47
  const spin = 0.22 * pow(rin / max(r, rin), 1.5)
  const ph = th - spin * t
  const lane = hash(floor(r * 120), 5) * 2 * PI
  const streak = 0.5 + 0.5 * (0.6 * sin(3 * ph + lane) + 0.4 * sin(7 * ph + 2 * lane))
  const radial = pow(rin / max(r, rin), 1.15) * smoothstep(rin * 0.92, rin * 1.12, r) * (1 - smoothstep(rout * 0.65, rout, r))
  // the side turning toward us is brighter
  const beam = 1 + 0.55 * (-X / max(r, 0.001))
  let disk = radial * (0.3 + 0.7 * streak) * beam
  // the far half of the disk passes behind the shadow
  if (Y < 0 && rho < rs * 1.02) {
    disk = 0
  }

  // the far side of the disk, bent by the hole into a band over the top of the shadow and a fainter one under it
  const band = exp(-((rho - rs * 1.42) / 0.017) * ((rho - rs * 1.42) / 0.017))
  const lensTex = 0.5 + 0.5 * sin(5 * (psi - 0.2 * t) + 1.3) * sin(2 * (psi + 0.11 * t))
  const lens = band * (Y < 0 ? 1 : 0.45) * pow(abs(sin(psi)), 0.8) * (0.45 + 0.55 * lensTex) * (1 + 0.35 * (-X / max(rho, 0.001)))
  // a thin ring of light that grazed the hole
  const ring = exp(-((rho - rs * 1.07) / 0.005) * ((rho - rs * 1.07) / 0.005))

  let I = disk + lens + 0.85 * ring
  if (rho < rs) {
    I = Y > 0 ? disk : 0
  }

  // hotter is whiter: white-hot inside, amber in the middle, deep orange-red at the rim
  const heat = min(1, max(0, (rout - r) / (rout - rin)) * step(0.0001, disk) + 0.75 * step(disk + 0.0001, lens + ring) + 0.12 * (beam - 1))
  const warm = smoothstep(0, 0.55, heat)
  const hot = smoothstep(0.6, 1, heat)
  let cr = mix(mix(0.82, 1, warm), 1, hot)
  let cg = mix(mix(0.27, 0.6, warm), 0.93, hot)
  let cb = mix(mix(0.12, 0.24, warm), 0.8, hot)
  const a = min(1, I * 1.1)
  let glyph = a < 0.05 ? 0 : max(1, min(11, floor(a * 11 + 0.5)))
  const lum = 0.3 + 0.8 * a
  cr = cr * lum
  cg = cg * lum
  cb = cb * lum

  // stars behind, drifting slowly; seen near the hole their light is bent, so they curve round it
  const bend = 1 - (0.13 * 0.13) / max(rho * rho, 0.0001)
  const sx = X * bend * 70 + t * 0.21
  const sy = Y * bend * 70
  const gx = floor(sx)
  const gy = floor(sy)
  const dsx = fract(sx) - 0.5
  const dsy = fract(sy) - 0.5
  const sh = hash(gx, gy)
  if (glyph < 2 && rho > rs * 2.2 && sh < 0.03 && dsx * dsx + dsy * dsy < 0.035) {
    const tw = 0.5 + 0.5 * sin(t * 2 * PI / (4 + 5 * hash(gy, gx)) + sh * 900)
    const s = (0.4 + 0.5 * tw) * smoothstep(rs * 2.2, rs * 3.5, rho)
    glyph = sh < 0.006 ? 5 : sh < 0.015 ? 4 : 1
    cr = 0.78 * s
    cg = 0.84 * s
    cb = 1 * s
  }

  // the dark around it, warmed faintly by the disk's glow
  const gxp = (ptx - hx) / S
  const gyp = (pty - hy) / S
  const rp = sqrt(gxp * gxp + gyp * gyp)
  const glow = rp < rs ? 0 : 0.07 * exp(-(rp - rs) / 0.16)
  const br = 0.004 + glow
  const bgc = 0.004 + 0.55 * glow
  const bb = 0.01 + 0.25 * glow

  const lx = floor(ptx - col * CELLW)
  const ly = floor(pty - row * CELLH)
  const bits = FONT.at(glyph * 7 + min(6, ly))
  const lit = lx < 5 && ly < 7 ? unsigned((bits >> int(4 - lx)) & 1) : 0
  return vec4(br + cr * lit, bgc + cg * lit, bb + cb * lit, 1)
})

export default shader({ fps: 30, passes: [frame] })
