"""Denham Labs ASCII galaxy backdrop, v2: real galaxy colours and finer detail.
Big barred spiral on the right, smaller spiral low left, a faint nebula upper left,
distant tiny galaxies, twinkling stars, a rare shooting star.
Usage: python3 make_galaxy3.py out.svg"""
import json, math, os, random, re, sys

out = sys.argv[1]
VW, VH = 1300, 1000
CW, CH = 6, 10
S_BIG = float(os.environ.get('SB', '0.6'))
S_SMALL = float(os.environ.get('SS', '0.5'))

PAL = {
    'c0': '#FFF7EA',  # core, warm white
    'c1': '#EFE6D2',  # bulge, pale cream
    'a':  '#C2D6FF',  # bright arm, blue-white
    'b':  '#7C9DFF',  # disk, blue
    'd':  '#7570D6',  # outer disk, violet-blue
    'h':  '#FF8DC7',  # star-forming knots, pink
    'k':  '#A9C8FF',  # young star clusters, bright blue
    'n1': '#B48CE0',  # nebula violet
    'n2': '#E59BCB',  # nebula pink
    'n3': '#86A8E8',  # nebula blue
}
BANDS = [(.06, .5), (.3, .76), (.6, 1.0)]  # (threshold, opacity)
RAMP = " .`:;+*oxO#%@"

def runs(rows, split=8):
    o = []
    for r, s in enumerate(rows):
        for m in re.finditer(r'\S(?:.*?\S)?(?= {%d,}|\s*$)' % split, s):
            t = m.group(0)
            tl = f' textLength="{len(t)*CW}"' if len(t) > 10 else ''
            o.append(f'<text x="{m.start()*CW}" y="{(r+1)*CH-2}"{tl}>{t}</text>')
    return ''.join(o)

random.seed(4)
P = list(range(256)); random.shuffle(P); P += P
G = [random.random() for _ in range(256)]
def vnoise(x, y):
    xi, yi = math.floor(x), math.floor(y); xf, yf = x - xi, y - yi
    u, v = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    def g(i, j): return G[P[(P[(xi + i) & 255] + yi + j) & 255]]
    a = g(0, 0) + u * (g(1, 0) - g(0, 0)); b = g(0, 1) + u * (g(1, 1) - g(0, 1))
    return a + v * (b - a)
def fbm(x, y):
    return 0.5 * vnoise(x, y) + 0.3 * vnoise(2.03 * x + 17, 2.03 * y) + 0.2 * vnoise(4.1 * x, 4.1 * y + 9)

def place(cls, cx, cy, w, h, cols, rows, layers, extra=''):
    body = ''.join(f'<g class="{key}" fill="{PAL[col]}" fill-opacity="{op}">{runs(["".join(l) for l in grid])}</g>'
                   for key, (col, op, grid) in layers.items())
    return (f'<g class="{cls}">{extra}<svg x="{cx-w/2:.1f}" y="{cy-h/2:.1f}" width="{w:.1f}" height="{h:.1f}" '
            f'viewBox="0 0 {cols*CW} {rows*CH}" preserveAspectRatio="none" overflow="visible">{body}</svg></g>')

def put(layers, cols, rows, col, t, r, c, ch, knot=False):
    for i in range(len(BANDS) - 1, -1, -1):
        if t >= BANDS[i][0]:
            op = BANDS[i][1]; break
    else:
        return
    key = f'{col}{i}' + ('k' if knot else '')
    if key not in layers: layers[key] = (col, op, [[' '] * cols for _ in range(rows)])
    layers[key][2][r][c] = ch

