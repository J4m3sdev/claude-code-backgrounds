#!/usr/bin/env node
// Node port of the Claude desktop app's backdrop checker (Kr, Wr, Ur, Vr in its public screen code, fetched
// 2026-11-14), for SVGs we generate. Usage: node check.js scene.svg -> JSON on stdout; exit 0 only when it passes.
// A scene that passes and has animation plays in the app; one that fails is shown still (animations stripped).
'use strict';
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const SVG = 'http://www.w3.org/2000/svg', XLINK = 'http://www.w3.org/1999/xlink';
const Cr = new Set(['animate', 'animateMotion', 'animateTransform', 'set']);
const wr = new Set([...Cr, 'circle', 'clipPath', 'defs', 'desc', 'ellipse', 'feBlend', 'feComposite', 'feDropShadow', 'feFlood', 'feGaussianBlur', 'feMerge', 'feMergeNode', 'feOffset', 'filter', 'g', 'line', 'linearGradient', 'marker', 'mask', 'mpath', 'path', 'pattern', 'polygon', 'polyline', 'radialGradient', 'rect', 'stop', 'style', 'svg', 'symbol', 'text', 'textPath', 'title', 'tspan', 'use']);
const Tr = new Set('color.color-mix.hsl.hsla.hwb.lab.lch.light-dark.oklab.oklch.rgb.rgba.abs.acos.asin.atan.atan2.calc.clamp.cos.exp.hypot.log.max.min.mod.pow.rem.round.sign.sin.sqrt.tan.var.matrix.matrix3d.perspective.rotate.rotate3d.rotatex.rotatey.rotatez.scale.scale3d.scalex.scaley.scalez.skew.skewx.skewy.translate.translate3d.translatex.translatey.translatez.cubic-bezier.linear.steps.blur.drop-shadow.grayscale.hue-rotate.invert.opacity.saturate.sepia.is.not.nth-child.nth-last-child.nth-last-of-type.nth-of-type.where'.split('.'));
const Er = new Set(['keyframes', 'layer', 'media', 'supports']);
const Dr = new Set(['href', 'media', 'style']), Or = new Set(['height', 'width']);
const kr = /^#[A-Za-z_][\w.:-]*$/, Ar = /url\(#[A-Za-z_][\w.:-]*\)/gi, jr = /[\s\p{Cc}]/gu;
const Mr = /([^\s()[\]{}<>;:,'"`=+*/!@#$%^&|~?]{0,64})\(/g, Nr = /@([^\s{};("'/]*)/g, Pr = /animation|transition|@keyframes/i;
const Fr = /@media([^{]*)(\{|$)/gi, Ir = /\(\s*(?:prefers-reduced-motion(?:\s*:\s*(?:reduce|no-preference))?|prefers-color-scheme(?:\s*:\s*(?:dark|light))?)\s*\)/gi;
const Lr = /^(?:\s|,|all|and|not|only|or|screen)*$/i, Rr = /(?:\d|\.)(?:[dsl]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))(?![a-z0-9_-])/i, zr = /shape-rendering|vector-effect/i;
const Br = e => [...e.matchAll(Fr)].every(([, e = '', t]) => t === '{' && Lr.test(e.replaceAll(Ir, '')));
function Vr(e) {
  if (e.includes('\\') || Rr.test(e) || zr.test(e) || !Br(e)) return false;
  const t = e.replaceAll(jr, '').toLowerCase(), n = e.replaceAll(Ar, '').replaceAll(jr, '').toLowerCase();
  return t.includes('data:') || n.includes('url(') ? false
    : [...e.matchAll(Mr)].every(([, e = '']) => { const t = e.toLowerCase(); return t === '' || t === 'url' || Tr.has(t); })
      && [...e.matchAll(Nr)].every(([, e = '']) => Er.has(e.toLowerCase()));
}
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const decode = v => v.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, g) => g[0] !== '#' ? (ENT[g] ?? m)
  : String.fromCodePoint(g[1].toLowerCase() === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10)));
