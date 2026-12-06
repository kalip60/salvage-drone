// Shared by the store builds (tools/itch/build.mjs, tools/crazygames/build.mjs): copy what the browser
// loads into a folder, zip it, and serve it locally to try. No dependencies — Node 22+ only.

import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { deflateRawSync, crc32 } from 'node:zlib';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Copy the game into `dest` (wiped first). `html` rewrites index.html on the way.
export function copyGame(dest, html = s => s) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const f of ['index.html', 'style.css', 'version.json', 'src', 'img']) cpSync(join(root, f), join(dest, f), { recursive: true });
  const index = join(dest, 'index.html');
  writeFileSync(index, html(readFileSync(index, 'utf8')));
  console.log(`game   → ${relative(root, dest)}${sep}`);
}

// Zip a folder (forward-slash paths, index.html at the root — stores reject backslashed zips).
export function zipDir(dir, zipPath) {
  const files = (function walk(d) {
    return readdirSync(d).flatMap(n => statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]);
  })(dir);
  writeFileSync(zipPath, zip(files.map(f => ({ name: relative(dir, f).split(sep).join('/'), data: readFileSync(f) }))));
  console.log(`zip    → ${relative(root, zipPath)} (${files.length} files, ${(statSync(zipPath).size / 1024).toFixed(0)} KB)`);
}

// Serve a folder at http://localhost:<port>.
export function serveDir(dir, port = 8080) {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  return createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const p = normalize(join(dir, path === '/' ? 'index.html' : path));
    if (!p.startsWith(dir) || !existsSync(p) || statSync(p).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', TYPES[extname(p)] || 'application/octet-stream');
    res.end(readFileSync(p));
  }).listen(port, () => console.log(`\nserving ${relative(root, dir)} at http://localhost:${port}  (Ctrl+C to stop)`));
}

// Minimal ZIP writer (deflate, no zip64): enough for a few hundred KB of game files.
function zip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8'), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8);
    head.writeUInt16LE(time, 10); head.writeUInt16LE(date, 12); head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(comp.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(nameBuf.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(time, 12); cen.writeUInt16LE(date, 14); cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    locals.push(head, nameBuf, comp); centrals.push(cen, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cdir = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdir, end]);
}