def galaxy(cls, cx, cy, R, tilt, pa, S, arms=2, wind=3.0, seed=1, core_r=0.11, bar=0.0, ox=0.0, gain=1.25, spin=None):
    rnd = random.Random(seed)
    ci = math.cos(math.radians(tilt)); a = math.radians(pa); cs, sn = math.cos(a), math.sin(a)
    if spin: cs, sn, ci_s = 1.0, 0.0, 1.0   # draw face-on; the tilt is applied in the SVG so the disk can turn
    else: ci_s = ci
    half = R * 1.12
    cols, rows = int(2 * half / (CW * S)), int(2 * half / (CH * S))
    layers = {}
    for r in range(rows):
        for c in range(cols):
            X = (c + 0.5) * CW * S - half; Y = (r + 0.5) * CH * S - half
            xr = (X * cs + Y * sn) / R; yr = (-X * sn + Y * cs) / R / ci_s
            rr = math.hypot(xr, yr)
            if rr > 1.12: continue
            th = math.atan2(yr, xr)
            warp = 0.45 * (fbm(xr * 3 + seed, yr * 3) - 0.5)
            ph = th - wind * math.log(max(rr, 0.03)) + ox + warp
            arm = (0.5 + 0.5 * math.cos(arms * ph)) ** 3.5
            spur = (0.5 + 0.5 * math.cos(arms * ph * 3 + 9 * rr)) ** 6 * 0.35   # feathering between arms
            lane = (0.5 + 0.5 * math.cos(arms * (ph + 0.42))) ** 10              # dust on the arm's inner edge
            n = fbm(xr * 6 + seed, yr * 6 - seed)
            n2 = fbm(xr * 17 - seed, yr * 17 + seed * 2)
            ramp_in = min(1.0, rr / (core_r * 2.2 + bar))
            disk = math.exp(-rr / 0.34) * (0.06 + (1.6 * arm + spur) * (0.45 + 1.0 * n) * ramp_in)
            if core_r * 1.4 < rr < 0.85: disk *= 1 - 0.8 * lane
            bulge = 1.5 * math.exp(-(rr / core_r) ** 2) + 0.35 * math.exp(-rr / (core_r * 0.9))
            barv = 0.9 * math.exp(-(xr / max(bar, 1e-3)) ** 2 - (yr / 0.055) ** 2) if bar else 0
            v = (disk + bulge + barv) * (1 - max(0.0, (rr - 0.88) / 0.24))
            knot = arm > 0.45 and n2 > 0.66 and rr > core_r * 2 and rr < 0.9
            halo = rnd.random() < 0.018 and rr < 1.1
            if v * gain < BANDS[0][0] and not halo: continue
            t = min(1.0, v * gain)
            if halo and t < BANDS[0][0]:
                put(layers, cols, rows, 'd', BANDS[0][0], r, c, rnd.choice('.`')); continue
            ch = RAMP[max(1, min(len(RAMP) - 1, int(t * (len(RAMP) - 1) + 0.5)))]
            if knot:
                pink = n2 > 0.72 and rnd.random() < 0.6
                put(layers, cols, rows, 'h' if pink else 'k', max(t, .7), r, c, rnd.choice('*+o@') if pink else rnd.choice('*+x'), knot=True)
                continue
            bul = bulge + barv
            if bul > 0.9: col = 'c0'
            elif bul > 0.25 * (disk + 0.01) * 3: col = 'c1'
            elif arm > 0.35: col = 'a'
            elif rr < 0.62: col = 'b'
            else: col = 'd'
            put(layers, cols, rows, col, t, r, c, ch)
    w, h = cols * CW * S, rows * CH * S
    if spin:
        body = ''.join(f'<g class="{key}" fill="{PAL[col]}" fill-opacity="{op}">{runs(["".join(l) for l in grid])}</g>'
                       for key, (col, op, grid) in layers.items())
        frag = (f'<g class="{cls}"><g transform="translate({cx} {cy}) rotate({pa}) scale(1 {ci:.3f})">'
                f'<circle class="glow" r="{R*0.6:.0f}" fill="url(#core)"/><circle r="{R*1.05:.0f}" fill="url(#disk)"/>'
                f'<g class="spin" style="animation-duration:{spin}s;animation-timing-function:linear">'
                f'<svg x="{-w/2:.1f}" y="{-h/2:.1f}" width="{w:.1f}" height="{h:.1f}" viewBox="0 0 {cols*CW} {rows*CH}" '
                f'preserveAspectRatio="none" overflow="visible">{body}</svg></g></g></g>')
        return frag, (cols, rows)
    glow = (f'<ellipse class="glow" cx="{w/2:.0f}" cy="{h/2:.0f}" rx="{R*0.6:.0f}" ry="{R*0.6*ci:.0f}" '
            f'transform="rotate({pa} {w/2:.0f} {h/2:.0f})" fill="url(#core)"/>'
            f'<ellipse cx="{w/2:.0f}" cy="{h/2:.0f}" rx="{R*1.05:.0f}" ry="{R*1.05*ci:.0f}" '
            f'transform="rotate({pa} {w/2:.0f} {h/2:.0f})" fill="url(#disk)"/>')
    glow = f'<g transform="translate({cx-w/2:.1f} {cy-h/2:.1f})">{glow}</g>'
    return place(cls, cx, cy, w, h, cols, rows, layers, glow), (cols, rows)

