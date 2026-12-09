#!/usr/bin/env node
// 0.16.0 (James, 2026-11-17: "can we upgrade the background", after adding the frontend-design skill).
// Moonlit clouds seen lying on your back, printed as a true halftone: every dot on the fixed 4-unit grid sizes and
// brightens itself smoothly to the cloud above it, instead of the seven stepped gray bands of 0.15.0.
// How:
// 1. Each cloud keeps 0.15.0's shape: a density field (soft lobes, flat-topped puffs for the scalloped cauliflower
//    edge, warped fractal noise), cut into nested outlines: a dim rim, a brighter body, a bright core, a white peak.
//    Each outline is a flat gray shape; near clouds cover far ones.
// 2. Each outline is feathered: drawn twice more as wide, see-through strokes of its own gray, so it fades into the
//    level below over a few dots instead of stepping. Together that is a smooth brightness field F.
// 3. A fixed dot screen (each dot 1 at its centre, falling to 0.85 at its widest, 0 between dots) multiplies F
//    (a full-screen rect blended with multiply), and one more rect blended with color-burn turns the product x into
//    dots: out = (x - 0.85) / 0.15, clamped. Higher F means a wider dot with a brighter centre, continuously. The
//    screen never moves, so the dots stay on the grid while the clouds drift over them.
// Why blends and strokes: an SVG filter (feComposite or feGaussianBlur) over the whole window cost two to seven times
// as much per redraw; this costs about what 0.15.0 did.
// Motion is CSS inside @media (prefers-reduced-motion: no-preference), so it stops when the Mac asks for less
// motion: each layer drifts bottom-left to top-right; each cloud slowly turns and swells; inside it, each outline
// swells, shifts and turns a little on its own 10-17 s cycle, so the light inside the cloud keeps moving.
// `node gen-dots.js [out.svg] [--still]`; env K (dot mapping), DBG=1 (the field without the dots).
'use strict';
const fs = require('fs'), path = require('path');
const W = 1600, H = 1000;
const E = process.env, env = (k, d) => (E[k] !== undefined ? +E[k] : d);
const STILL = process.argv.includes('--still');
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const f = v => String(Math.round(v)), f2 = v => String(Math.round(v * 100) / 100);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TAU = 2 * Math.PI;
const gray = v => '#' + Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0').repeat(3);

// ---- dot mapping. out = (F * dot - T) / K, clamped, with T = 1 - K. A dot's centre is F = T + K * c bright, so
// a level is set by c, the centre brightness it should have. The dot profile gives each centre brightness a radius:
// the empty sky's faint #222 dot is 0.7 wide, #6b6b6b 1.55, white 1.78 (the widest 0.13.0 dot, so dots never merge).
// Dots widen early and keep brightening, so a cell's mean brightness follows 0.15.0's flat dots up to #9c9c9c and
// tops out about a third lower; the shading inside each dot (bright middle, soft edge) is what makes it glow.
const K = env('K', 0.15), T = 1 - K;
const LVR = [[0.7, 0.133], [1.15, 0.2], [1.4, 0.3], [1.55, 0.42], [1.65, 0.6], [1.72, 0.8], [1.78, 1]];
const Fc = c => T + K * c, C0 = 0.133, FR = Fc(C0);

