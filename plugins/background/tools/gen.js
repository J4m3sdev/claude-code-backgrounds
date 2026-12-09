#!/usr/bin/env node
// Aurora over a forest lake, refined: a night backdrop for the Claude desktop app (viewBox 1600 x 1000, sliced to fill).
// Built from design B (aurora lake), with A's fir model and fog, and C's ferns, grass and star field grafted in.
// Deterministic, no packages. `node gen.js` writes scene.svg (motion on a 0.25 s step clock, CSS only) and
// scene-still.svg (the same picture with every animation frozen at its time-0 look).
// Cost rules it is built to: few draw calls (merged paths, one shared gradient per kind of shape), modest vertex
// counts, no filters, no group opacity, no clip paths.
'use strict';
const fs = require('fs');
const path = require('path');

const W = 1600, H = 1000, WL = 600; // canvas and the far waterline
const OPT = process.env.SKIP ? new Set(process.env.SKIP.split(',')) : new Set(); // profiling: skip named parts

// ---------- deterministic randomness ----------
function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function mulberry32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function stream(name) { const r = mulberry32(hashStr('lake-aurora/' + name)); const f = (a = 0, b = 1) => a + (b - a) * r(); f.int = n => Math.floor(r() * n); f.raw = r; return f; }
function valueNoise(name, period) { const r = stream('noise/' + name), N = 512, v = Array.from({ length: N }, () => r() * 2 - 1); return x => { const u = x / period, i = Math.floor(u), t = u - i, s = t * t * (3 - 2 * t), a = v[((i % N) + N) % N], b = v[(((i + 1) % N) + N) % N]; return a + (b - a) * s; }; }
function fbm(name, period, oct = 4) { const ns = Array.from({ length: oct }, (_, k) => valueNoise(name + k, period / 2 ** k)); return x => { let s = 0, a = 1, n = 0; for (const g of ns) { s += a * g(x); n += a; a *= 0.5; } return s / n; }; }

// ---------- small math ----------
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const interp = ctrl => x => { if (x <= ctrl[0][0]) return ctrl[0][1]; for (let i = 1; i < ctrl.length; i++) if (x <= ctrl[i][0]) { const [x0, y0] = ctrl[i - 1], [x1, y1] = ctrl[i]; return lerp(y0, y1, (x - x0) / (x1 - x0)); } return ctrl[ctrl.length - 1][1]; };
function catmull(P, n) { const o = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } } o.push(P[P.length - 1].slice()); return o; }
function resample(poly, step) { const o = [poly[0].slice()]; let carry = 0; for (let i = 1; i < poly.length; i++) { const [x0, y0] = poly[i - 1], [x1, y1] = poly[i], seg = Math.hypot(x1 - x0, y1 - y0); let d = step - carry; while (d <= seg) { const t = d / seg; o.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); d += step; } carry = seg - (d - step); } return o; }
const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; a += x0 * y1 - x1 * y0; } return a / 2; };
const cw = pts => (area(pts) < 0 ? pts.slice().reverse() : pts); // one winding everywhere, so nonzero fill unions

