import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const distDir = root;
const outDir = path.join(root, 'test-frames');
fs.mkdirSync(outDir, { recursive: true });

const mime = { '.html': 'text/html', '.flac': 'audio/flac', '.js': 'application/javascript' };
const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
  if (!fs.existsSync(filePath)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/index.html`;

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
  ],
});

const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`CONSOLE_ERR: ${msg.text()}`);
});

await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__shotReady === true, { timeout: 60000 });

const shots = [
  { name: 'shot_comet.png', t: 2.5 },
  { name: 'shot_warp_in.png', t: 11.2 },
  { name: 'shot_warp_out.png', t: 6.7 },
];

for (const s of shots) {
  await page.evaluate((t) => window.__seek(t), s.t);
  await page.screenshot({ path: path.join(outDir, s.name), timeout: 60000 });
  console.log(`Captured ${s.name}`);
}

await page.evaluate(() => window.__seek(20.0));
await page.screenshot({ path: path.join(outDir, 'shot_station.png'), timeout: 60000 });
console.log('Captured shot_station.png');

for (let i = 0; i < 4; i++) {
  await page.evaluate((idx) => window.__setSolar(true, idx), i);
  const name = i === 1 ? 'shot_solar_about.png' : `shot_solar_${i}.png`;
  await page.screenshot({ path: path.join(outDir, name), timeout: 60000 });
  console.log(`Captured ${name}`);
}

await page.evaluate(() => window.__setSolar(false, 0));
await page.evaluate(() => window.__setPlayer(true, true));
await page.waitForTimeout(6000);
await page.evaluate(() => window.__seek(20));
await page.screenshot({ path: path.join(outDir, 'shot_player.png'), timeout: 60000 });
console.log('Captured shot_player.png');

await browser.close();
server.close();

if (errors.length > 0) {
  console.error('Errors detected:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Verification complete with 0 errors.');
