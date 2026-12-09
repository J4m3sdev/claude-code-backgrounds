// A CPU stand-in for 'claude-code/shader', so a background's shader can be run outside the app:
// tools/render.mjs uses it for screenshots and tools/still.mjs for the still SVG each plugin ships.
// It covers what the backgrounds here use. Vectors only need building and reading lanes; vector arithmetic
// (a vec times a number) is not supported, so keep shader math in plain numbers.

const LANES = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3 }

class Vec {
  constructor(lanes) {
    this.l = lanes
  }
  get length() {
    return this.l.length
  }
}
for (const [name, i] of Object.entries(LANES)) {
  Object.defineProperty(Vec.prototype, name, { get() { return this.l[i] } })
}
for (const sw of ['xy', 'rgb', 'xyz', 'rg', 'rgba', 'xyzw']) {
  Object.defineProperty(Vec.prototype, sw, { get() { return new Vec([...sw].map(c => this.l[LANES[c]])) } })
}

const build = n => (...parts) => {
  const flat = parts.flatMap(p => (p instanceof Vec ? p.l : [p]))
  return new Vec(flat.length === 1 ? Array(n).fill(flat[0]) : flat.slice(0, n))
}
export const vec2 = build(2)
export const vec3 = build(3)
export const vec4 = build(4)

const lift1 = f => x => (x instanceof Vec ? new Vec(x.l.map(f)) : f(x))
export const PI = Math.PI
export const abs = lift1(Math.abs)
export const sign = lift1(Math.sign)
export const floor = lift1(Math.floor)
export const trunc = lift1(Math.trunc)
export const fract = lift1(x => x - Math.floor(x))
export const sqrt = lift1(Math.sqrt)
export const sin = lift1(Math.sin)
export const cos = lift1(Math.cos)
export const exp = lift1(Math.exp)
export const log = lift1(Math.log)
export const tanh = lift1(Math.tanh)
export const length = v => (v instanceof Vec ? Math.hypot(...v.l) : Math.abs(v))
export const dot = (a, b) => a.l.reduce((s, x, i) => s + x * b.l[i], 0)
export const min = Math.min
export const max = Math.max
export const mod = (a, b) => a - b * Math.floor(a / b)
export const quot = (a, b) => Math.trunc(a / b)
export const pow = Math.pow
export const step = (edge, x) => (x < edge ? 0 : 1)
export const atan = Math.atan2
export const mix = (a, b, t) => a + (b - a) * t
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
export const int = x => x | 0
export const signed = x => x | 0
export const unsigned = x => x >>> 0

// Every table made, in order. The first 'int' table whose length is a multiple of 7 is a background's font:
// tools/still.mjs reads which row a pixel looked up to learn the cell's glyph.
export const TABLES = []
export function table(rows, kind) {
  const t = {
    rows,
    kind,
    last: -1,
    get length() { return rows.length },
    at(i) {
      const k = Math.min(rows.length - 1, Math.max(0, Math.floor(i)))
      t.last = k
      return rows[k]
    },
  }
  TABLES.push(t)
  return t
}

export const picture = fn => ({ kind: 'picture', fn })
export const shader = options => options
export function buffer() {
  throw new Error('buffers are not supported by this preview')
}

// The app feeds these; the tools set them before each frame.
export let time = 0
export let dt = 1 / 30
export let frame = 0
export let still = 0
export let size = vec2(1600, 1000)
export let res = vec2(1600, 1000)
export let px = 1
export function setUniforms(u) {
  time = u.time
  frame = Math.round(u.time * 30)
  size = vec2(u.width, u.height)
  res = vec2(u.width * u.scale, u.height * u.scale)
  px = 1 / u.scale
}