// ---------- compact number and path formatting ----------
function f(v, d = 1) {
  const p = 10 ** d; let r = Math.round(v * p) / p; if (r === 0) r = 0;
  let s = r.toFixed(d);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s.startsWith('0.')) s = s.slice(1); else if (s.startsWith('-0.')) s = '-' + s.slice(2);
  return s;
}
function nums(list) { let s = '', dot = false; for (const t of list) { if (s && !(t[0] === '-' || (t[0] === '.' && dot))) s += ' '; s += t; dot = t.includes('.'); } return s; }
// outline -> compact relative path. A point is [x, y] (line to) or [x, y, cx, cy] (quadratic with control cx cy)
function pathD(pts, d = 0, close = true) {
  const q = 10 ** d, Q = v => Math.round(v * q) / q, F = v => f(v, d);
  let px = Q(pts[0][0]), py = Q(pts[0][1]), out = 'M' + nums([F(px), F(py)]), cmd = '', buf = [];
  const flush = () => { if (buf.length) out += cmd + nums(buf); buf = []; };
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], x = Q(p[0]), y = Q(p[1]);
    if (p.length > 2) {
      if (cmd !== 'q') { flush(); cmd = 'q'; }
      buf.push(F(Q(p[2]) - px), F(Q(p[3]) - py), F(x - px), F(y - py));
    } else {
      if (x === px && y === py) continue;
      if (cmd !== 'l') { flush(); cmd = 'l'; }
      buf.push(F(x - px), F(y - py));
    }
    px = x; py = y;
  }
  flush();
  return out + (close ? 'z' : '');
}
const polyD = (pts, d = 0, close = true) => pathD(pts.map(p => p.slice(0, 2)), d, close);
function reversePts(pts) { const out = []; for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i], n = pts[i + 1]; out.push(n && n.length > 2 ? [p[0], p[1], n[2], n[3]] : [p[0], p[1]]); } return out; }
const stopsXML = stops => stops.map(([o, c, a]) => `<stop offset="${f(o, 3)}" stop-color="${c}"${a === undefined || a === 1 ? '' : ` stop-opacity="${f(a, 3)}"`}/>`).join('');
const linV = (id, stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stopsXML(stops)}</linearGradient>`;
const linU = (id, y1, y2, stops) => `<linearGradient id="${id}" x1="0" y1="${y1}" x2="0" y2="${y2}" gradientUnits="userSpaceOnUse">${stopsXML(stops)}</linearGradient>`;
const radG = (id, color) => `<radialGradient id="${id}">${stopsXML([[0, color, 1], [0.2, color, 0.74], [0.45, color, 0.36], [0.72, color, 0.1], [1, color, 0]])}</radialGradient>`;
const mtx = (a, b, c, d, e, g) => `matrix(${nums([f(a, 3), f(b, 3), f(c, 3), f(d, 3), f(e), f(g)])})`;
const fo = v => (v >= 0.995 ? '' : ` fill-opacity="${f(v, 2)}"`);

// ============================================================================================
// Motion: CSS only, on a 0.25 s clock. Every duration, delay and keyframe segment is a multiple of 0.25 s and each
// segment steps once per 0.25 s (steps(n,end)), so the picture changes at most 4 times a second.
// ============================================================================================
const TICK = 0.25;
const KF = {
  tw: [{ o: 1 }, { o: 0.5 }, { o: 1 }],              // star groups (large boxes): <= .042 per step
  au: [{ o: 1 }, { o: 0.56 }, { o: 1 }],             // aurora strands: <= .03 per step
  gl: [{ o: 1 }, { o: 0.35 }, { o: 1 }],             // water glints (small)
  fp: [{ o: 1 }, { o: 0.4 }, { o: 1 }],              // firefly pulse (small)
  fa: [{ t: [0, 0] }, { t: [5, -4] }, { t: [8, -8] }, { t: [3, -11] }, { t: [0, 0] }],   // firefly drifts: within 12 units, <= .5 unit per step
  fb: [{ t: [0, 0] }, { t: [-6, -3] }, { t: [-8, -8] }, { t: [-2, -10] }, { t: [0, 0] }],
  fc: [{ t: [0, 0] }, { t: [4, -6] }, { t: [-2, -11] }, { t: [-7, -5] }, { t: [0, 0] }],
  mi: [{ t: [0, 0] }, { t: [40, 0] }, { t: [0, 0] }], // shore mist band drift
};
const ANIM = {}, BOX = {}, NUDGED = []; // class -> list of [keyframes, duration, lag]; class -> [w, h] of the element itself
// Where t = 0 falls: the keyframe segment and the step inside it, computed the way the browser does it (floating
// point): the active time is the lag (delay = -lag), progress = lag / dur, steps(n, end) floors the segment progress.
function stepAt(name, dur, lag) {
  const n = KF[name].length - 1, steps = Math.round(dur / n / TICK), p = (lag % dur) / dur;
  const i = Math.min(n - 1, Math.floor(p * n)), o0 = i / n, o1 = (i + 1) / n;
  return [i, Math.floor(((p - o0) / (o1 - o0)) * steps), steps];
}
// The same in whole milliseconds. Every lag is a multiple of 0.25 s, so t = 0 always sits exactly on a step boundary
// and rounding decides the side; where the floating-point answer is one step behind, the browser would step on the
// first frame after load instead of at 0.25 s. Such a lag is nudged by 0.25 s until both answers agree.
function exactStepAt(name, dur, lag) {
  const n = KF[name].length - 1, D = Math.round(dur * 1000), seg = D / n, pos = Math.round(lag * 1000) % D, i = Math.floor(pos / seg);
  return [i, Math.round((pos - i * seg) / (TICK * 1000))];
}
function settle(cls, [k, dur, lag]) {
  const lag0 = lag;
  for (let g = 0; g < 4 * dur; g++) {
    const a = stepAt(k, dur, lag), b = exactStepAt(k, dur, lag);
    if (a[0] === b[0] && a[1] === b[1]) { if (lag !== lag0) NUDGED.push(`${cls} ${k}: ${lag0} -> ${lag}`); return [k, dur, lag]; }
    lag = (lag + TICK) % dur;
  }
  throw new Error(`no settled lag for ${cls} ${k}`);
}
const anim = (cls, box, ...list) => { ANIM[cls] = list.map(a => settle(cls, a)); BOX[cls] = box; return cls; };
function kfCSS(name) {
  const k = KF[name], n = k.length - 1;
  return `@keyframes ${name}{${k.map((v, i) => `${f(100 * i / n, 2)}%{${v.o !== undefined ? `opacity:${f(v.o, 3)}` : `transform:translate(${f(v.t[0], 2)}px,${f(v.t[1], 2)}px)`}}`).join('')}}`;
}
function valueAt(name, dur, lag) {
  const k = KF[name], [i, q, steps] = stepAt(name, dur, lag), a = k[i], b = k[i + 1], u = q / steps;
  return a.o !== undefined ? { o: lerp(a.o, b.o, u) } : { t: [lerp(a.t[0], b.t[0], u), lerp(a.t[1], b.t[1], u)] };
}
// the time-0 look of one class, as CSS: the still picture uses it alone; the moving one puts it in front of the
// animation, so wherever the animation is removed (reduced motion, the app's still fallback) the time-0 look stays
function time0(list) {
  let o = null, t = null;
  for (const [k, dur, lag] of list) { const v = valueAt(k, dur, lag); if (v.o !== undefined) o = v.o; else t = v.t; }
  const parts = []; if (o !== null) parts.push(`opacity:${f(o, 5)}`); if (t) parts.push(`transform:translate(${f(t[0], 4)}px,${f(t[1], 4)}px)`);
  return parts.join(';');
}
function cssMoving() {
  const used = new Set(Object.values(ANIM).flat().map(([k]) => k));
  const r = [...used].map(kfCSS);
  for (const [c, list] of Object.entries(ANIM)) {
    r.push(`.${c}{${time0(list)};animation:${list.map(([k, dur, lag]) => {
      const seg = dur / (KF[k].length - 1), steps = seg / TICK;
      if (Math.abs(dur / TICK - Math.round(dur / TICK)) > 1e-9 || Math.abs(lag / TICK - Math.round(lag / TICK)) > 1e-9 || Math.abs(steps - Math.round(steps)) > 1e-9) throw new Error(`off-grid timing ${c}`);
      return `${k} ${f(dur, 2)}s steps(${Math.round(steps)},end) ${lag ? '-' + f(lag, 2) + 's' : '0s'} infinite`;
    }).join(',')}}`);
  }
  r.push('@media (prefers-reduced-motion: reduce){*{animation:none!important}}');
  return r.join('');
}
const cssStill = () => Object.entries(ANIM).map(([c, list]) => `.${c}{${time0(list)}}`).join('');

// ============================================================================================
// Scene
// ============================================================================================
const defs = [], body = [];
const D = s => defs.push(s), B = s => body.push(s);
const sizes = {}; let mark = 0; const section = name => { const n = body.join('').length + defs.join('').length; sizes[name] = n - mark; mark = n; };

// ---------- palette and gradients ----------
D(linU('sky', 0, WL, [[0, '#090a26'], [0.12, '#070b25'], [0.28, '#060d25'], [0.56, '#091833'], [0.8, '#0c2440'], [1, '#11324a']]));
D(linU('water', WL, H, [[0, '#0f2f47'], [0.16, '#0b253a'], [0.35, '#081d2e'], [0.62, '#05121f'], [1, '#030811']]));
D(radG('gT', '#3ad6b0'));   // aurora light
D(radG('gB', '#a9c6ff'));   // moonlight
D(radG('gW', '#f2f6ff'));   // moon core
D(radG('gM', '#8aadc9'));   // mist
D(radG('gV', '#7a62f0'));   // violet aurora top
// aurora, in each ribbon's own sheared frame: foot on v=0, top at v=-200 (userSpaceOnUse, so one gradient serves all)
const radU = (id, stops) => `<radialGradient id="${id}">${stopsXML(stops)}</radialGradient>`; // fits each glow ellipse
D(radU('aS', [[0, '#62ecc4', 0.9], [0.2, '#55e3bd', 0.8], [0.4, '#45d9b3', 0.58], [0.6, '#38ccad', 0.32], [0.8, '#30c2a8', 0.1], [1, '#2bbfa5', 0]]));
D(linU('aR', 16, -200, [[0, '#9effd6', 0], [0.075, '#b4ffe0', 0.95], [0.12, '#5df2c0', 0.82], [0.33, '#3fd8b0', 0.42], [0.65, '#36c8b6', 0.14], [1, '#2fc4a8', 0]]));
D(linU('aV', 16, -200, [[0, '#9effd6', 0], [0.075, '#9effd6', 0.85], [0.25, '#46d2b6', 0.5], [0.56, '#7f68f2', 0.26], [1, '#7b5cff', 0]]));
D(radU('aSr', [[0, '#5ad6b4', 0.4], [0.3, '#45c7a8', 0.26], [0.6, '#36b49c', 0.1], [1, '#2bbfa5', 0]]));
D(linU('aRr', 16, -200, [[0, '#7fe8c6', 0], [0.08, '#8ef0cc', 0.45], [0.32, '#3fc0a4', 0.16], [1, '#2fc4a8', 0]]));
D(linV('aA', [[0, '#2fc4a8', 0], [0.5, '#3fd8b0', 0.28], [0.84, '#5df2c0', 0.8], [0.94, '#b4ffe0', 1], [1, '#6ff5c8', 0]])); // strands (own box)
section('defs');

// ---------- sky ----------
B(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
B(`<ellipse cx="1220" cy="36" rx="600" ry="160" fill="url(#gT)" fill-opacity=".14"/>`);   // glow under the high arc
B(`<ellipse cx="40" cy="250" rx="330" ry="250" fill="url(#gT)" fill-opacity=".15"/>`);     // left tail: a soft teal wash for the sidebar
section('sky');

// ---------- landscape profiles (needed early to cull stars) ----------
function ridge(name, ctrl, levels, amp, decay) {
  const r = stream('ridge/' + name); let pts = ctrl.map(p => p.slice()), a = amp;
  for (let l = 0; l < levels; l++) { const nx = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; nx.push([(x0 + x1) / 2 + (x1 - x0) * r(-0.12, 0.12), (y0 + y1) / 2 + r(-1, 1) * a], pts[i + 1]); } pts = nx; a *= decay; }
  return pts;
}
const L1 = ridge('L1', [[-40, 478], [40, 462], [110, 444], [170, 432], [230, 450], [290, 438], [350, 458], [420, 486], [500, 520], [580, 544], [680, 553], [800, 549], [920, 556], [1040, 548], [1130, 532], [1200, 506], [1260, 478], [1310, 464], [1360, 446], [1410, 428], [1450, 422], [1490, 440], [1535, 452], [1580, 438], [1640, 450]], 4, 9, 0.55);
const L1y = interp(L1);
const n2 = fbm('L2', 260, 3);
const L2base = x => 576 + 12 * Math.sin(x / 170 + 0.6) + 7 * Math.sin(x / 83 + 2.3) + 9 * n2(x) - 26 * smooth(560, 80, x) - 22 * smooth(1180, 1580, x);
const MX = 1368, MY = 196, MR = 32;
const inColumn = (x, y) => x > 590 && x < 1250 && y > 170 && y < 830;

// ---------- stars: static ones merged into a few paths of round dots; six twinkling groups ----------
const twinkle = [];
{
  const r = stream('stars'), buckets = new Map(), tw = [], glows = [];
  for (let i = 0; i < 500; i++) {
    const x = r(-10, 1610), y = 600 * Math.pow(r(), 1.3), top = Math.min(L1y(x), L2base(x) - 8);
    const m = Math.pow(r(), 2.6), col = r();
    if (y > top - 3) continue;
    if (Math.hypot(x - MX, y - MY) < 44) continue;
    let a = (0.3 + 0.7 * m) * (0.3 + 0.7 * smooth(top - 6, top - 230, y));
    const inCol = x > 590 && x < 1250 && y > 170 && y < 610;
    if (inCol) a *= 0.5;
    let s = m > 0.86 ? 2.1 : m > 0.55 ? 1.6 : m > 0.25 ? 1.2 : 0.9;
    if (inCol) s = Math.min(s, 1.2);
    if (!inCol && m > 0.42 && tw.length < 42 && y < top - 50 && Math.hypot(x - MX, y - MY) > 80) { tw.push([x, y, s, a]); continue; }
    if (m > 0.93 && !inCol && glows.length < 4) glows.push([x, y, s]);
    const ab = a > 0.72 ? 0.85 : a > 0.45 ? 0.6 : a > 0.25 ? 0.38 : 0.2;
    const c = col < 0.93 ? '#dfe8ff' : '#ffe2c2';
    const key = `${s}|${ab}|${c}`; if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push([x, y]);
  }
  const dots = list => { list.sort((p, q) => p[0] - q[0]); let s = '', px = 0, py = 0; list.forEach(([x, y], i) => { x = Math.round(x); y = Math.round(y); s += i ? `m${nums([f(x - px, 0), f(y - py, 0)])}h0` : `M${nums([f(x, 0), f(y, 0)])}h0`; px = x; py = y; }); return s; };
  B(`<g fill="none" stroke-linecap="round">${[...buckets].map(([k, ps]) => { const [s, ab, c] = k.split('|'); return `<path d="${dots(ps)}" stroke="${c}" stroke-width="${s}" stroke-opacity="${ab}"/>`; }).join('')}</g>`);
  B(glows.map(([x, y, s]) => `<circle cx="${f(x, 0)}" cy="${f(y, 0)}" r="${f(3 + s * 1.6)}" fill="url(#gB)" fill-opacity=".35"/>`).join(''));
  // twinkling: six groups, each one path of dots spread over the sky (so each group fades by small steps)
  const groups = [[], [], [], [], [], []];
  tw.forEach((p, i) => groups[i % 6].push(p));
  const durs = [6, 7, 8, 9, 10, 11], lags = [1.5, 4.5, 2, 6.75, 3.5, 8.25];
  const boxOf = ps => [0, 1].map(j => Math.max(...ps.map(p => p[j])) - Math.min(...ps.map(p => p[j])) + 2.2);
  B(`<g fill="none" stroke="#eef3ff" stroke-linecap="round">${groups.map((g, k) => `<path class="${anim('t' + (k + 1), boxOf(g), ['tw', durs[k], lags[k]])}" d="${dots(g.map(p => p.slice(0, 2)))}" stroke-width="${f(1.7 + 0.12 * (k % 3), 2)}" stroke-opacity="${f(0.8 + 0.03 * k, 2)}"/>`).join('')}</g>`);
}
section('stars');

// ---------- aurora ----------
// A curtain is a wavy base line, cut into near-straight runs (split at folds). Each run is drawn in its own frame:
// u 0..100 spans the run along its chord, v=0 is the foot, v=-200 the top, rays stay vertical (plus a lean). In that
// frame every run can share the same gradients: a soft elliptical glow (aG, radial: one bright bump per run whose
// tails cross-fade with the neighbours', so brightness can change from run to run without seams) and the ray fade
// (aR, linear: bright foot, fading up). Per run that is three draws: the glow and two layers of tapered rays.
function curtain(name, ctrl, o) {
  const r = stream('aurora/' + name), wv = o.wave || [0, 1, 0, 1], tl = Math.tan(o.lean * Math.PI / 180);
  const fine = resample(catmull(ctrl, 40), 1).map(([x, y], i) => [x, y + wv[0] * Math.sin(i / wv[1]) + wv[2] * Math.sin(i / wv[3] + 1.3)]);
  const nP = valueNoise(name + 'P', o.patch), nR = valueNoise(name + 'R', 23), nG = valueNoise(name + 'G', o.patch * 1.7);
  // stretches between folds (x keeps one direction), then greedy near-straight runs inside each stretch
  const stretches = []; let s0 = 0;
  for (let i = 1; i < fine.length - 1; i++) { const d0 = fine[i][0] - fine[i - 1][0], d1 = fine[i + 1][0] - fine[i][0]; if (d0 * d1 < 0 && Math.abs(d1) > 0.02) { stretches.push([s0, i]); s0 = i; } }
  stretches.push([s0, fine.length - 1]);
  const runs = [];
  for (const [a, b] of stretches) {
    for (let s = a; s < b;) {
      let best = Math.min(b, s + 1);
      for (let e = s + 2; e <= b; e++) {
        const [xa, ya] = fine[s], [xb, yb] = fine[e]; if (Math.abs(xb - xa) < 1e-6) continue; const k = (yb - ya) / (xb - xa);
        let dev = 0; for (let i = s; i <= e; i++) dev = Math.max(dev, Math.abs(fine[i][1] - (ya + k * (fine[i][0] - xa))));
        if (dev > o.dev || Math.abs(xb - xa) > o.maxRun) break; best = e;
      }
      if (b - best < 12 && best < b) best = b; // no slivers at a stretch end
      runs.push([s, best, a, b]); s = best;
    }
  }
  const sheets = [], raysA = [], raysB = [];
  for (const [s, e, a, b] of runs) {
    let [xa, ya] = fine[s], [xb, yb] = fine[e];
    if (Math.abs(xb - xa) < 12) continue; // fold tips
    if (xb < xa) { [xa, xb] = [xb, xa]; [ya, yb] = [yb, ya]; }
    const xm = (xa + xb) / 2, I = o.intensity(xm); if (I < 0.04) continue;
    const Lx = xb - xa, k = (yb - ya) / Lx, sc = o.height(xm) / 200, c = -sc * tl, su = Lx / 100;
    const T = mtx(su, k * su, c, sc, xa, ya);
    const local = ([x, y]) => { const v = ((y - ya) - k * (x - xa)) / (sc - k * c); return [((x - xa) - c * v) / su, v]; };
    // the foot in this frame: the run itself plus half a run either side, but never round a fold
    const ext = Math.round((e - s) * 0.55), i0 = Math.max(a, s - ext), i1 = Math.min(b, e + ext);
    const foot = fine.slice(i0, i1 + 1).map(local).sort((p, q) => p[0] - q[0]), vb = interp(foot);
    const footAt = u => (u < foot[0][0] || u > foot[foot.length - 1][0]) ? 0 : vb(u);
    // the glow: one soft ellipse per run, centred above the foot (its own box carries the radial fade, no edges)
    const lvl = I * (0.55 + 0.45 * smooth(-0.7, 0.5, nG(xm))) * o.gain;
    sheets.push([[su, k * su, c, sc, xa, ya], null, clamp(o.sheet * lvl, 0, 1)]);
    // rays: tapered streaks standing on the foot; density and height follow the patch noise
    // (feet start 12 below the foot line and fade in, each a little higher or lower, so the lower border is soft)
    let ra = '', rb = '';
    const ray = (x, w, h, dv) => { const u = (x - xa) / su, wl = w / su, base = footAt(u) + 12 + dv; return `M${nums([f(u), f(base, 0)])}l${nums([f(wl * 0.36), f(-h, 0)])}h${f(wl * 0.28)}l${nums([f(wl * 0.36), f(h, 0)])}z`; };
    const qAt = x => smooth(-0.55, 0.45, nP(x)) * (0.75 + 0.25 * nR(x)), dens = x => 0.35 + 0.65 * clamp(o.intensity(x) / (o.peak ?? 1), 0, 1);
    for (let x = xa + r(0, 3); x < xb; x += r(o.veilStep[0], o.veilStep[1])) { // veil streaks: wide, overlapping
      const q = qAt(x); if (r() > (0.45 + 0.55 * q) * dens(x)) continue; // sparser where the curtain is dim
      rb += ray(x, r(3, 9), 200 * clamp((0.3 + 0.7 * Math.pow(r(), 1.2)) * (0.7 + 0.4 * q), 0.22, 1), r(-3, 3));
    }
    for (let x = xa + r(0, 6); x < xb; x += r(o.rayStep[0], o.rayStep[1])) { // bright rays: thin, where it is strong
      const q = qAt(x); if (r() > (0.15 + 0.85 * q) * dens(x)) continue;
      ra += ray(x, r(1, 2.8), 200 * clamp((0.35 + 0.65 * Math.pow(r(), 1.1)) * (0.75 + 0.35 * q), 0.25, 1), r(-2, 2));
    }
    if (ra) raysA.push([T, ra, clamp(o.rayA * lvl, 0, 1)]);
    if (rb) raysB.push([T, rb, clamp(o.rayB * lvl, 0, 1)]);
  }
  // a glow ellipse (local centre 50,-63, radii 100,127) through the run's matrix is still an ellipse: draw it as one,
  // rotated but not skewed (a skewed gradient fill is much slower to draw); its radial gradient fits it the same way
  const glow = ([a, b, c, d, e, g], op) => {
    const cx = a * 50 + c * -63 + e, cy = b * 50 + d * -63 + g, A = [[a * 100, c * 127], [b * 100, d * 127]];
    // SVD of the 2x2 shape matrix: radii are its singular values, the angle is that of its first left singular vector
    const E = (A[0][0] + A[1][1]) / 2, F = (A[0][0] - A[1][1]) / 2, G = (A[1][0] + A[0][1]) / 2, Hh = (A[1][0] - A[0][1]) / 2;
    const Q = Math.hypot(E, Hh), R = Math.hypot(F, G), s1 = Q + R, s2 = Math.abs(Q - R), a1 = Math.atan2(G, F), a2 = Math.atan2(Hh, E), th = (a2 + a1) / 2;
    return `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(s1)}" ry="${f(s2)}" transform="rotate(${f(th * 180 / Math.PI, 2)} ${f(cx)} ${f(cy)})"${fo(op)}/>`;
  };
  const P = list => list.map(([T, d, op]) => d ? `<path transform="${T}" d="${d}"${fo(op)}/>` : glow(T, op)).join('');
  return { sheets: P(sheets), raysA: P(raysA), raysB: P(raysB), runs: runs.length, fine };
}
const nUA = valueNoise('uaI', 150);
let upperFine;
if (!OPT.has('upper')) {
  const cu = curtain('upper', [[-160, 352], [-40, 330], [80, 318], [170, 308], [250, 294], [305, 280], [288, 292], [330, 292], [395, 268], [450, 240], [505, 214], [580, 190], [640, 177], [740, 160], [860, 146], [960, 136], [1030, 124], [1050, 118], [1030, 132], [1070, 140], [1150, 130], [1250, 117], [1330, 106], [1350, 100], [1338, 112], [1380, 116], [1470, 104], [1560, 99], [1720, 94]], {
    lean: -2, dev: 6, maxRun: 330, patch: 90, peak: 0.95, veilStep: [3.5, 7.5], rayStep: [5, 11], wave: [6, 72, 1.6, 29], gain: 1,
    sheet: 0.62, rayA: 0.64, rayB: 0.3,
    intensity: x => interp([[-200, 0.38], [300, 0.38], [430, 0.44], [560, 0.3], [620, 0.24], [780, 0.26], [960, 0.46], [1180, 0.66], [1400, 0.9], [1800, 0.95]])(x) * (0.82 + 0.18 * nUA(x)),
    height: x => 180 + 30 * Math.sin(x / 130),
  });
  upperFine = cu.fine;
  B(`<g fill="url(#aS)">${cu.sheets}</g><g fill="url(#aR)">${cu.raysB}${cu.raysA}</g>`);
}
section('aurora-upper');

