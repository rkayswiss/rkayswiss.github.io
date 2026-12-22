// Farewell look-dev: node tools/fw-shots.mjs <seconds...> renders frames to test-frames/fw_<s>.png
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const times = process.argv.slice(2).map(Number);
const server = http.createServer((req, res) => {
  let fp = path.join(root, decodeURIComponent((req.url || '/').split('?')[0]));
  if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.json': 'application/json' }[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const [vw, vh] = (process.env.VIEW || '1280x720').split('x').map(Number);
const page = await browser.newPage({ viewport: { width: vw, height: vh }, ...(process.env.MOBILE ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?3d`);
await page.waitForFunction(() => window.__shotReady === true, { timeout: 60000 });
await page.evaluate(() => window.__seek(20));
for (const t of times) {
  await page.evaluate((s) => window.__farewellAt(s), t);
  await page.screenshot({ path: path.join(root, 'test-frames', `fw_${String(t).replace('.', '_')}.png`), timeout: 90000 });
}
await browser.close();
server.close();
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log('ok');
