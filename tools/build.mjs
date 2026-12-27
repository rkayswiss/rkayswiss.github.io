import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { SITE, PERSON_ID, ldScript, personLd, buildPages } from './pages.mjs';

const root = path.resolve(import.meta.dirname, '..');

const res = await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  write: false,
  target: ['es2022'],
  logLevel: 'info',
});

// the consent banner of the plain pages, one small file shared by all of them
await esbuild.build({
  entryPoints: [path.join(root, 'src', 'page-consent.js')],
  outfile: path.join(root, 'consent.js'),
  bundle: true, minify: true, format: 'iife', charset: 'utf8', target: ['es2020'], logLevel: 'info',
});

// the library behind zoom.js, served from here and with its license in front
const osd = path.join(root, 'node_modules', 'openseadragon');
fs.mkdirSync(path.join(root, 'vendor'), { recursive: true });
fs.writeFileSync(path.join(root, 'vendor', 'openseadragon.min.js'), `/*!\n${fs.readFileSync(path.join(osd, 'LICENSE.txt'), 'utf8').trim()}\n*/\n`
  + fs.readFileSync(path.join(osd, 'build', 'openseadragon', 'openseadragon.min.js'), 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'), 'utf8');

const js = res.outputFiles[0].text;
const html = fs.readFileSync(path.join(root, 'src', 'index.html'), 'utf8');
const seo = await buildSeo();
const outHtml = html
  .replace('<!--SEO_JSONLD-->', () => seo.jsonld)
  .replace('<!--SEO_TEXT-->', () => seo.text)
  .replace('<!--BUNDLE-->', () => `<script type="module">\n${js}\n</script>`);

const homeBefore = read(path.join(root, 'index.html'));
fs.writeFileSync(path.join(root, 'index.html'), outHtml, 'utf8');
writePages(seo.pages, homeBefore, outHtml.replace(/\r\n/g, '\n'));
await checkHoloVoice();
console.log(`Built index.html (${(outHtml.length / 1024).toFixed(1)} KB)`);

// The station itself is a canvas. The reading version of everything in it lives in the plain
// pages (tools/pages.mjs); here go the structured data and a short summary for screen readers.
async function buildSeo() {
  const entry = "export { ABOUT_CHAPTERS } from './src/solar.js'; export { WHAT_IS, DEVLOG, SOURCE, IMG_ALT } from './src/studio-content.js';";
  const r = await esbuild.build({
    stdin: { contents: entry, resolveDir: root },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
  });
  const content = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
  const tools = JSON.parse(fs.readFileSync(path.join(root, 'src', 'tools.json'), 'utf8'));
  const jsonld = ldScript([
    personLd(content.ABOUT_CHAPTERS),
    { '@type': 'WebSite', '@id': SITE + '#website', url: SITE, name: 'Reat Kay', inLanguage: 'en', author: { '@id': PERSON_ID } },
  ]);
  const text = `<section class="sr-only" id="text-version" aria-label="About this page">
    <p>This page is a 3D space station you can fly through. Everything in it can also be read on plain pages:
      Reat's Video Studio makes AI music videos on your own computer, Reat's MapMaker draws fantasy maps from a seed,
      The Meridian is a 3D sci-fi series made in Blender, StellaREAT and PlanetaREAT are free star and planet generators for Blender, and the about page tells the story behind them. The links are in the panel above.</p>
  </section>`;
  return { jsonld, text, pages: buildPages({ ...content, tools }) };
}

// Writes the plain pages and the sitemap. A page keeps its lastmod until its content really changes.
function writePages(pages, homeBefore, homeAfter) {
  const mapFile = path.join(root, 'sitemap.xml');
  const old = Object.fromEntries([...read(mapFile).matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)</g)].map((m) => [m[1], m[2]]));
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const urls = [];
  const add = (p, changed) => urls.push(`  <url><loc>${SITE}${p}</loc><lastmod>${(!changed && old[SITE + p]) || today}</lastmod></url>`);
  const noBundle = (h) => h.replace(/<script type="module">[\s\S]*<\/script>/, '');
  add('', noBundle(homeBefore) !== noBundle(homeAfter));
  for (const p of pages) {
    const file = path.join(root, p.file);
    const changed = read(file) !== p.html;
    if (changed) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, p.html, 'utf8');
    }
    if (p.indexed) add(p.path, changed);
  }
  for (const p of ['a-little-weight/', 'twenty-minutes/']) add(p, false);
  fs.writeFileSync(mapFile, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, 'utf8');
  // The same list as plain text, which Google accepts too: Search Console often fails on sitemap.xml at github.io
  const list = urls.map((u) => u.match(/<loc>([^<]+)</)[1]);
  fs.writeFileSync(path.join(root, 'pages.txt'), list.join('\n') + '\n', 'utf8');
  console.log(`Built ${pages.length} plain pages, sitemap.xml and pages.txt`);
}

function read(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
}

// The hologram speaks the easter egg count, so its clip must be re-recorded when eggs are added.
async function checkHoloVoice() {
  const r = await esbuild.build({
    stdin: { contents: "export { HOLO_LINES, NOVA_LINES } from './src/holo-lines.js'; export { EGGS } from './src/eggs.js';", resolveDir: root },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
  });
  const { HOLO_LINES, NOVA_LINES, EGGS } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
  const file = path.join(root, 'studio', 'hologram', 'voice', 'voice.json');
  const voice = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const stale = [...HOLO_LINES, ...NOVA_LINES].filter((l) => {
    const v = voice[l.id];
    return !v || v.text !== l.text || (l.text.includes('{eggs}') && v.eggs !== EGGS.length);
  });
  if (stale.length) {
    console.warn(`\n  !! Hologram voice out of date (${EGGS.length} easter eggs now): ${stale.map((l) => l.id).join(', ')}`
      + `\n  !! Re-record with: node tools/holo-voice.mjs ${stale.map((l) => l.id).join(' ')}\n`);
  }
}