// ---------- moon ----------
B(`<circle cx="${MX}" cy="${MY}" r="200" fill="url(#gB)" fill-opacity=".11"/><circle cx="${MX}" cy="${MY}" r="120" fill="url(#gB)" fill-opacity=".3"/><circle cx="${MX + 12}" cy="${MY + 8}" r="50" fill="url(#gW)" fill-opacity=".4"/>`);
B(`<circle cx="${MX}" cy="${MY}" r="${MR}" fill="#0e1836" fill-opacity=".8"/><circle cx="${MX}" cy="${MY}" r="${MR}" fill="#9fb2d4" fill-opacity=".07"/>`); // the dark side hides the halo; faint earthshine
B(`<path d="M0 -${MR}A${MR} ${MR} 0 0 1 0 ${MR}A${f(MR * 0.36)} ${MR} 0 0 0 0 -${MR}z" fill="#f1f5ff" transform="translate(${MX} ${MY}) rotate(35)"/>`);
section('moon');

// canopy outline: a run of conifer tips standing on base(x); valleys sit where neighbouring flanks cross
function canopy(r, x0, x1, base, hFn, wr, gap, jag, pad = 12) {
  const T = []; for (let x = x0; x < x1;) { const h = hFn(x) * r(0.6, 1.25), w = h * wr * r(0.8, 1.25); T.push({ x, h, w, b: base(x) }); x += gap(x) * r(0.45, 1.1); }
  const pts = [[x0 - 6, base(x0) + pad]];
  const flank = (ax, ay, bx, by, w) => {
    if (!jag || Math.abs(by - ay) < jag) return;
    const n = Math.min(3, Math.floor(Math.abs(by - ay) / jag));
    for (let k = 1; k <= n; k++) { const t = k / (n + 1) + r(-0.06, 0.06), px = lerp(ax, bx, t), py = lerp(ay, by, t); pts.push([px + w * r(0.1, 0.2), py + w * 0.08], [px - w * r(0.02, 0.08), py + w * 0.16]); }
  };
  for (let i = 0; i < T.length; i++) {
    const t = T[i]; if (i === 0) pts.push([t.x - t.w, t.b]);
    pts.push([t.x, t.b - t.h]);
    if (i < T.length - 1) {
      const u = T[i + 1], kt = t.h / t.w, ku = u.h / u.w;
      const X = ((u.b - u.h) - (t.b - t.h) + t.x * kt + u.x * ku) / (kt + ku), Y = (t.b - t.h) + (X - t.x) * kt;
      if (Y > Math.max(t.b, u.b) - 1) { flank(t.x, t.b - t.h, t.x + t.w, t.b, t.w); pts.push([t.x + t.w, t.b], [u.x - u.w, u.b]); }
      else { flank(t.x, t.b - t.h, X, Y, t.w); pts.push([X, Y]); }
    } else { flank(t.x, t.b - t.h, t.x + t.w, t.b, t.w); pts.push([t.x + t.w, t.b]); }
  }
  pts.push([x1 + 6, base(x1) + pad]);
  return pts;
}

