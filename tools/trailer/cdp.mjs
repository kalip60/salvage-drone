// Tiny Chrome DevTools Protocol helpers for the trailer recorder: a static file server for the
// repo (plus an upload endpoint the page posts the finished video to) and a headless Chrome we
// drive over CDP. No dependencies — Node's built-in WebSocket and http.

import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, extname, normalize } from 'node:path';
import { tmpdir } from 'node:os';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm' };

// Serves `root`; a POST to /__upload?name=<file> writes the body to `outDir/<file>`.
// GET /__work/<file> serves outDir; GET /__blank is an empty page (a same-origin page to run scripts in).
export function serve(root, outDir, onUpload) {
  const srv = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname === '/__upload') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const name = url.searchParams.get('name').replace(/[^\w.-]/g, '_');
      const file = join(outDir, name);
      await writeFile(file, Buffer.concat(chunks));
      res.end('ok');
      onUpload?.(file);
      return;
    }
    if (url.pathname === '/__blank') { res.setHeader('Content-Type', 'text/html'); return res.end('<!doctype html><title>trailer</title>'); }
    const work = url.pathname.startsWith('/__work/'), base = work ? outDir : root;
    const p = normalize(join(base, decodeURIComponent(work ? url.pathname.slice(7) : url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!p.startsWith(normalize(base)) || !existsSync(p)) { res.statusCode = 404; return res.end(); }
    try {
      res.setHeader('Content-Type', TYPES[extname(p)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      const buf = await readFile(p), range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      res.setHeader('Accept-Ranges', 'bytes');
      if (range) {   // video elements seek with byte ranges
        const a = +range[1] || 0, b = range[2] ? +range[2] : buf.length - 1;
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${a}-${b}/${buf.length}`);
        return res.end(buf.subarray(a, b + 1));
      }
      res.end(buf);
    } catch { res.statusCode = 404; res.end(); }
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}

const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);

export async function launchChrome({ width, height, headless = true }) {
  const exe = CHROMES.find(p => existsSync(p));
  if (!exe) throw new Error('Chrome not found — set CHROME=/path/to/chrome');
  const dir = await mkdtemp(join(tmpdir(), 'sd-trailer-'));
  const args = [
    `--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    `--window-size=${width},${height}`, '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required',
    '--auto-accept-this-tab-capture', '--auto-select-tab-capture-source-by-title=Salvage Drone',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--force-device-scale-factor=1',
    ...(headless ? ['--headless=new'] : []),
    'about:blank',
  ];
  const proc = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = '';
    proc.stderr.on('data', d => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) res(m[1]);
    });
    proc.on('exit', c => rej(new Error('Chrome exited ' + c + '\n' + buf)));
  });
  const browser = await connect(wsUrl);
  return { proc, browser };
}

export function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map(), listeners = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id); pending.delete(m.id);
      m.error ? rej(new Error(m.error.message + ' ' + (m.error.data || ''))) : res(m.result);
    } else if (m.method) listeners.forEach(l => l(m));
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  return new Promise(r => { ws.onopen = () => r({ send, on: f => listeners.push(f), close: () => ws.close() }); });
}

// Opens a page target and returns helpers bound to its session.
export async function openPage(browser, url) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => browser.send(m, p, sessionId);
  await send('Page.enable'); await send('Runtime.enable');
  browser.on(m => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.consoleAPICalled') console.log('  [page]', m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Runtime.exceptionThrown') console.log('  [page error]', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const click = async (x, y) => {
    for (const type of ['mousePressed', 'mouseReleased'])
      await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  };
  return { targetId, sessionId, send, evaluate, click, url, goto: u => send('Page.navigate', { url: u }) };
}
