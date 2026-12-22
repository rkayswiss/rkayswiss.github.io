import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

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

const js = res.outputFiles[0].text;
const html = fs.readFileSync(path.join(root, 'src', 'index.html'), 'utf8');
const seo = await buildSeo();
const outHtml = html
  .replace('<!--SEO_JSONLD-->', () => seo.jsonld)
  .replace('<!--SEO_TEXT-->', () => seo.text)
  .replace('<!--BUNDLE-->', () => `<script type="module">\n${js}\n</script>`);

fs.writeFileSync(path.join(root, 'index.html'), outHtml, 'utf8');
await checkHoloVoice();
console.log(`Built index.html (${(outHtml.length / 1024).toFixed(1)} KB)`);

// Search engines and screen readers get the same content the 3D scenes show:
// structured data in the head and a plain text version of every chapter.
async function buildSeo() {
  const SITE = 'https://rkayswiss.github.io/';
  const entry = "export { ABOUT_CHAPTERS } from './src/solar.js'; export { WHAT_IS, DEVLOG, SOURCE } from './src/studio-content.js';";
  const r = await esbuild.build({
    stdin: { contents: entry, resolveDir: root },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
  });
  const { ABOUT_CHAPTERS, WHAT_IS, DEVLOG, SOURCE } = await import(
    'data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
  const tools = JSON.parse(fs.readFileSync(path.join(root, 'src', 'tools.json'), 'utf8'));

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const sameAs = [
    'https://github.com/trontronicent',
    'https://www.instagram.com/reatkay',
    'https://open.spotify.com/artist/0VVHch4AM20xWNIMrwiTav',
  ];
  const graph = [
    {
      '@type': 'Person', '@id': SITE + '#person', name: 'Reat Kay', url: SITE,
      image: SITE + 'studio/welcome/hologram-still.webp',
      jobTitle: 'Software Engineer', sameAs,
      description: ABOUT_CHAPTERS[0].body,
      knowsAbout: [...new Set(ABOUT_CHAPTERS.slice(0, 3).flatMap((c) => c.tags))],
    },
    {
      '@type': 'WebSite', '@id': SITE + '#website', url: SITE, name: 'Reat Kay',
      inLanguage: 'en', author: { '@id': SITE + '#person' },
    },
    {
      '@type': 'SoftwareApplication', name: "Reat's Video Studio",
      applicationCategory: 'MultimediaApplication', operatingSystem: 'Windows, Linux',
      license: 'https://www.apache.org/licenses/LICENSE-2.0', downloadUrl: SOURCE.latestUrl,
      description: WHAT_IS.sub, author: { '@id': SITE + '#person' },
      softwareVersion: (WHAT_IS.specs.find(([k]) => k === 'STATUS') || [])[1],
    },
  ];
  const jsonld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    .replace(/</g, '\\u003c')}</script>`;

  const out = [];
  out.push('<article class="sr-only" id="text-version" aria-label="Text version of this page">');
  out.push('<h2>About Reat Kay</h2>');
  for (const c of ABOUT_CHAPTERS) {
    out.push(`<section><h3>${esc(c.title)}: ${esc(c.subtitle)}</h3><p>${esc(c.body)}</p>`);
    for (const d of c.details) out.push(typeof d === 'string' ? `<p>${esc(d)}</p>` : `<h4>${esc(d.h)}</h4>`);
    out.push(`<p>${c.tags.map(esc).join(', ')}</p></section>`);
  }
  out.push(`<section><h2>${esc(WHAT_IS.title)}</h2><p>${esc(WHAT_IS.sub)}</p><p>${esc(WHAT_IS.lead)}</p>`);
  for (const s of WHAT_IS.sections) out.push(`<h3>${esc(s.h)}</h3><p>${esc(s.p)}</p>`);
  out.push('<h3>Dev log</h3><ul>');
  for (const d of DEVLOG.slice(0, 5)) out.push(`<li>${esc(d.date)}: ${esc(d.title)}</li>`);
  out.push('</ul>');
  out.push(`<h3>Source and download</h3><p>${esc(SOURCE.lead)}</p><p><a tabindex="-1" href="${esc(SOURCE.url)}">${esc(SOURCE.repo)}</a>, <a tabindex="-1" href="${esc(SOURCE.latestUrl)}">latest release</a></p>`);
  out.push('</section>');
  out.push('<section><h2>Open source projects</h2><ul>');
  for (const t of tools) out.push(`<li><a tabindex="-1" href="${esc(t.url)}">${esc(t.name)}</a>${t.description ? ': ' + esc(t.description) : ''}</li>`);
  out.push('</ul></section>');
  out.push('<section><h2>Music</h2><ul><li><a tabindex="-1" href="./twenty-minutes/">Twenty Minutes, a real time music film</a></li>'
    + '<li><a tabindex="-1" href="./a-little-weight/">A Little Weight, a twilight highway loop</a></li></ul></section>');
  out.push('</article>');
  return { jsonld, text: out.join('\n  ') };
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