// ---------- the far scene: right curtain, mountains, hills, far shore (all mirrored again in the lake) ----------
// Shapes live in <defs> without a fill; the sky copy and the mirrored lake copy pick their own (darker) fills.
let farCurt = { sheets: '', raysA: '', raysB: '' }, ghost = { sheets: '', raysA: '', raysB: '' };
if (!OPT.has('far-curtains')) {
  ghost = curtain('ghost', [[1200, 418], [1270, 410], [1340, 398], [1420, 392], [1470, 384], [1452, 396], [1490, 404], [1560, 398], [1650, 392], [1720, 388]], {
    lean: 9, dev: 5, maxRun: 200, patch: 60, veilStep: [5, 10], rayStep: [7, 14], gain: 1,
    sheet: 0.42, rayA: 0.34, rayB: 0.2,
    intensity: x => smooth(1260, 1360, x),
    height: x => 150 + 20 * Math.sin(x / 50),
  });
  farCurt = curtain('right', [[1150, 474], [1210, 464], [1262, 450], [1300, 436], [1324, 430], [1302, 446], [1318, 460], [1376, 460], [1440, 450], [1500, 441], [1548, 436], [1574, 444], [1552, 456], [1584, 466], [1640, 462], [1720, 456]], {
    lean: 7, dev: 4, maxRun: 150, patch: 70, veilStep: [3, 6], rayStep: [3.5, 7.5], gain: 1,
    sheet: 0.8, rayA: 0.85, rayB: 0.42,
    intensity: x => smooth(1250, 1360, x),
    height: x => 210 - 30 * smooth(1450, 1700, x),
  });
}
D(`<g id="cS">${farCurt.sheets}</g><g id="cR">${farCurt.raysA}</g>`);
D(linU('gFar', 415, 600, [[0, '#23496a'], [0.22, '#1d3f5c'], [0.5, '#173550'], [1, '#1b3d57']]));
D(linU('gFarR', 415, 600, [[0, '#0c1e2f'], [0.45, '#11283c'], [1, '#183549']]));
D(linU('gHill', 515, 600, [[0, '#0e2437'], [0.6, '#10283d'], [1, '#14344b']]));
D(linU('gHillR', 515, 600, [[0, '#0a1b2a'], [1, '#112a3e']]));
{
  D(`<path id="mtn" d="${polyD([...L1, [1650, 600], [-50, 600]], 0)}"/>`);
  const r = stream('hills');
  D(`<path id="hil" d="${polyD([...canopy(r, -40, 1650, x => L2base(x) + 4, () => 9.5, 0.42, () => 12, 0), [1660, 600], [-50, 600]].map(([x, y]) => [x, Math.min(y, 600)]), 0)}"/>`);
  const rs = stream('shore'), n3 = fbm('shore', 120, 3);
  const top = canopy(rs, 250, 1480, x => 601.5 + 1.2 * n3(x * 3), x => 9 + 24 * Math.pow(Math.max(0, n3(x) + 0.35), 1.1) + 5 * smooth(800, 300, x), 0.27, () => 7, 9);
  D(`<path id="sho" d="${polyD([...top, [1490, 600], [240, 600]].map(([x, y]) => [x, Math.min(y, 600)]), 0)}"/>`);
}
B(`<ellipse cx="1440" cy="370" rx="330" ry="170" fill="url(#gT)" fill-opacity=".16"/><ellipse cx="1420" cy="270" rx="250" ry="90" fill="url(#gV)" fill-opacity=".1"/>`);
B(`<g fill="url(#aS)">${ghost.sheets}<use href="#cS"/></g><g fill="url(#aV)">${ghost.raysB}${farCurt.raysB}</g><g fill="url(#aR)">${ghost.raysA}<use href="#cR"/></g>`);
// shimmering strands: a few thin rays over the right curtain, in the sky only (the lake copy stays still)
{
  const r = stream('strands'), out = [];
  const spots = [[1300, 446, 150], [1338, 452, 120], [1392, 456, 165], [1430, 450, 140], [1468, 444, 170], [1512, 439, 150], [1546, 436, 130], [1584, 462, 140], [1548, 99, 110], [1590, 97, 100]];
  for (let g = 0; g < 5; g++) {
    let d = ''; const xs = [], ys = [];
    for (const [x, y, h] of [spots[g * 2], spots[g * 2 + 1]]) { const w = r(1.6, 2.6), sk = Math.tan(7 * Math.PI / 180) * h * (y > 300 ? 1 : 0); d += `M${nums([f(x), f(y + 2, 0)])}l${nums([f(w * 0.3 + sk), f(-h, 0)])}h${f(w * 0.4)}l${nums([f(w * 0.3 - sk), f(h, 0)])}z`; xs.push(x, x + w + sk); ys.push(y + 2, y + 2 - h); }
    out.push(`<path class="${anim('s' + (g + 1), [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)], ['au', [8, 9, 10, 11, 12][g], [2, 5.5, 1, 7.75, 3.75][g]])}" d="${d}" fill-opacity="${f(0.5 + 0.06 * g, 2)}"/>`);
  }
  B(`<g fill="url(#aA)">${out.join('')}</g>`);
}

