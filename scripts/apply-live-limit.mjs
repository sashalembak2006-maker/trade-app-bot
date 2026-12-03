#!/usr/bin/env node
/** Replace the live Mini App bundle. Run inside the prime-trade container. */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';

const patchedPath = resolve(process.argv[2] || '/tmp/prime-live-limit.js');
const data = readFileSync(patchedPath);
const text = data.toString('utf8');
if (!text.includes('__ptTakeSlot') || !text.includes('ОТРИМАТИ СИГНАЛ')) {
  console.error('patched bundle is missing the limit guard');
  process.exit(1);
}

function walk(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (name === 'node_modules' || name === 'proc' || name === 'sys') continue;
    const path = join(dir, name);
    let st;
    try {
      st = statSync(path);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(path, out);
    else if (st.isFile() && name.startsWith('index-') && name.endsWith('.js')) out.push(path);
  }
}

const found = [];
if (existsSync('/app')) walk('/app', found);
if (found.length === 0 && existsSync('/')) walk('/', found);

const targets = found.filter((path) => {
  if (resolve(path) === patchedPath) return false;
  const body = readFileSync(path, 'utf8');
  return body.includes('local generate') || body.includes('ОТРИМАТИ СИГНАЛ');
});

if (targets.length === 0) {
  console.error('live bundle not found');
  process.exit(1);
}

for (const path of targets) {
  writeFileSync(path, data);
  console.log('patched', path);
  const html = join(dirname(path), '..', 'index.html');
  if (!existsSync(html)) continue;
  const name = path.split('/').pop();
  let page = readFileSync(html, 'utf8');
  if (!page.includes(`${name}?limit=2`) && page.includes(name)) {
    page = page.replace(name, `${name}?limit=2`);
    writeFileSync(html, page);
    console.log('html', html);
  }
}
