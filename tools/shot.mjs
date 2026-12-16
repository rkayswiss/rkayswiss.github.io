// Quick look-dev capture: node tools/shot.mjs <name> <t|solar:idx> [hideUi]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'test-frames');
fs.mkdirSync(outDir, { recursive: true });
const [name = 'look', when = '20', hide = '1'] = process.argv.slice(2);

const server = http.createServer((req, res) => {
  const clean = (req.url || '/').split('?')[0];
  let fp = path.join(root, clean === '/' ? 'index.html' : clean);
  if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  const types = { '.html': 'text/html', '.json': 'application/json', '.flac': 'audio/flac', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
  res.writeHead(200, { 'Content-Type': types[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const [vw, vh] = (process.env.VIEW || '1440x810').split('x').map(Number);
const page = await browser.newPage({ viewport: { width: vw, height: vh }, ...(process.env.MOBILE ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await page.waitForFunction(() => window.__shotReady === true, { timeout: 60000 });
if (hide === '1') {
  await page.addStyleTag({ content: '#holo-panel,.hud-frame,.bottom-dock,#planet-labels,header,footer{opacity:0!important}' });
}
for (const w of when.split(',')) {
  if (w === 'player:tm') { await page.evaluate(() => window.__setPlayer(true, true, 'tm')); await page.waitForTimeout(8000); await page.evaluate(() => window.__seek(20)); }
  else if (w === 'player') { await page.evaluate(() => window.__setPlayer(true, true)); await page.waitForTimeout(6000); await page.evaluate(() => window.__seek(20)); }
  else if (w.startsWith('hangar:')) { const a = w.slice(7); await page.evaluate((x) => window.__setHangar(x), a); await page.waitForTimeout(2500); await page.evaluate((x) => window.__setHangar(x), a); }
  else if (w.startsWith('intro:')) await page.evaluate((p) => window.__introAt(p), Number(w.slice(6)));
  else if (w.startsWith('orbit:')) { await page.evaluate((i) => window.__setOrbit(i), Number(w.slice(6))); await page.waitForTimeout(2400); }
  else if (w.startsWith('solar:')) await page.evaluate((i) => window.__setSolar(true, i), Number(w.slice(6)));
  else await page.evaluate((t) => window.__seek(t), Number(w));
  const file = path.join(outDir, `look_${name}_${w.replace(/[:.]/g, '')}.png`);
  await page.screenshot({ path: file, timeout: 90000 });
  console.log(file);
}
await browser.close();
server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