B(`<ellipse cx="1430" cy="505" rx="380" ry="95" fill="url(#gT)" fill-opacity=".14"/>`);
B(`<use href="#mtn" fill="url(#gFar)"/>`);
B(`<path d="${polyD(L1.filter(([x]) => x > 1170), 0, false)}" fill="none" stroke="#62d6b8" stroke-width="1.1" stroke-opacity=".26"/><path d="${polyD(L1.filter(([x]) => x < 470), 0, false)}" fill="none" stroke="#5fc7b5" stroke-width="1" stroke-opacity=".14"/>`);
B(`<ellipse cx="300" cy="552" rx="380" ry="34" fill="url(#gM)" fill-opacity=".14"/><ellipse cx="1350" cy="538" rx="360" ry="36" fill="url(#gM)" fill-opacity=".15"/><ellipse cx="880" cy="562" rx="430" ry="24" fill="url(#gM)" fill-opacity=".07"/>`);
B(`<use href="#hil" fill="url(#gHill)"/><use href="#sho" fill="#071420"/>`);
section('far scene');



// ---------- conifers ----------
// A's fir: curved branch tops (quadratic), serrated hanging needle tufts underneath, tier height growing with branch
// length (a finely tufted spire, broad drooping skirts), each side drawn with its own randomness.
function fir(r, x0, yb, h, w, o = {}) {
  const spire = o.spire ?? 0.012, yTop = yb - h, ex = o.ex ?? 1.06, irr = o.irr ?? 0.35, droop = o.droop ?? 0.3, tierPx = o.tierPx ?? 22;
  const lean = (o.lean ?? 0.05) * r(-1, 1) * w, tX = tt => x0 + lean * (1 - tt) * (1 - tt);
  const bl = Array.from({ length: 9 }, () => r(-1, 1)), bulge = o.bulge ?? 0.14;
  const env = tt => { const u = tt * 8, i = Math.min(7, Math.floor(u)), fr = u - i, s = fr * fr * (3 - 2 * fr); return 1 + bulge * (bl[i] * (1 - s) + bl[i + 1] * s); };
  const tuftMax = o.tufts ?? 3;
  const side = s => {
    const pts = [[tX(0), yTop]];
    let prev = pts[0], tt = spire;
    for (;;) {
      const sp = tierPx * (0.22 + tt) * r(0.75, 1.3), tc = tt + (sp / h) * r(0.2, 0.6);
      if (tc >= 1) break;
      const y = yTop + tc * h, tx = tX(tc);
      let L = w * (0.04 + 0.96 * Math.pow(tc, ex)) * env(tc) * (1 + irr * r(-1, 1));
      if (r() < (o.gap ?? 0.1)) L *= r(0.35, 0.65);
      L = Math.max(L, 1.5);
      const d = L * droop * lerp(0.5, 1.45, Math.pow(tc, 1.6)) * r(0.6, 1.3), tip = [tx + s * L, y + d], hang = L > w * 0.3 ? 1.6 : 1;
      if (o.lines) pts.push(tip); else {
        const c = [lerp(prev[0], tip[0], 0.4), lerp(prev[1], tip[1], 0.4) - sp * r(0, 0.15)];
        pts.push([tip[0], tip[1], c[0], c[1]]);
        if (o.rim && s === o.rim.side && tc < o.rim.upTo) { // a sliver just above this branch's top edge (the body covers its inside)
          const th = o.rim.th * (1 - 0.45 * tc / o.rim.upTo), ox = s * th * 0.35;
          o.rim.out.push(pathD([prev, tip, [tip[0] + ox, tip[1] - th * 0.6], [c[0] + ox, c[1] - th], [prev[0] + ox, prev[1] - th]], 0));
        }
      }
      const notch = o.lines ? [tx + s * L * r(0.3, 0.62), y + d * 0.35 + sp * r(0.45, 0.85)] : [tx + s * L * r(0.3, 0.62), y + d * 0.12 + sp * r(0.22, 0.5)];
      const m = Math.min(tuftMax, L > w * 0.3 ? 3 : L > w * 0.1 ? 2 : 1);
      for (let j = 0; j < m; j++) {
        const a = (j + r(0.35, 0.65)) / (m + 0.4);
        pts.push([lerp(tip[0], notch[0], a), lerp(tip[1], notch[1], a) + sp * r(0.15, 0.45) * hang]);
        if (j < m - 1) { const b = (j + 1) / (m + 0.4); pts.push([lerp(tip[0], notch[0], b), lerp(tip[1], notch[1], b) + sp * r(-0.05, 0.08)]); }
      }
      pts.push(notch);
      prev = notch;
      tt += sp / h;
    }
    return pts;
  };
  const right = side(1), left = side(-1), bw = Math.max(1, w * 0.05);
  return [[tX(1) - bw, yb + (o.sink ?? 0)], ...reversePts(left), ...right.slice(1), [tX(1) + bw, yb + (o.sink ?? 0)]];
}

