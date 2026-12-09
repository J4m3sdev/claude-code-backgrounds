"""CPU port of hooks/spin.ts, to preview what the GPU draws at a given time.
Usage: python3 preview_shader.py out.ppm [time] [width_pts] [height_pts]"""
import math, sys

out = sys.argv[1]; T = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
W = int(sys.argv[3]) if len(sys.argv) > 3 else 2000; H = int(sys.argv[4]) if len(sys.argv) > 4 else 1350
FW, FH, CELLW, CELLH = 1300, 1000, 6, 8
FONT = [0,0,0,0,0,0,0, 0,0,0,0,0,12,12, 0,12,12,0,12,12,0, 0,12,12,0,12,4,8, 0,4,4,31,4,4,0, 0,4,21,14,21,4,0,
        0,0,14,17,17,17,14, 0,0,17,10,4,10,17, 14,17,17,17,17,17,14, 10,10,31,10,31,10,10, 24,25,2,4,8,19,3, 14,17,23,21,23,16,14]
M32 = 0xFFFFFFFF
def i32(x): x &= M32; return x
def imul(a, b): return (a * b) & M32
def toint(x): return int(x) & M32  # cuts toward zero and wraps
def hsh(x, y):
    a = (imul(toint(x), 374761393) + imul(toint(y), 668265263)) & M32
    b = imul(a ^ (a >> 13), 1274126177)
    return ((b ^ (b >> 16)) & M32) / 4294967296
def mix(a, b, t): return a + (b - a) * t
def vn(x, y):
    ix, iy = math.floor(x), math.floor(y); fx, fy = x - ix, y - iy
    ux, uy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    return mix(mix(hsh(ix, iy), hsh(ix + 1, iy), ux), mix(hsh(ix, iy + 1), hsh(ix + 1, iy + 1), ux), uy)
def fbm(x, y): return .5 * vn(x, y) + .3 * vn(2.03 * x + 17, 2.03 * y) + .2 * vn(4.1 * x, 4.1 * y + 9)
def sstep(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

k = max(W / FW, H / FH); ox = (W - FW * k) / 2; oy = (H - FH * k) / 2
tall = 1.0 if H >= W else 0.0
def disk(qx, qy, gx, gy, R, ci, pa):
    pa = math.radians(pa); X = (qx - ox) / k - gx; Y = (qy - oy) / k - gy
    return ((X * math.cos(pa) + Y * math.sin(pa)) / R, (-X * math.sin(pa) + Y * math.cos(pa)) / (R * ci))
bx, by = 1125 - 475 * tall, 440 - 130 * tall; sx, sy = 180 + 470 * tall, 760 + 110 * tall; ex, ey = 190 + 460 * tall, 250 + 520 * tall
img = bytearray(W * H * 3)
for row in range(H // CELLH + 1):
    for col in range(W // CELLW + 1):
        cx, cy = (col + .5) * CELLW, (row + .5) * CELLH
        pb = disk(cx, cy, bx, by, 400, .5, -28); ps = disk(cx, cy, sx, sy, 175, .829, 24)
        pe = disk(cx, cy, ex, ey, 200, .122, -16)
        g = 1.0 if math.hypot(*pb) <= 1.25 else 0.0
        ge = (1 - g) * (1.0 if math.hypot(*pe) <= 1.25 else 0.0); gs = 1 - g - ge
        d0 = pb if g else pe if ge else ps
        if math.hypot(*d0) > 1.17: continue
        per = 360 * g + 300 * ge + 240 * gs; ang = T * 2 * math.pi / per
        u = d0[0] * math.cos(ang) - d0[1] * math.sin(ang); v = d0[0] * math.sin(ang) + d0[1] * math.cos(ang)
        r = math.hypot(u, v); seed = 3*g + 17*ge + 9*gs; wind = 2.7*g + 2.5*ge + 2.3*gs; core = .10*g + .07*ge + .14*gs; barLen = mix(.001, .2, g); twist = 1.3*gs; gain = 1.25 + .15*ge
        rb = math.hypot(d0[0], d0[1] * mix(1, .122 / .32, ge)); height = d0[1] * .122 * 200 + 2.5
        dustLane = 1 - .9 * ge * math.exp(-(height / 4.5) ** 2) * (abs(d0[0]) >= .16)
        th = math.atan2(v, u); warp = .45 * (fbm(u * 3 + seed, v * 3) - .5)
        ph = th - wind * math.log(max(r, .03)) + twist + warp
        arm = (.5 + .5 * math.cos(2 * ph)) ** 3.5; spur = (.5 + .5 * math.cos(6 * ph + 9 * r)) ** 6 * .35
        lane = (.5 + .5 * math.cos(2 * (ph + .42))) ** 10
        n = fbm(u * 6 + seed, v * 6 - seed); n2 = vn(u * 17 - seed, v * 17 + seed * 2)
        rampIn = min(1, r / (core * 2.2 + barLen * g)); inLane = (r >= core * 1.4) * (r < .85)
        diskV = math.exp(-r / .34) * (.06 + (1.6 * arm + spur) * (.45 + n) * rampIn) * (1 - .8 * lane * inLane)
        bulge = 1.5 * math.exp(-(rb / core) ** 2) + .35 * math.exp(-rb / (core * .9))
        bar = g * .9 * math.exp(-(u / barLen) ** 2 - (v / .055) ** 2)
        fade = 1 - min(1, max(0, (r - .88) / .24))
        t = min(1, (diskV * dustLane + bulge + bar) * fade * gain)
        tint = (.459, .439, .839)
        if r < .62: tint = (.486, .616, 1)
        if arm > .35: tint = (.761, .839, 1)
        if bulge + bar > .75 * (diskV + .01): tint = (.937, .902, .824)
        if bulge + bar > .9: tint = (1, .969, .918)
        glyph = math.floor(t * 11 + .5); ch = hsh(col * 7 + seed, row * 13)
        if arm > .45 and n2 > .66 and core * 2 < r < .9:
            t = max(t, .75); tint = (1, .553, .78) if (n2 > .72 and ch < .6) else (.663, .784, 1); glyph = 5 if ch < .5 else 4
        if t < .06 and ch < .018 and r < 1.1: t = .06; glyph = 1; tint = (.459, .439, .839)
        glyph = 0 if t < .06 else max(1, min(11, glyph))
        a = 1 if t >= .6 else .76 if t >= .3 else .5
        for ly in range(7):
            bits = FONT[glyph * 7 + ly]
            for lx in range(5):
                if (bits >> (4 - lx)) & 1:
                    X, Y = col * CELLW + lx, row * CELLH + ly
                    if X < W and Y < H:
                        o = (Y * W + X) * 3
                        img[o:o + 3] = bytes(min(255, int(c * a * 255)) for c in tint)
open(out, 'wb').write(b'P6 %d %d 255\n' % (W, H) + bytes(img))
print('ok')
