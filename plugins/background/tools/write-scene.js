#!/usr/bin/env node
// Rebuilds hooks/forest-scene.ts from tools/gen.js. Run: node tools/write-scene.js (from the mod folder).
// gen.js writes scene.svg and scene-still.svg next to itself; the mod ships the moving scene.svg.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const tools = __dirname;
execFileSync(process.execPath, [path.join(tools, 'gen.js')], { stdio: 'inherit' });
const svg = fs.readFileSync(path.join(tools, 'scene.svg'), 'utf8');
if (svg.length > 131072) throw new Error(`scene.svg is ${svg.length} characters; the app takes at most 131072`);
const head = '// Made by tools/gen.js through tools/write-scene.js. Don\'t edit by hand.\n';
fs.writeFileSync(path.join(tools, '..', 'hooks', 'forest-scene.ts'), `${head}export const FOREST: string = ${JSON.stringify(svg)}\n`);
for (const f of ['scene.svg', 'scene-still.svg']) fs.rmSync(path.join(tools, f), { force: true });
console.log(`hooks/forest-scene.ts: ${svg.length} characters`);