// ---------- the lake ----------
const WLl = x => 600 + Math.max(0, 560 - x) * 0.2;   // left bank waterline: y = 712 - 0.2x
const WLr = x => 600 + Math.max(0, x - 1220) * 0.17; // right bank waterline: y = 392.6 + 0.17x
// four spruce symbols (height 100, foot at 0) with natural tiers, for the bank forests
{
  const r = stream('banksyms');
  const shapes = [[17, 18.5, 0.3], [21, 20, 0.32], [15, 17.5, 0.34], [23, 21, 0.3]];
  const foot = pts => pts.map(q => [q[0], Math.min(q[1], 0), ...q.slice(2)]); // nothing hangs below the trunk foot
  shapes.forEach(([w, tp, dr], k) => D(`<path id="s${k}" d="${pathD(foot(fir(r, 0, 0, 100, w, { tierPx: tp, droop: dr, irr: 0.3, ex: 1.02, gap: 0.12, bulge: 0.12, tufts: 1, spire: 0.03, lines: true })), 1)}"/>`));
  for (const k of [4, 5, 6]) D(`<path id="s${k}" d="${pathD(foot(fir(r, 0, 0, 100, 12, { tierPx: 9.5, droop: 0.38, irr: 0.34, ex: 1.05, gap: 0.12, bulge: 0.08, tufts: 2, spire: 0.02 })), 1)}"/>`); // three spires
}
// returns [trees whose reflections show, the rest]: small trees and those behind the framing firs are not mirrored
function bankUses(name, x0, x1, base, hFn, setback, spacing, spires, mirror) {
  const r = stream('bank/' + name), out = [], rest = [], nz = valueNoise('bankh/' + name, 70);
  const put = (x, h, sym) => {
    const by = base(x) - r(setback[0], setback[1]);
    if (x + 0.24 * h > 600 && x - 0.24 * h < 1240) h = Math.min(h, by - 562); // keep the text column's shore low
    if (h < 8) return;
    const sy = h / 100, sx = sy * r(0.82, 1.15) * (r() < 0.5 ? -1 : 1), u = `<use href="#s${sym ?? r.int(4)}" transform="${mtx(sx, 0, 0, sy, x, by)}"/>`;
    (mirror(x, h) ? out : rest).push(u);
  };
  for (let x = x0; x < x1;) {
    const h = hFn(x) * r(0.75, 1.15) * (0.8 + 0.4 * nz(x));
    if (r() < 0.05) { x += h * 0.4; continue; }
    put(x, h);
    x += Math.max(5, h * spacing * r(0.65, 1.3));
  }
  for (const [x, h, k] of spires) put(x, h, k);
  return [out.join(''), rest.join('')];
}
// left bank: back row 90-160 tall with three spires, tapering to nothing taller than y 560 at x 600
const lbH = x => interp([[-40, 150], [240, 150], [420, 120], [520, 92], [560, 56], [600, 26]])(x);
const rbH = x => interp([[1180, 26], [1240, 36], [1300, 80], [1400, 120], [1660, 135]])(x);
const [lbM, lbN] = bankUses('lB', -40, 540, WLl, lbH, [16, 34], 0.3, [[244, 220, 4], [372, 196, 5], [462, 184, 6]], (x, h) => x > 210 && h > 64);
const [rbM, rbN] = bankUses('rB', 1236, 1660, WLr, rbH, [12, 28], 0.3, [[1338, 196, 6], [1430, 182, 4]], (x, h) => x < 1500 && h > 60);
D(`<g id="lbB">${lbM}</g><g id="rbB">${rbM}</g>`);
{
  const lb = x => (30 + Math.min(110, Math.max(0, 560 - x) * 0.3)) * (0.3 + 0.7 * smooth(556, 470, x)), rb = x => 22 + Math.min(100, Math.max(0, x - 1220) * 0.26);
  const ground = (name, x0, x1, wl) => { const r = stream('ground/' + name); const top = canopy(r, x0, x1, x => wl(x) - 1.5, () => 6, 0.75, () => 5, 0, 0); const n = 8; return polyD(cw([...top, ...Array.from({ length: n + 1 }, (_, i) => { const x = x1 + 6 - (x1 - x0 + 12) * i / n; return [x, wl(x) + 0.6]; })]), 0); };
  // front rows: C's treeline, one continuous outline of small tiered conifers per bank (cheap), on the waterline
  const front = (name, x0, x1, wl, hFn) => {
    const r = stream('front/' + name), g = x => wl(x) - 2, pts = [];
    let x = x0, y = g(x) - hFn(x) * 0.5; pts.push([x, y]);
    while (x < x1) {
      let h = hFn(x) * r(0.62, 1.08); if (r() < 0.08) h *= r(1.2, 1.45);
      const w = h * r(0.24, 0.32), gy = g(x + w * 0.5), tipY = gy - h, fr = clamp((y - tipY) / h, 0.04, 1), cx = x + w * fr;
      const k = clamp(Math.round(h / 12), 2, 6), st = h / (k + 1);
      for (let j = k; j >= 1; j--) { const u = j / (k + 1); if (u >= fr) continue; const ww = w * u * r(0.85, 1.15); pts.push([cx - ww, tipY + h * u + st * r(0, 0.3)], [cx - ww * 0.42, tipY + h * u - st * 0.5]); }
      pts.push([cx + r(-0.4, 0.4), tipY]);
      const v = r(0.22, 0.55);
      for (let j = 1; j <= k; j++) { const u = j / (k + 1); if (u > v) break; const ww = w * u * r(0.85, 1.15); pts.push([cx + ww * 0.42, tipY + h * u - st * 0.5], [cx + ww, tipY + h * u + st * r(0, 0.3)]); }
      x = cx + w * v; y = tipY + h * v; pts.push([x, y]);
    }
    pts.push([x1 + 8, wl(x1 + 8) + 1], [x0 - 8, wl(x0 - 8) + 1]);
    return polyD(cw(pts), 0);
  };
  // (only the sloping stretch of each bank is mirrored about its own line; the flat ends meet the far shore)
  D(`<path id="lgG" d="${ground('l', -50, 556, WLl)}${front('l', -40, 552, WLl, lb)}"/>`);
  D(`<path id="rgG" d="${ground('r', 1226, 1660, WLr)}${front('r', 1232, 1660, WLr, rb)}"/>`);
}
B(`<rect y="${WL}" width="${W}" height="${H - WL}" fill="url(#water)"/>`);
// reflections: the far scene mirrored about the far waterline with darker fills, then the banks about theirs
B(`<g transform="matrix(1 0 0 -1 0 ${2 * WL})"><ellipse cx="1430" cy="505" rx="380" ry="95" fill="url(#gT)" fill-opacity=".1"/><use href="#cS" fill="url(#aSr)"/><use href="#cR" fill="url(#aRr)"/><use href="#mtn" fill="url(#gFarR)"/><use href="#hil" fill="url(#gHillR)"/><use href="#sho" fill="#040e18"/></g>`);
B(`<g fill="#040c14"><use href="#lbB" transform="matrix(1 -.4 0 -1 0 1424)"/><use href="#lgG" transform="matrix(1 -.4 0 -1 0 1424)"/><use href="#rbB" transform="matrix(1 .34 0 -1 0 785.2)"/><use href="#rgG" transform="matrix(1 .34 0 -1 0 785.2)"/></g>`);
B(`<ellipse cx="${MX}" cy="712" rx="30" ry="108" fill="url(#gB)" fill-opacity=".1"/>`);
section('lake');

// ripples: faint light streaks and darker gaps that break the mirror
{
  const r = stream('ripples'), sets = new Map();
  const add = (key, d) => { if (!sets.has(key)) sets.set(key, []); sets.get(key).push(d); };
  const lit = (x, y) => Math.max(smooth(1190, 1290, x) * smooth(705, 760, y) * smooth(1000, 900, y), 0.45 * smooth(700, 640, y), 0.16);
  const lens = (x, y, L, t) => `M${nums([f(x, 0), f(y)])}l${nums([f(L / 2, 0), f(-t * 0.6)])} ${nums([f(L / 2, 0), f(t * 0.6)])} ${nums([f(-L / 2, 0), f(t * 0.6)])}z`;
  for (let k = 0; k < 52; k++) {
    const y = WL + 3 + 395 * Math.pow((k + r(0, 0.8)) / 52, 1.5), df = (y - WL) / 400;
    for (let n = Math.round(r(2, 5)); n > 0; n--) {
      const x = r(-20, 1600), L = (10 + 200 * df) * r(0.3, 1), t = 0.7 + 2.2 * df, li = lit(x + L / 2, y);
      const inCol = x + L > 580 && x < 1260 && y < 830, inAur = li > 0.5 && x > 1180;
      if (y > 862 && x + L > 570 && x < 1270) continue; // keep the prompt box band plain
      if (r() < 0.6) {
        if (r() > li + 0.25) continue;
        const op = Math.min(inCol ? 0.07 : 0.3, 0.05 + 0.24 * li);
        add(`${inAur ? '#86f0cf' : '#93b8d8'}|${op < 0.1 ? 0.07 : op < 0.17 ? 0.13 : 0.22}`, lens(x, y, L, t));
      } else add(`#02080f|${inAur ? 0.55 : 0.32}`, lens(x, y, L * 1.2, t * 1.3));
    }
  }
  // the open water in front of the text column: three long, very faint ripple lenses
  add('#93b8d8|0.05', lens(640, 772, 330, 1.6) + lens(860, 806, 360, 1.8) + lens(700, 842, 300, 2));
  B(`<g>${[...sets].map(([k, ds]) => { const [c, op] = k.split('|'); return `<path d="${ds.join('')}" fill="${c}" fill-opacity="${op}"/>`; }).join('')}</g>`);
  D(`<linearGradient id="wlg" x1="300" y1="0" x2="1460" y2="0" gradientUnits="userSpaceOnUse">${stopsXML([[0, '#6b98b2', 0.3], [0.22, '#6b98b2', 0.3], [0.3, '#6b98b2', 0.16], [0.7, '#6b98b2', 0.16], [0.8, '#6b98b2', 0.3], [1, '#6b98b2', 0.3]])}</linearGradient>`);
  B(`<path d="M300 600.6H1460" stroke="url(#wlg)" stroke-width=".9"/>`); // the far waterline: brighter at the banks, fainter in front of the text
  // moon glints: static streaks plus eight that shimmer slowly (never lower than .35)
  const st = [], an = [];
  for (let i = 0; i < 52; i++) {
    const y = 630 + 190 * Math.pow(r(), 1.2), spread = 5 + (y - 630) * 0.24, x = MX + r(-1, 1) * spread * Math.pow(r(), 0.6);
    const L = 2 + (y - 630) * 0.05 + r(0, 5), th = 0.8 + (y - 630) * 0.004, d = `M${nums([f(x - L / 2), f(y)])}h${f(L)}`;
    if (i < 8) an.push(`<path class="${anim('g' + (i + 1), [L + th, th], ['gl', [3.5, 4, 4.5, 5, 5.5, 4, 5, 3.5][i], [0.5, 2.25, 1, 3.75, 1.5, 3, 0.25, 2.75][i]])}" d="${d}" stroke-width="${f(th)}" stroke-opacity="${f(r(0.35, 0.6), 2)}"/>`); else st.push(d);
  }
  B(`<g fill="none" stroke="#e6eeff" stroke-linecap="round"><path d="${st.join('')}" stroke-width="1" stroke-opacity=".22"/>${an.join('')}</g>`);
}
section('ripples');

