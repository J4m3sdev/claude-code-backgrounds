// Loads a background's shader file against tools/shim.mjs and draws frames from it on the CPU.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import * as shim from './shim.mjs'

const SHIM_URL = new URL('./shim.mjs', import.meta.url).href

// Node strips the types itself. The import of 'claude-code/shader' is pointed at the shim, and an int times a
// long literal (as the hashes write it) becomes Math.imul, which is what `*` on ints means in a shader.
export async function loadShader(file) {
  const source = imul(readFileSync(file, 'utf8').replace(/from\s+['"]claude-code\/shader['"]/, `from '${SHIM_URL}'`))
  const dir = mkdtempSync(join(tmpdir(), 'bg-shader-'))
  const copy = join(dir, 'shader.ts')
  writeFileSync(copy, source)
  shim.TABLES.length = 0
  const mod = await import(pathToFileURL(copy).href)
  rmSync(dir, { recursive: true, force: true })
  const pass = mod.default.passes.find(p => p.kind === 'picture')
  const font = shim.TABLES.find(t => t.kind === 'int' && t.rows.length % 7 === 0) ?? null
  return { pass, font, fps: mod.default.fps }
}

// `(...) * 123456789` and `int(...) * 123456789` (six or more digits) become `Math.imul(..., 123456789)`.
function imul(src) {
  const re = /\)\s*\*\s*(\d{6,})/g
  let m
  while ((m = re.exec(src))) {
    let depth = 0
    let i = m.index
    for (; i >= 0; i--) {
      if (src[i] === ')') depth++
      else if (src[i] === '(' && --depth === 0) break
    }
    let start = i
    while (start > 0 && /[\w.]/.test(src[start - 1])) start--
    const expr = src.slice(start, m.index + 1)
    const repl = `Math.imul(${expr}, ${m[1]})`
    src = src.slice(0, start) + repl + src.slice(m.index + m[0].length)
    re.lastIndex = start + repl.length
  }
  return src
}

// One frame as premultiplied RGBA floats, composited over black. width and height are in points.
export function drawFrame(pass, { width, height, scale = 1, time = 0 }) {
  shim.setUniforms({ width, height, scale, time })
  const W = Math.round(width * scale)
  const H = Math.round(height * scale)
  const out = new Float32Array(W * H * 3)
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const c = evalPixel(pass, i, j, W, H, scale)
      const o = (j * W + i) * 3
      out[o] = c[0]
      out[o + 1] = c[1]
      out[o + 2] = c[2]
    }
  }
  return { W, H, rgb: out }
}

export function evalPixel(pass, i, j, W, H, scale) {
  const u = (i + 0.5) / W
  const v = 1 - (j + 0.5) / H
  const p = {
    uv: shim.vec2(u, v),
    point: shim.vec2(u * W / scale, v * H / scale),
    pixel: shim.vec2(i + 0.5, H - j - 0.5),
    cell: shim.vec2(i, H - j - 1),
    px: 1 / scale,
  }
  return pass.fn(p).l
}
