// Renders one frame of a background to a PNG, from its shader on the CPU.
// node tools/render.mjs plugins/<name> out.png [--time 40] [--size 1600x1000] [--scale 1]
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

import { drawFrame, loadShader } from './run-shader.mjs'

const [dir, out, ...rest] = process.argv.slice(2)
const opt = Object.fromEntries(rest.join(' ').split('--').filter(Boolean).map(s => s.trim().split(/\s+/)))
const build = JSON.parse(readFileSync(join(dir, 'tools', 'build.json'), 'utf8'))
const [width, height] = (opt.size ?? '1600x1000').split('x').map(Number)
const scale = Number(opt.scale ?? 1)
const time = Number(opt.time ?? build.screenshotTime ?? 0)

const { pass } = await loadShader(join(dir, build.shader))
const t0 = Date.now()
const { W, H, rgb } = drawFrame(pass, { width, height, scale, time })
writeFileSync(out, png(W, H, rgb))
console.log(`${out}: ${W}x${H} at t=${time}s in ${((Date.now() - t0) / 1000).toFixed(1)} s`)

function png(W, H, rgb) {
  const raw = Buffer.alloc((W * 3 + 1) * H)
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0
    for (let x = 0; x < W * 3; x++) {
      raw[y * (W * 3 + 1) + 1 + x] = Math.round(Math.min(1, Math.max(0, rgb[y * W * 3 + x])) * 255)
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(td))
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0)
  ihdr.writeUInt32BE(H, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function crc32(buf) {
  let c = ~0
  for (const b of buf) {
    c ^= b
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}