// drifting shore mist (one band, slow)
B(`<g class="${anim('m1', [1560, 32], ['mi', 96, 0])}"><ellipse cx="420" cy="598" rx="300" ry="16" fill="url(#gM)" fill-opacity=".2"/><ellipse cx="1060" cy="603" rx="340" ry="13" fill="url(#gM)" fill-opacity=".1"/><ellipse cx="1420" cy="604" rx="260" ry="15" fill="url(#gM)" fill-opacity=".2"/></g>`);

// A's fog: overlapping soft ellipses laid along a line
function fogAlong(name, base, o) {
  const r = stream('fog/' + name), out = [];
  for (let x = o.x0; x <= o.x1; x += r(0.7, 1.3) * o.step) {
    const a = o.alpha(x) * r(0.8, 1.1); if (a < 0.015) continue;
    const rx = r(o.rx[0], o.rx[1]), ry = r(o.ry[0], o.ry[1]), cy = base(x) + o.dy + r(-o.jy, o.jy);
    const ang = Math.atan((base(x + 40) - base(x - 40)) / 80) * 57.3;
    out.push(`<ellipse cx="${f(x, 0)}" cy="${f(cy, 0)}" rx="${f(rx, 0)}" ry="${f(ry, 0)}"${Math.abs(ang) > 0.5 ? ` transform="rotate(${f(ang)} ${f(x, 0)} ${f(cy, 0)})"` : ''}${fo(a)}/>`);
  }
  return out.join('');
}
// banks: faint moonlit rim on the back rows, back rows, a mist layer among the trunks, front rows and ground
B(`<g fill="#0a1824">${lbN}<use href="#lbB"/>${rbN}<use href="#rbB"/></g>`);
B(`<g fill="url(#gM)">${fogAlong('trunksL', x => WLl(x) - 26, { x0: -20, x1: 600, step: 90, rx: [70, 120], ry: [12, 18], dy: 0, jy: 4, alpha: x => 0.13 * smooth(-40, 120, x) })}${fogAlong('trunksR', x => WLr(x) - 20, { x0: 1250, x1: 1620, step: 90, rx: [60, 110], ry: [10, 15], dy: 0, jy: 4, alpha: () => 0.1 })}</g>`);
B(`<use href="#lgG" fill="#050e16"/><use href="#rgG" fill="#050e16"/>`);
// the shoreline lip: a dark, irregular edge with a few rocks over the straight mirror line, then fog along it
{
  const lip = (name, x0, x1, wl, rocks) => {
    const r = stream('lip/' + name), n = valueNoise('lip/' + name, 9), top = [], bot = [];
    for (let x = x0; x <= x1; x += r(5, 9)) { top.push([x, wl(x) - 3 - 3 * (0.5 + 0.5 * n(x))]); bot.push([x, wl(x) + 1.6 + 1.2 * r()]); }
    let d = polyD(cw([...top, ...bot.reverse()]), 0);
    for (const [x, w] of rocks) { const y = wl(x); d += polyD(cw([[x - w, y + 1], [x - w * 0.6, y - w * 0.5], [x + w * 0.2, y - w * 0.62], [x + w, y - w * 0.1], [x + w * 0.8, y + w * 0.35], [x - w * 0.4, y + w * 0.4]]), 0); }
    return d;
  };
  B(`<path d="${lip('l', 228, 560, WLl, [[286, 5], [352, 4], [431, 6], [518, 4]])}${lip('r', 1222, 1490, WLr, [[1300, 4], [1392, 5]])}" fill="#050e16"/>`);
  const nf = valueNoise('lipfog', 70), patchy = (k, x) => k * smooth(-0.35, 0.45, nf(x));
  B(`<g fill="url(#gM)">${fogAlong('lipL', WLl, { x0: 226, x1: 610, step: 46, rx: [34, 74], ry: [8, 13], dy: -1, jy: 4, alpha: x => patchy(0.15, x) * smooth(330, 400, x) * (1 - 0.5 * smooth(540, 610, x)) })}${fogAlong('lipR', WLr, { x0: 1232, x1: 1490, step: 52, rx: [32, 64], ry: [8, 11], dy: -1, jy: 3, alpha: x => patchy(0.15, x + 400) })}</g>`);
}
section('banks');

// ---------- foreground: the framing firs, the forest floor, ferns and grass ----------
D(linU('rimL', 140, 760, [[0, '#7fe0c8', 0.16], [0.45, '#4cc4ae', 0.08], [1, '#4cc4ae', 0]]));
D(linU('rimR', 150, 760, [[0, '#a9e8dc', 0.16], [0.5, '#5fd0bd', 0.07], [1, '#4cc4ae', 0]]));
D(linU('gnd', 760, 1000, [[0, '#02070b'], [1, '#040b12']]));
{
  const r = stream('fg');
  const big = { tierPx: 18, droop: 0.3, irr: 0.34, ex: 1.06, gap: 0.1, bulge: 0.14, tufts: 2 };
  const L = [], R = [], rimL = { side: 1, upTo: 0.46, th: 2.6, out: [] }, rimR = { side: -1, upTo: 0.46, th: 2.6, out: [] };
  const tree = (arr, x, b, h, w, o = {}) => arr.push(pathD(fir(r, x, b, h, w, Object.assign({ rim: arr === L ? rimL : rimR }, big, o)), 0));
  tree(L, 52, 905, 720, 100, { tierPx: 19, tufts: 3 }); tree(L, 300, 972, 640, 88, { tierPx: 19, tufts: 3 }); tree(L, 176, 940, 420, 58, { tierPx: 16, tufts: 3 }); tree(L, 400, 1004, 240, 33, { tierPx: 12, tufts: 2 });
  tree(R, 1556, 892, 610, 84, { tierPx: 19, tufts: 3 }); tree(R, 1642, 862, 700, 96, { tierPx: 19, tufts: 3 }); tree(R, 1452, 940, 360, 50, { tierPx: 14, tufts: 2 }); tree(R, 1408, 976, 150, 21, { tierPx: 9, tufts: 2 });
  D(`<path id="fgL" d="${L.join('')}"/><path id="fgR" d="${R.join('')}"/>`);
  B(`<path d="${rimL.out.join('')}" fill="url(#rimL)"/><path d="${rimR.out.join('')}" fill="url(#rimR)"/>`);
  B(`<g fill="#02070b"><use href="#fgL"/><use href="#fgR"/></g>`);
  // the forest floor: a solid mass under the skirts, its edge a soft line of low shrubs
  const edgeL = interp([[-40, 786], [80, 800], [170, 828], [260, 866], [340, 902], [420, 940], [500, 976], [560, 1012]]);
  const edgeR = interp([[1360, 1012], [1400, 960], [1450, 920], [1520, 880], [1600, 850], [1650, 840]]);
  const gl = canopy(stream('floorL'), -40, 560, edgeL, () => 7, 0.9, () => 8, 0, 0), gr = canopy(stream('floorR'), 1360, 1650, edgeR, () => 6, 0.9, () => 8, 0, 0);
  // a low mist just behind the floor's edge, so the shrubs, ferns and grass stand out against it
  B(`<g fill="url(#gM)">${fogAlong('floorL', edgeL, { x0: 236, x1: 560, step: 74, rx: [60, 96], ry: [12, 17], dy: -9, jy: 3, alpha: () => 0.08 })}${fogAlong('floorR', edgeR, { x0: 1384, x1: 1600, step: 74, rx: [56, 86], ry: [11, 15], dy: -8, jy: 3, alpha: () => 0.07 })}</g>`);
  B(`<path d="${polyD(cw([...gl, [566, 1012], [-46, 1012]]), 0)}${polyD(cw([...gr, [1656, 1012], [1354, 1012]]), 0)}" fill="url(#gnd)"/>`);
}
section('foreground');