def nebula(cls, cx, cy, W, H, S, seed):
    rnd = random.Random(seed)
    cols, rows = int(W / (CW * S)), int(H / (CH * S))
    layers = {}
    for r in range(rows):
        for c in range(cols):
            u = (c + 0.5) / cols * 2 - 1; v = (r + 0.5) / rows * 2 - 1
            env = max(0.0, 1 - (u * u + v * v)) ** 1.6
            n = fbm(u * 2.2 + seed, v * 2.2 - seed); m = fbm(u * 6 - seed, v * 6 + seed)
            d = env * max(0.0, n - 0.47) * 3.4 * (0.5 + 0.8 * m)
            if d < 0.07 or rnd.random() > 0.25 + d: continue
            col = 'n2' if m > 0.58 else 'n1' if n > 0.55 else 'n3'
            ch = '.`:;+*'[min(5, int(d * 6))]
            put(layers, cols, rows, col, min(1.0, d * 1.4), r, c, ch)
    return place(cls, cx, cy, cols * CW * S, rows * CH * S, cols, rows, layers), (cols, rows)

big, gb = galaxy('gb', 1125, 440, 400, 60, -28, S_BIG, arms=2, wind=2.7, seed=3, core_r=0.10, bar=0.2)
small, gs = galaxy('gs', 180, 760, 175, 34, 24, S_SMALL, arms=2, wind=2.3, seed=9, core_r=0.14, ox=1.3)
neb, gn = galaxy('nb', 190, 250, 200, 83, -16, 0.45, arms=2, wind=2.5, seed=17, core_r=0.13, gain=1.5)

# ---------- star field ----------
random.seed(12)
stars, kf = [], []
SCOL = ['#FFFFFF', '#FFFFFF', '#D6E4FF', '#BFD6FF', '#FFF1D0', '#FFC9B8', '#E2D4FF']
n_st = 0
while n_st < 300:
    x, y = random.uniform(0, VW), random.uniform(0, VH)
    if math.hypot((x - 1125) / 1.0, (y - 440) / 0.62) < 360: continue
    if math.hypot((x - 180), (y - 760) / 0.85) < 150: continue
    if abs((x - 190) * 0.96 - (y - 250) * 0.28) < 215 and abs((x - 190) * 0.28 + (y - 250) * 0.96) < 34: continue
    b = random.random() ** 2.4
    ch = random.choice('...,,``\'') if b < 0.45 else random.choice('+*') if b < 0.85 else random.choice('*+x')
    sz = 0 if b < 0.45 else 1 if b < 0.85 else 2
    stars.append(f'<text class="t{n_st % 7} q{random.randrange(len(SCOL))} z{sz}" x="{x:.0f}" y="{y:.0f}">{ch}</text>')
    n_st += 1
STARCSS = ''.join(f'.q{i}{{fill:{c}}}' for i, c in enumerate(SCOL)) + '.z0{font-size:9px;fill-opacity:.45}.z1{font-size:11px;fill-opacity:.75}.z2{font-size:15px}'
for k in range(7):
    kf.append(f'.t{k}{{animation:tw {3.2 + k * 0.85:.1f}s ease-in-out {-k*1.1:.1f}s infinite}}')

# distant tiny galaxies
tiny = []
random.seed(31)
for (x, y) in [(430, 120), (1010, 900), (80, 470), (890, 60), (330, 930), (1250, 860), (560, 820), (760, 170)]:
    shape = random.choice([['.:o:.'], [' .:. ', '.:O:.', ' .:. '], ['.-=o=-.'], ['.:', ' :o:', '   :.']])
    col = random.choice(['#CFDBFF', '#E6DDF7', '#FFF1D6'])
    rot = random.randint(-40, 40)
    t = ''.join(f'<tspan x="0" dy="{0 if i == 0 else 7}">{l}</tspan>' for i, l in enumerate(shape))
    tiny.append(f'<text transform="translate({x} {y}) rotate({rot})" font-size="7" fill="{col}" fill-opacity=".55" xml:space="preserve">{t}</text>')

# ---------- shooting stars ----------
SHOOTERS = [  # start x, y, heading (deg), distance, period (s), delay (s)
    (40, 70, 27, 430, 19, 3), (1010, 30, 152, 400, 27, 11), (880, 660, 33, 380, 33, 20),
    (120, 380, 12, 320, 41, 30), (1200, 590, 118, 320, 23, 16), (520, 20, 60, 300, 37, 7),
]
shoot, skf = [], []
for i, (x, y, ang, dist, per, dl) in enumerate(SHOOTERS):
    dx, dy = dist * math.cos(math.radians(ang)), dist * math.sin(math.radians(ang))
    vis = 1.4 / per * 100
    skf.append(f'@keyframes s{i}{{0%{{opacity:0;transform:translate(0,0)}}{vis*.15:.2f}%{{opacity:1}}{vis*.7:.2f}%{{opacity:1}}'
               f'{vis:.2f}%{{opacity:0;transform:translate({dx:.0f}px,{dy:.0f}px)}}100%{{opacity:0;transform:translate({dx:.0f}px,{dy:.0f}px)}}}}'
               f'.s{i}{{animation:s{i} {per}s linear {dl}s infinite}}')
    shoot.append(f'<g transform="translate({x} {y})"><g class="ss s{i}"><text transform="rotate({ang})" x="-66" y="3" font-size="11" fill="#EAF1FF">'
                 f'<tspan fill-opacity=".12">. . </tspan><tspan fill-opacity=".28">.:-</tspan><tspan fill-opacity=".5">-==</tspan>'
                 f'<tspan fill-opacity=".8">==</tspan><tspan font-size="15" fill="#FFFFFF">*</tspan></text></g></g>')
