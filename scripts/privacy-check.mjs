#!/usr/bin/env node
// Privacy gate, run after `astro build`. Fails if the owner's private identifier
// appears in shipped output or source, or if a JPEG in dist/ carries GPS EXIF data.
// No dependencies. Exit 0 = clean, exit 1 = offending content found.

import { readdir, readFile, open, stat } from 'node:fs/promises';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Stored base64-encoded so the identifier never appears literally in repo source.
const NEEDLE = Buffer.from('cG9zdG9u', 'base64').toString('utf8');
const NEEDLE_RE = new RegExp(NEEDLE, 'i');

const DIST_TEXT_EXT = new Set([
  '.html', '.js', '.mjs', '.css', '.xml', '.txt', '.json', '.svg', '.md', '.webmanifest',
]);
const SRC_BINARY_EXT = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.mp4', '.webm', '.glb', '.woff', '.woff2', '.ico',
]);
const JPEG_EXT = new Set(['.jpg', '.jpeg']);

const EXIF_MAGIC = Buffer.from([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]); // "Exif\0\0"
const GPS_TAG = Buffer.from('GPS', 'ascii');
const HEAD_BYTES = 64 * 1024;

const failures = [];
let scanned = 0;

async function walk(dir) {
  const out = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

function scanText(text, label) {
  text.split(/\r?\n/).forEach((line, i) => {
    const m = NEEDLE_RE.exec(line);
    if (!m) return;
    const from = Math.max(0, m.index - 50);
    const to = Math.min(line.length, m.index + m[0].length + 50);
    failures.push(`${label}:${i + 1}  …${line.slice(from, to).trim()}…`);
  });
}

async function checkDist() {
  const distDir = join(ROOT, 'dist');
  const info = await stat(distDir).catch(() => null);
  if (!info?.isDirectory()) {
    console.error('privacy-check: dist/ not found — run `astro build` first.');
    process.exit(1);
  }

  for (const file of await walk(distDir)) {
    const rel = relative(ROOT, file);
    scanned++;

    if (NEEDLE_RE.test(rel)) failures.push(`${rel}  (file path contains forbidden identifier)`);

    const ext = extname(file).toLowerCase();
    if (DIST_TEXT_EXT.has(ext)) {
      scanText(await readFile(file, 'utf8'), rel);
    } else if (JPEG_EXT.has(ext)) {
      const fh = await open(file, 'r');
      try {
        const buf = Buffer.alloc(HEAD_BYTES);
        const { bytesRead } = await fh.read(buf, 0, HEAD_BYTES, 0);
        const head = buf.subarray(0, bytesRead);
        if (head.indexOf(EXIF_MAGIC) !== -1 && head.indexOf(GPS_TAG) !== -1) {
          failures.push(`${rel}  (JPEG EXIF block contains GPS tags)`);
        }
      } finally {
        await fh.close();
      }
    }
  }
}

async function checkSource(dirName) {
  const dir = join(ROOT, dirName);
  for (const file of await walk(dir)) {
    const ext = extname(file).toLowerCase();
    if (SRC_BINARY_EXT.has(ext)) continue;
    scanned++;
    scanText(await readFile(file, 'utf8'), relative(ROOT, file));
  }
}

await checkDist();
await checkSource('src');
await checkSource('public');

if (failures.length) {
  console.error('privacy-check: FAILED');
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}

console.log(`privacy-check: OK (${scanned} files scanned)`);