// C's ferns and grass, rim-lit in teal along the bottom corners
{
  const rr = stream('fern'), rnd = (a = 0, b = 1) => rr(a, b), gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rr(); return (s - 3) * 1.4142; };
  const P2 = pts => polyD(pts, 1);
  function frond(len, curl, n, leaf) {
    const P = [[0, 0], [len * curl * 0.35, -len * 0.62], [len * curl, -len]];
    const Bz = t => [0, 1].map(k => (1 - t) ** 2 * P[0][k] + 2 * t * (1 - t) * P[1][k] + t * t * P[2][k]);
    const T = t => { const d = [0, 1].map(k => 2 * (1 - t) * (P[1][k] - P[0][k]) + 2 * t * (P[2][k] - P[1][k])), l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; };
    const Ls = [], Rs = []; let s = '';
    for (let i = 0; i <= 5; i++) { const t = i / 5, [x, y] = Bz(t), [tx, ty] = T(t), w = 1.5 * (1 - t) + 0.3; Ls.push([x - ty * w, y + tx * w]); Rs.push([x + ty * w, y - tx * w]); }
    s += P2([...Ls, ...Rs.reverse()]);
    for (let i = 0; i < n; i++) {
      const t = 0.1 + 0.88 * i / n, [x, y] = Bz(t), [tx, ty] = T(t), ll = leaf * Math.sin(Math.PI * (0.16 + 0.84 * (1 - t))) * rnd(0.85, 1.1) + 1.5;
      for (const sg of [1, -1]) {
        const nx = -ty * sg, ny = tx * sg, dx = nx * 0.82 + tx * 0.55, dy = ny * 0.82 + ty * 0.55, w = ll * 0.32 + 0.8;
        s += P2([[x - tx * w, y - ty * w], [x + dx * ll * 0.55 + tx * w * 0.5, y + dy * ll * 0.55 + ty * w * 0.5], [x + dx * ll, y + dy * ll + ll * 0.15], [x + tx * w * 0.9, y + ty * w * 0.9]]);
      }
    }
    return s;
  }
  function grassClump(n, w, h0, h1) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = gauss() * w * 0.3, h = rnd(h0, h1) * (1 - Math.min(0.6, Math.abs(x) / w)), bw = rnd(1.1, 2.4), lean = x * 0.45 + rnd(-0.28, 0.28) * h;
      s += pathD([[x - bw, 0], [x - bw * 0.25 + lean * 0.3, -h * 0.55], [x + lean, -h], [x + bw * 0.35 + lean * 0.32, -h * 0.5], [x + bw, 0]], 1);
    }
    return s;
  }
  D(`<path id="fa" d="${frond(110, 0.35, 11, 22)}"/><path id="fb" d="${frond(92, 0.5, 9, 19)}"/>`);
  let g = '';
  for (const [rot, sc, id] of [[-58, 0.8, 'fb'], [-20, 0.98, 'fa'], [18, 0.96, 'fb'], [56, 0.78, 'fa']]) g += `<use href="#${id}" transform="rotate(${rot}) scale(${rot < 0 ? -sc : sc} ${sc})"/>`;
  D(`<g id="fern">${g}</g>`);
  D(`<path id="ga" d="${grassClump(10, 56, 26, 70)}"/><path id="gb" d="${grassClump(8, 42, 18, 50)}"/>`);
  const U = (id, x, y, s, sx = s) => `<use href="#${id}" transform="translate(${f(x)} ${f(y)}) scale(${f(sx, 3)}${sx === s ? '' : ' ' + f(s, 3)})"/>`;
  const items = [U('fern', 330, 905, 0.95), U('fern', 488, 980, 0.82, -0.82), U('fern', 1452, 932, 0.9, -0.9)];
  for (const [x, y, s, id] of [[262, 872, 0.9, 'ga'], [410, 940, 1, 'gb'], [540, 1002, 0.85, 'ga'], [1398, 972, 0.9, 'gb'], [1520, 900, 1, 'ga'], [150, 816, 0.8, 'gb']]) items.push(U(id, x, y, s, s * (rr() < 0.5 ? 1 : -1)));
  B(`<g fill="#4cc4ae" fill-opacity=".12" transform="translate(1.2 -1.6)">${items.join('')}</g><g fill="#02070b">${items.join('')}</g>`);
}
B(`<ellipse cx="90" cy="650" rx="200" ry="140" fill="url(#gM)" fill-opacity=".06"/><ellipse cx="90" cy="820" rx="250" ry="80" fill="url(#gM)" fill-opacity=".06"/><ellipse cx="1520" cy="905" rx="200" ry="45" fill="url(#gM)" fill-opacity=".06"/>`);
section('ferns');

// ---------- fireflies: the one warm accent, low among the left-bank trunks and two on the right ----------
D(`<radialGradient id="ffg">${stopsXML([[0, '#f2c36b', 0.5], [0.22, '#f2c36b', 0.3], [0.55, '#f2c36b', 0.08], [1, '#f2c36b', 0]])}</radialGradient>`);
{
  const ff = [[292, 846, 2, 20], [340, 902, 1.6, 16], [382, 806, 2.1, 22], [426, 872, 1.7, 17], [462, 914, 1.9, 19], [512, 832, 1.5, 15], [546, 892, 1.8, 18], [304, 788, 1.5, 15], [1418, 862, 1.8, 18], [1466, 894, 1.6, 16]];
  const pulse = [3.5, 4, 4.5, 5, 4, 4.5, 5, 3.5, 4.5, 4], drift = [[24, 'fa'], [32, 'fb'], [28, 'fc'], [24, 'fb'], [32, 'fa'], [28, 'fb'], [24, 'fc'], [32, 'fc'], [28, 'fa'], [24, 'fb']];
  B(ff.map(([x, y, c, g], i) => `<g transform="translate(${x} ${y})"><g class="${anim('f' + (i + 1), [2 * g, 2 * g], ['fp', pulse[i], [0.5, 1.75, 3.25, 0.25, 2.5, 1, 3.25, 2.25, 1.25, 0.75][i]], [drift[i][1], drift[i][0], [3, 7.5, 1.25, 9, 4.5, 11, 6.25, 2.75, 8.75, 5][i]])}"><circle r="${g}" fill="url(#ffg)"/><circle r="${c}" fill="#fff4d6"/></g></g>`).join(''));
}
section('fireflies');

// ---------- assemble ----------
const head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">';
const build = moving => `${head}<style>${moving ? cssMoving() : cssStill()}</style><defs>${defs.join('')}</defs>${body.join('')}</svg>`;
const scene = build(true), still = build(false);
const out = process.env.OUT || __dirname;
fs.writeFileSync(path.join(out, process.env.NAME || 'scene.svg'), scene);
if (!process.env.NAME) fs.writeFileSync(path.join(out, 'scene-still.svg'), still);
const animated = Object.keys(ANIM).length;
// motion audit, by size: each class's box is the element itself plus the ground its drifts sweep. Anything over 60 x 60
// may change opacity by at most .06 a step; drifts move at most 1 unit a step; no cycle under 2 s; at most 40 classes.
const audit = { maxBigOpacityStep: 0, maxSmallOpacityStep: 0, maxMoveStep: 0, minCycle: 1e9, maxSmallBox: [0, 0], nudged: NUDGED };
for (const [c, list] of Object.entries(ANIM)) {
  const sw = [0, 0];
  for (const [k] of list) for (const j of [0, 1]) { const ts = KF[k].filter(v => v.t).map(v => v.t[j]); if (ts.length) sw[j] = Math.max(sw[j], Math.max(...ts) - Math.min(...ts)); }
  const box = BOX[c].map((v, j) => v + sw[j]), big = box[0] > 60 || box[1] > 60;
  if (!big) audit.maxSmallBox = [0, 1].map(j => +Math.max(audit.maxSmallBox[j], box[j]).toFixed(1));
  for (const [k, dur] of list) {
    const kf = KF[k], seg = dur / (kf.length - 1), n = Math.round(seg / TICK); audit.minCycle = Math.min(audit.minCycle, dur);
    for (let i = 0; i + 1 < kf.length; i++) {
      if (kf[i].o !== undefined) { const d = Math.abs(kf[i + 1].o - kf[i].o) / n; if (big) audit.maxBigOpacityStep = Math.max(audit.maxBigOpacityStep, d); else audit.maxSmallOpacityStep = Math.max(audit.maxSmallOpacityStep, d); }
      else audit.maxMoveStep = Math.max(audit.maxMoveStep, Math.hypot(kf[i + 1].t[0] - kf[i].t[0], kf[i + 1].t[1] - kf[i].t[1]) / n);
    }
  }
}
for (const k of ['maxBigOpacityStep', 'maxSmallOpacityStep', 'maxMoveStep', 'minCycle']) audit[k] = +audit[k].toFixed(4);
if (audit.maxBigOpacityStep > 0.06 || audit.maxMoveStep > 1 || audit.minCycle < 2 || animated > 40) throw new Error('motion rules broken: ' + JSON.stringify(audit));
console.log(JSON.stringify({ chars: scene.length, still: still.length, animated, audit, sections: sizes }));