shoot = ''.join(shoot)

# ---------- mini Claude in a space suit ----------
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from astro_art import ART, PUFF, colour
AC = {'su': '#EEF2FA', 'cl': '#D97757', 'ant': '#9CC0FF', 'pn': '#7C9DFF', 'gl': '#FFFFFF'}
def art_layers(rows, colfn, cls_prefix):
    by = {}
    for r, line in enumerate(rows):
        for c, ch in enumerate(line):
            if ch == ' ': continue
            k = colfn(r, c, ch); by.setdefault(k, {}).setdefault(r, {})[c] = ch
    o = []
    for k, rws in by.items():
        t = []
        for r, cells in rws.items():
            cs = sorted(cells); start = prev = cs[0]
            for c in cs[1:] + [None]:
                if c is not None and c - prev < 3: prev = c; continue
                txt = ''.join(cells.get(j, ' ') for j in range(start, prev + 1))
                t.append(f'<text x="{start*CW}" y="{(r+1)*CH-2}" textLength="{len(txt)*CW}">{txt}</text>')
                if c is not None: start = prev = c
        o.append(f'<g class="{cls_prefix}{k}" fill="{AC.get(k, AC["su"])}">{"".join(t)}</g>')
    return ''.join(o)
aw, ah = len(ART[0]) * CW, len(ART) * CH
astro_body = art_layers(ART, colour, 'a-')
ASTRO = ''  # little Claude is drawn by the GPU shader (hooks/spin.ts), as crisp pixel art

css = f"""
text{{font-family:monospace;font-size:10px;white-space:pre}}
@keyframes tw{{0%,100%{{opacity:.3}}50%{{opacity:1}}}}
{''.join(kf)}
{STARCSS}
.spin{{animation-name:spin;animation-iteration-count:infinite;will-change:transform}}
@keyframes spin{{from{{transform:rotate(0deg)}}to{{transform:rotate(-360deg)}}}}
.glow{{animation:pulse 10s ease-in-out infinite}}
@keyframes pulse{{0%,100%{{opacity:.55}}50%{{opacity:.9}}}}
[class$="k"]{{animation:kn 6s ease-in-out infinite}} .gs [class$="k"]{{animation-delay:-3s}}
@keyframes kn{{0%,100%{{opacity:.7}}50%{{opacity:1}}}}
.ss{{opacity:0}}
{''.join(skf)}
@media (max-aspect-ratio: 1/1) {{ .gb{{transform:translate(-475px,-130px)}} .gs{{transform:translate(470px,110px)}} .nb{{transform:translate(460px,520px)}} }}
@media (prefers-reduced-motion: reduce) {{ *{{animation:none!important}} .ss{{display:none}} }}
"""
defs = ('<radialGradient id="core"><stop offset="0" stop-color="#FFF8EC" stop-opacity=".55"/><stop offset=".3" stop-color="#DCE6FF" stop-opacity=".18"/>'
        '<stop offset="1" stop-color="#9FB4FF" stop-opacity="0"/></radialGradient>'
        '<radialGradient id="disk"><stop offset="0" stop-color="#8FA6FF" stop-opacity=".10"/><stop offset=".7" stop-color="#7C74D0" stop-opacity=".05"/>'
        '<stop offset="1" stop-color="#7C74D0" stop-opacity="0"/></radialGradient>')

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" viewBox="0 0 {VW} {VH}" preserveAspectRatio="xMidYMid slice">'
       f'<style>{css}</style><defs>{defs}</defs><rect width="{VW}" height="{VH}" fill="#000"/>'
       f'{neb}<g>{"".join(stars)}</g>{"".join(tiny)}{small}{big}{shoot}{ASTRO}</svg>')
open(out, 'w').write(svg)
open(out.replace('.svg', '.ts'), 'w').write("// Generated by make_galaxy3.py: Denham Labs ASCII galaxy backdrop. Do not edit by hand.\nexport const SCENE = " + json.dumps(svg) + "\n")
print('chars', len(svg), 'big', gb, len(big), 'small', gs, len(small), 'nebula', gn, len(neb), 'stars', len(''.join(stars)), 'astro', len(ASTRO), 'shoot', len(shoot))