const problems = [], seen = new Map();
const fail = msg => { if (problems.length < 40) problems.push(msg); };
let isMoving = false, elements = 0, animated = 0, rootId = null, depth = 0, sawRoot = false;
const stack = [];
const tok = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?([\s\S]*?)\?>|<!DOCTYPE[^>]*>|<\/([A-Za-z_][\w:.-]*)\s*>|<([A-Za-z_][\w:.-]*)((?:\s+[A-Za-z_:][\w:.-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)|(<)/g;
let m, first = true;
while ((m = tok.exec(src)) !== null) {
  const [all, cdata, pi, close, open, attrs, selfClose, text, stray] = m;
  if (all.startsWith('<!--')) continue;
  if (all.startsWith('<!DOCTYPE')) { fail('has a DOCTYPE'); continue; }
  if (pi !== undefined) { if (!(first && /^xml\s/.test(pi))) fail('has a processing instruction'); first = false; continue; }
  first = false;
  if (stray !== undefined) { fail(`stray "<" at ${m.index}`); break; }
  if (text !== undefined || cdata !== undefined) {
    const t = cdata ?? decode(text);
    if (stack.length === 0) { if (t.trim()) fail('text outside the root'); continue; }
    const top = stack[stack.length - 1];
    if (top.name === 'style') top.text += t;
    continue;
  }
  if (close !== undefined) {
    const top = stack.pop();
    if (!top || top.name !== close) { fail(`mismatched </${close}>`); break; }
    if (top.name === 'style') {
      if (top.kids > 0) fail('<style> has child elements');
      if (!Vr(top.text)) fail('<style> text refused');
      if (Pr.test(top.text)) isMoving = true;
    }
    continue;
  }
  // an element
  elements++;
  if (stack.length === 0) { if (sawRoot) fail('two roots'); sawRoot = true; if (open !== 'svg') fail('root is not <svg>'); }
  else stack[stack.length - 1].kids++;
  if (open.includes(':')) fail(`<${open}> is not plain SVG`);
  else if (!wr.has(open)) fail(`<${open}> is not allowed`);
  if (Cr.has(open)) { isMoving = true; animated++; }
  const list = [...attrs.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, n, a, b]) => [n, decode(a ?? b)]);
  const names = new Set();
  for (const [name, value] of list) {
    if (names.has(name)) fail(`<${open}> repeats ${name}`); names.add(name);
    let ns = null, local = name;
    if (name === 'xmlns') ns = 'xmlns';
    else if (name.includes(':')) { const [p, l] = name.split(':'); local = l; ns = p === 'xmlns' ? 'xmlns' : p === 'xlink' ? 'xlink' : p === 'xml' ? 'xml' : 'other'; }
    const nsOk = ns === null ? !/^on/i.test(local) : ns === 'xlink' ? local === 'href' : ns === 'xml' ? local === 'space' || local === 'lang'
      : ns === 'xmlns' ? value === SVG || value === XLINK : false;
    if (!nsOk || zr.test(local) || (open === 'style' && local === 'media')) { fail(`<${open}> attribute ${name} refused`); continue; }
    if (local.toLowerCase() === 'href' && ns !== 'xmlns') { if (!kr.test(value)) fail(`<${open}> ${name}="${value.slice(0, 40)}" refused (must be #id, id starting with a letter)`); continue; }
    if (local === 'id') { if (stack.length === 0) rootId = value; if (seen.has(value)) fail(`id "${value}" used twice`); seen.set(value, 1); if (!/^[A-Za-z_]/.test(value)) fail(`id "${value}" must start with a letter (url(#${value}) would be refused)`); }
    if (local === 'attributeName' && Cr.has(open)) {
      const t = value.trim().toLowerCase().replace(/^.*:/s, '');
      const href = list.find(([n]) => n === 'href' || n === 'xlink:href')?.[1];
      const targetsRoot = href === undefined ? stack.length === 1 : href === `#${rootId}`;
      if (Dr.has(t) || (Or.has(t) && targetsRoot)) { fail(`<${open}> animates ${t}, refused`); continue; }
    }
    if (ns !== 'xmlns' && !Vr(value)) fail(`<${open}> ${name}="${value.slice(0, 60)}" refused`);
    if (local === 'style' && Pr.test(value)) isMoving = true;
  }
  if (!selfClose) stack.push({ name: open, kids: 0, text: '' });
  else if (open === 'style') { /* empty style is fine */ }
}
if (stack.length) fail(`unclosed <${stack[stack.length - 1].name}>`);
if (!sawRoot) fail('no <svg> root');
const chars = src.length;
if (chars > 131072) fail(`${chars} characters: the app refuses more than 131072`);
const ok = problems.length === 0;
const out = { ok, chars, budgetLeft: 131072 - chars, isMoving, plays: ok && isMoving, elements, animated, problems };
console.log(JSON.stringify(out, null, 1));
process.exit(ok ? 0 : 1);