// ---- noise: 3D value noise, fractal sum (as 0.15.0) ----
// ---- noise: 3D value noise, fractal sum ----
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smoothF = x => x * x * (3 - 2 * x);
const sm = t => t * t * t * (t * (t * 6 - 15) + 10);
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const L = (a, b, t) => a + (b - a) * t, c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), xf), L(c(0, 1, 0), c(1, 1, 0), xf), yf), L(L(c(0, 0, 1), c(1, 0, 1), xf), L(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
}
const fbm = (x, y, z) => { let s = 0, a = 0.5, n = 0; for (let o = 0; o < 4; o++) { s += a * vnoise(x, y, z + o * 7.3); n += a; x = x * 2.03 + 11.7; y = y * 2.03 - 5.1; a *= 0.5; } return s / n; };

// ---- drift: one loop moves a layer by DV along bottom-left -> top-right; a copy one DV behind fills in ----
const DV = [2400, -1488], DL = Math.hypot(DV[0], DV[1]), DIR = [DV[0] / DL, DV[1] / DL], PERP = [-DIR[1], DIR[0]];
const CX = 800, CY = 500, SIDE = 800 * Math.abs(PERP[0]) + 500 * Math.abs(PERP[1]);
const R2 = [0.7548776662, 0.5698402910];

// ---- layers ----
// n clouds; A, B: half-length and half-width of a heap; v: speed (units/s); noise: feature size; M: unused here.
// th: density of each outline (rim, body, core); N: points on each; c: its dots' centre brightness; fe: how far its
// feathered edge reaches (units).
const LAYERS = [
  { n: env('NF', 9), A: [120, 170], B: [48, 66], N: [56, 36], v: 7, th: [0.3, 0.62], c: [0.36, 0.58], fe: [12, 8], noise: 46, M: 72, seed: 300 },
  { n: env('NM', 6), A: [180, 240], B: [90, 120], N: [88, 60, 40], v: 11, th: [0.3, 0.55, 0.78], c: [0.4, 0.66, 0.92], fe: [10, 9, 8], noise: 62, M: 64, seed: 500 },
  { n: env('NN', 4), A: [270, 330], B: [155, 190], N: [112, 80, 56], v: 16, th: [0.3, 0.55, 0.76], c: [0.45, 0.75, 1], fe: [10, 10, 9], noise: 80, M: 56, seed: 700 },
];
const KM = 1;
const CLOUDS = [];
LAYERS.forEach((L, li) => {
  L.T = Math.round(DL / L.v);
  for (let i = 0; i < L.n; i++) {
    const r = rng(L.seed + i * 17);
    const ang = Math.atan2(DIR[1], DIR[0]) + (r() - 0.5) * 0.7, ax = [Math.cos(ang), Math.sin(ang)], ay = [-ax[1], ax[0]];
    const A = L.A[0] + r() * (L.A[1] - L.A[0]), B = L.B[0] + r() * (L.B[1] - L.B[0]);
    // a heap: a main lobe and two to four smaller ones sliding about, and billows bulging round their rims
    const lobes = [{ u: 0, v: 0, a: A * 0.75, b: B * 0.8, w: 1, mu: 0, mv: 0, k: 1, q: 0, g: 0 }];
    const nl = 2 + Math.floor(r() * 3);
    for (let j = 0; j < nl; j++) lobes.push({ u: (r() - 0.5) * A * 1.2, v: (r() - 0.5) * B * 1.1, a: A * (0.3 + r() * 0.25), b: B * (0.45 + r() * 0.3), w: 0.7 + r() * 0.4, mu: (r() - 0.5) * A * 0.2, mv: (r() - 0.5) * B * 0.25, k: 1, q: r() * TAU, g: 0.15 });
    // puffs: flat-topped round heaps packed through the cloud, bigger in the middle, so the edge is scalloped
    const puffs = [];
    for (let tries = 0; tries < 3000 && puffs.length < +(E.NP || 28); tries++) {
      const pu = (r() * 2 - 1), pv = (r() * 2 - 1), rho = Math.hypot(pu, pv); if (rho > 1) continue;
      const rad = B * (0.28 + 0.34 * (1 - rho * rho)) * (0.8 + r() * 0.4), u = pu * (A - rad * 0.4), v = pv * (B - rad * 0.3);
      if (puffs.some(q => Math.hypot(q.u - u, q.v - v) < 0.55 * Math.min(q.r, rad))) continue;
      puffs.push({ u, v, r: rad, m: rad * 0.12, k: 1 + Math.floor(r() * 2), q: r() * TAU, g: 0.12 + r() * 0.1 });
    }
    const ext = A * 1.3 + B * 0.7 + 30;
    // spread a layer's clouds along its strip (one period long) and across the sky
    const along = ((i + 0.5 + (r() - 0.5) * 0.5) / L.n - 0.5) * DL;
    const lane = (((0.5 + (i + 1) * R2[0] + li * 0.31) % 1) - 0.5) * 2 * SIDE * 0.95;
    CLOUDS.push({ L, li, i, ax, ay, A, B, lobes, puffs, ext, rays: {}, seed: r() * 1000, c0: [CX + along * DIR[0] + lane * PERP[0], CY + along * DIR[1] + lane * PERP[1]],
      mlag: Math.round(r() * L.M), br: { p: 10 + Math.round(r() * 6), q: r(), a: 0.25 + r() * 0.15 } });
  }
});
// density in the cloud's own frame (u along its long axis, v across) at loop phase ph (0..1)
function density(c, u, v, ph) {
  const th = TAU * ph;
  let env = 0;
  for (const lb of c.lobes) {
    const lu = lb.u + lb.mu * Math.sin(lb.k * th + lb.q), lv = lb.v + lb.mv * Math.cos(lb.k * th + lb.q);
    const w = lb.w * (1 + lb.g * Math.sin(lb.k * th + lb.q * 1.7));
    env += w * Math.exp(-(((u - lu) / lb.a) ** 2 + ((v - lv) / lb.b) ** 2) * 1.4);
  }
  env = Math.min(env, 1.5);
  let P = 0;
  for (const pf of c.puffs) {
    const pu = pf.u + pf.m * Math.cos(pf.k * th + pf.q), pv = pf.v + pf.m * Math.sin(pf.k * th + pf.q), rr = pf.r * (1 + pf.g * Math.sin(pf.k * th + pf.q * 2.3));
    const x = 1 - Math.hypot(u - pu, v - pv) / rr; if (x <= 0) continue;
    const y = x >= 0.35 ? 1 : smoothF(x / 0.35); if (y > P) P = y;
  }
  const sc = c.L.noise, x = u / sc + c.seed, y = v / sc - c.seed;
  // churn: the noise field circles slowly, and the warp circles the other way, so the loop closes
  const ox = 0.55 * Math.cos(th), oy = 0.55 * Math.sin(th);
  const wx = fbm(x * 0.7 + 3.1 - oy, y * 0.7 + ox, 1.3) - 0.5, wy = fbm(x * 0.7 + oy, y * 0.7 + 8.3 - ox, 4.9) - 0.5;
  const n = fbm(x + 1.5 * wx + ox, y + 1.5 * wy + oy, 2.2);
  const PW = +(E.PW || 0.55);
  return (PW * P + (1 - PW) * Math.pow(env, 0.7)) * (0.45 + 0.95 * n);
}
// a contour: for each direction from the heap's middle, the farthest point at least this dense
// rays spaced evenly along the heap's ellipse (so the long ends get as many points as the sides)
function rays(c, N) {
  const M = 720, cum = [0]; let prev = [c.A, 0];
  for (let i = 1; i <= M; i++) { const a = TAU * i / M, p = [c.A * Math.cos(a), c.B * Math.sin(a)]; cum.push(cum[i - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1])); prev = p; }
  const out = []; let j = 0;
  for (let i = 0; i < N; i++) { const target = cum[M] * i / N; while (cum[j + 1] < target) j++; const a = TAU * (j + (target - cum[j]) / (cum[j + 1] - cum[j])) / M; out.push(Math.atan2(c.B * Math.sin(a), c.A * Math.cos(a))); }
  return out;
}
function contour(c, level, N, ph, soften) {
  const angs = c.rays[N] || (c.rays[N] = rays(c, N)), rs = [];
  for (const a of angs) {
    const cu = Math.cos(a), cv = Math.sin(a);
    let best = 4; for (let rr = 3; rr < c.ext; rr += 2) if (density(c, rr * cu, rr * cv, ph) >= level) best = rr;
    rs.push(best);
  }
  const fin = soften ? rs.map((v, i) => 0.25 * rs[(i + N - 1) % N] + 0.5 * v + 0.25 * rs[(i + 1) % N]) : rs;
  return fin.map((rr, i) => { const a = angs[i], u = rr * Math.cos(a), v = rr * Math.sin(a); return [Math.round(c.c0[0] + u * c.ax[0] + v * c.ay[0]), Math.round(c.c0[1] + u * c.ax[1] + v * c.ay[1])]; });
}
// relative path: first point absolute, then steps (rounded absolute points, so nothing drifts)
const polyD = pts => {
  let s = `m${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1]; s += (dx < 0 ? '' : ' ') + dx + (dy < 0 ? '' : ' ') + dy; }
  return s + 'z';
};

// ---- build ----
LAYERS.forEach((L, li) => { L.lag = Math.round((0.3 + li * 0.37) % 1 * L.T); });
CLOUDS.forEach(c => {
  const L = c.L, r = rng(c.L.seed + c.i * 31 + 7);
  c.outl = L.th.map((th, k) => contour(c, th, L.N[k], 0, k > 0));
  c.churn = { t: 40 + Math.round(r() * 30), d: Math.round(r() * 60), rot: (r() < 0.5 ? -1 : 1) * (2 + r() * 3), k: 1.03 + r() * 0.04 };
  c.wob = c.outl.map((_, k) => ({ t: 10 + Math.round(r() * 7), d: Math.round(r() * 17), s: 1 + (0.02 + r() * 0.04) * (k ? 1.4 : 1), x: (r() - 0.5) * 0.1 * c.B, y: (r() - 0.5) * 0.1 * c.B, q: (r() - 0.5) * 3 }));
});
const defs = [
  `<radialGradient id="gD"><stop offset="0" stop-color="#fff"/>${LVR.map(([r, c]) => `<stop offset="${f2(r / 2)}" stop-color="${gray(T / Fc(c))}"/>`).join('')}<stop offset=".95" stop-color="#000"/></radialGradient>`,
  `<pattern id="pD" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4"/><circle cx="2" cy="2" r="2" fill="url(#gD)"/></pattern>`,
  `<radialGradient id="gC"><stop offset="0" stop-opacity=".72"/><stop offset=".6" stop-opacity=".55"/><stop offset="1" stop-opacity="0"/></radialGradient>`,
];
const css = `@media (prefers-reduced-motion:no-preference){`
  + `.d{animation:dr var(--t) var(--a) linear infinite}@keyframes dr{to{transform:translate(${DV[0]}px,${DV[1]}px)}}`
  + `.c,.l{transform-box:fill-box;transform-origin:50% 50%}`
  + `.c{animation:ch var(--t) var(--a) ease-in-out infinite}@keyframes ch{50%{transform:rotate(var(--r)) scale(var(--k))}}`
  + `.l{animation:lw var(--t) var(--a) ease-in-out infinite}@keyframes lw{50%{transform:translate(var(--x),var(--y)) rotate(var(--q)) scale(var(--s))}}}`;
const shapes = [];
const layers = LAYERS.map((L, li) => {
  const clouds = CLOUDS.filter(c => c.li === li).map(c => {
    const ps = c.outl.map((pts, k) => {
      const w = c.wob[k], g = gray(Fc(L.c[k])), id = `q${c.li}${c.i}${k}`, fe = L.fe[k];
      shapes.push(`<path id="${id}" d="${polyD(pts)}"/>`);
      return `<g class="l" fill="${g}" style="--t:${w.t}s;--a:-${w.d}s;--x:${f(w.x)}px;--y:${f(w.y)}px;--q:${f2(w.q)}deg;--s:${f2(w.s)}">`
        + `<use href="#${id}" fill="none" stroke="${g}" stroke-width="${2 * fe}" stroke-opacity=".35"/><use href="#${id}" fill="none" stroke="${g}" stroke-width="${fe}" stroke-opacity=".5"/><use href="#${id}"/></g>`;
    }).join('');
    return `<g class="c" style="--t:${c.churn.t}s;--a:-${c.churn.d}s;--r:${f2(c.churn.rot)}deg;--k:${f2(c.churn.k)}">${ps}</g>`;
  }).join('');
  // the copy one period behind is real markup, not a <use>, so its CSS animations run exactly in step with the
  // originals and the loop has no seam
  return `<g class="d" style="--t:${L.T}s;--a:-${L.lag}s">${clouds}<g transform="translate(${-DV[0]} ${-DV[1]})">${clouds}</g></g>`;
});
const field = `<rect width="${W}" height="${H}" fill="${gray(FR)}"/><g stroke-linejoin="round">${layers.join('')}</g>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><title>Moonlit halftone clouds</title>`
  + (STILL ? '' : `<style>${css}</style>`)
  + `<defs>${defs.join('')}${shapes.join('')}</defs>`
  + (E.DBG ? field : `${field}<rect width="${W}" height="${H}" fill="url(#pD)" style="mix-blend-mode:multiply"/><rect width="${W}" height="${H}" fill="${gray(K)}" style="mix-blend-mode:color-burn"/>`)
  + `<ellipse cx="918" cy="498" rx="460" ry="400" fill="url(#gC)"/></svg>`;
const out = args[0] || path.join(__dirname, 'clouds.svg');
fs.writeFileSync(out, svg);

// ---- share of the window lit (dot centre at least #464646 / #6b6b6b / white), drift only, before the blur ----
const inside = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
CLOUDS.forEach(c => { c.box = c.outl[0].reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]); });
function Fat(x, y, t) {
  let F = FR;
  for (const c of CLOUDS) {
    const L = c.L, u = (((t + L.lag) / L.T) % 1 + 1) % 1;
    for (const k of [0, -1]) {
      const px = x - (u + k) * DV[0], py = y - (u + k) * DV[1];
      if (px < c.box[0] || px > c.box[2] || py < c.box[1] || py > c.box[3]) continue;
      c.outl.forEach((pts, lk) => { if (inside(pts, px, py)) F = Fc(L.c[lk]); });
    }
  }
  return F;
}
const shares = [];
for (const t of [0, 30, 60, 90, 120, 150, 180]) {
  let n = 0, a = 0, b = 0, w = 0;
  for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) { const c = (Fat(x, y, t) - T) / K; n++; if (c >= 0.27) a++; if (c >= 0.42) b++; if (c >= 1) w++; }
  shares.push(`t${t}:${Math.round(100 * a / n)}/${Math.round(100 * b / n)}/${Math.round(100 * w / n)}`);
}
console.log(`${out}: ${svg.length} chars; K ${f2(K)} FR ${f2(FR)}; lit % (>=#46/#6b/white): ${shares.join(' ')}`);
