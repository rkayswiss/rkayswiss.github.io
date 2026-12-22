// Record the farewell sequence frame by frame to an MP4.
// node tools/fw-record.mjs <out.mp4> [fps] [width] [height] [gpu|swiftshader]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const [out = path.join(root, 'video', 'farewell.mp4'), fpsArg = '30', wArg = '1280', hArg = '720', mode = 'gpu'] = process.argv.slice(2);
const FPS = Number(fpsArg);
const W = Number(wArg);
const H = Number(hArg);
const DURATION = 51.0;
const frameDir = path.join(root, 'test-frames', 'fw-rec');
fs.rmSync(frameDir, { recursive: true, force: true });
fs.mkdirSync(frameDir, { recursive: true });

const server = http.createServer((req, res) => {
  let fp = path.join(root, decodeURIComponent((req.url || '/').split('?')[0]));
  if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.json': 'application/json' }[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const args = mode === 'gpu'
  ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox']
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'];
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?3d`);
await page.waitForFunction(() => window.__shotReady === true, { timeout: 60000 });
console.log('renderer:', await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
}));
await page.evaluate(() => window.__seek(20));
const frames = Math.round(DURATION * FPS);
const t0 = Date.now();
for (let f = 0; f < frames; f++) {
  await page.evaluate(([s, dt]) => window.__farewellAt(s, dt, 1), [f / FPS, 1 / FPS]);
  await page.screenshot({ path: path.join(frameDir, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 93 });
  if (f % 150 === 0) console.log(`frame ${f}/${frames}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
await browser.close();
server.close();
if (errs.length) console.error(errs.join('\n'));

await new Promise((resolve, reject) => {
  const ff = spawn('ffmpeg', ['-y', '-framerate', String(FPS), '-i', path.join(frameDir, 'f%05d.jpg'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' });
  ff.on('exit', (c) => (c === 0 ? resolve() : reject(new Error(`ffmpeg ${c}`))));
});
console.log('wrote', out);
