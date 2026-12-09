#!/usr/bin/env node
// Rebuilds hooks/dots-scene.ts from tools/gen-dots.js. Run: node tools/write-dots-scene.js (from the mod folder).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dots-')), 'scene.svg');
execFileSync(process.execPath, [path.join(__dirname, 'gen-dots.js'), tmp], { stdio: 'inherit' });
const svg = fs.readFileSync(tmp, 'utf8');
fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
if (svg.length > 131072) throw new Error(`the scene is ${svg.length} characters; the app takes at most 131072`);
const head = '// Made by tools/gen-dots.js through tools/write-dots-scene.js. Don\'t edit by hand.\n';
fs.writeFileSync(path.join(__dirname, '..', 'hooks', 'dots-scene.ts'), `${head}export const DOTS: string = ${JSON.stringify(svg)}\n`);
console.log(`hooks/dots-scene.ts: ${svg.length} characters`);
