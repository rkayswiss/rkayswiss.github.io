// Vertical teaser video for Instagram, rendered frame by frame.
// node tools/reel.mjs <outDir> [fps] [scale] [from] [to]
// scale < 1 renders a quick preview at reduced resolution (same layout).
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const [outDir, fpsArg = '30', scaleArg = '1', fromArg = '0', toArg = ''] = process.argv.slice(2);
const FPS = Number(fpsArg);
const SCALE = Number(scaleArg);
fs.mkdirSync(outDir, { recursive: true });

// Music timeline (A Little Weight, full.flac): the drop lands at 109.03 s
const BAR = (60 / 124) * 4;
const DROP = 109.03;
const AUDIO_START = DROP - 3 * BAR;
const DUR = 13 * BAR;
const DROP_V = DROP - AUDIO_START; // drop time inside the video
const END_CARD = DROP_V + 8 * BAR;
const SCENE_T0 = 6.0; // scene clock at video start (ships, comet)

// Per frame music energy from the decoded track (mono f32 at 11025 Hz)
const pcm = fs.readFileSync(path.join(outDir, '..', 'full.f32'));
const s = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
const SR = 11025;
const frames = Math.round(DUR * FPS);
const energy = [];
{
  let lp = 0;
  const a = Math.exp((-2 * Math.PI * 150) / SR);
  let slow = 0;
  let kickEnv = 0;
  let pulse = 0;
  for (let f = 0; f < frames; f++) {
    const i0 = Math.floor((AUDIO_START + f / FPS) * SR);
    const i1 = Math.floor((AUDIO_START + (f + 1) / FPS) * SR);
    let e = 0;
    let eb = 0;
    for (let i = i0; i < i1; i++) {
      lp = a * lp + (1 - a) * s[i];
      e += s[i] * s[i];
      eb += lp * lp;
    }
    const n = Math.max(1, i1 - i0);
    const rms = Math.sqrt(e / n);
    const bass = Math.sqrt(eb / n);
    pulse += (Math.min(1, rms * 1.6) - pulse) * 0.35;
    slow += (bass - slow) * 0.06;
    const kick = Math.min(1, Math.max(0, bass - slow * 1.1) * 3.5);
    kickEnv = Math.max(kick, kickEnv * Math.exp(-7 / FPS));
    energy.push({ pulse, kick: kickEnv });
  }
}

const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

const server = http.createServer((req, res) => {
  const clean = (req.url || '/').split('?')[0];
  let fp = path.join(root, clean === '/' ? 'index.html' : clean);
  if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  const types = { '.html': 'text/html', '.json': 'application/json' };
  res.writeHead(200, { 'Content-Type': types[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
// 1080x1920 CSS px keeps the desktop layout; deviceScaleFactor only changes resolution
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: SCALE });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?3d`);
await page.waitForFunction(() => window.__shotReady === true, { timeout: 90000 });
await page.addStyleTag({
  content: `
  *, *::before, *::after { transition: none !important; animation-play-state: paused !important; }
  .stage, .hud-frame, .hud-top-right, .social-dock { opacity: var(--hud, 0) !important; }
  .intro-skip { display: none !important; }
  #reel-end {
    position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; pointer-events: none;
    background: radial-gradient(ellipse at 50% 45%, rgba(2,6,12,0.55), rgba(2,6,12,0.92));
    opacity: var(--end, 0);
  }
  #reel-end div { text-align: center; font-family: ui-monospace, "Cascadia Code", Consolas, monospace; }
  #reel-end .url { font-size: 58px; letter-spacing: 0.06em; color: #9ce2ff; text-shadow: 0 0 28px rgba(92,225,255,0.55); }
  #reel-end .sub { margin-top: 26px; font-size: 22px; letter-spacing: 0.42em; color: rgba(197,223,238,0.65); }
  `,
});
await page.evaluate(() => {
  const d = document.createElement('div');
  d.id = 'reel-end';
  d.innerHTML = '<div><div class="sub">INCOMING TRANSMISSION</div><div class="url" style="margin-top:22px">rkayswiss.github.io</div></div>';
  document.body.appendChild(d);
});

const from = Number(fromArg);
const to = toArg === '' ? frames : Math.min(frames, Number(toArg));
const t0 = Date.now();
for (let f = from; f < to; f++) {
  const tv = f / FPS;
  const intro = Math.min(1, tv / (DROP_V + 0.15));
  const ip = 1 - Math.pow(1 - intro, 3);
  const hud = smooth((tv - DROP_V) / 0.9);
  const end = smooth((tv - END_CARD) / 1.1);
  // slow push toward a portrait framing of the station as the flight settles
  const settle = smooth((ip - 0.55) / 0.45);
  const shiftX = 0.44 * settle;
  const shiftY = -0.08 * settle;
  // after the drop the camera keeps creeping in on the station
  const zoom = 1 - 0.16 * smooth((tv - DROP_V) / (END_CARD - DROP_V + 1.5));
  await page.evaluate(
    (o) => {
      document.documentElement.style.setProperty('--hud', o.hud);
      document.documentElement.style.setProperty('--end', o.end);
      window.__frame(o);
    },
    { t: SCENE_T0 + tv, dt: 1 / FPS, intro, pulse: energy[f].pulse, kick: energy[f].kick, shiftX, shiftY, zoom, hud, end }
  );
  await page.screenshot({ path: path.join(outDir, `f${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 94 });
  if (f % 30 === 0) console.log(`frame ${f}/${to} ${((Date.now() - t0) / 1000 / (f - from + 1)).toFixed(2)} s/frame`);
}
fs.writeFileSync(path.join(outDir, 'timing.json'), JSON.stringify({ AUDIO_START, DUR, FPS, frames }));
await browser.close();
server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('done', frames, 'frames, audio start', AUDIO_START.toFixed(3));
