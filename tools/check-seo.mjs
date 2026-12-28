// Checks every public page: node tools/check-seo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { SITE, BEACON } from './pages.mjs';

const root = path.resolve(import.meta.dirname, '..');
const problems = [];
const seen = { title: new Map(), description: new Map() };
const urls = [...fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
const local = (url) => {
  const p = path.join(root, decodeURIComponent(new URL(url).pathname));
  return fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'index.html') : p;
};
if (!fs.existsSync(path.join(root, 'consent.js'))) problems.push('consent.js is missing, run node tools/build.mjs');
const isCanvas = (url) => /\/(a-little-weight|twenty-minutes)\/$/.test(url) || url === SITE;

if (!fs.readFileSync(path.join(root, 'privacy', 'index.html'), 'utf8').includes(BEACON)) problems.push('privacy/: Cloudflare counter is missing');

for (const url of [...urls, SITE + '404.html']) {
  const bad = (msg) => problems.push(`${url}: ${msg}`);
  if (!fs.existsSync(local(url))) { bad('file missing'); continue; }
  const page = fs.readFileSync(local(url), 'utf8');
  if (page.split(BEACON).length !== 2) bad('expected the Cloudflare counter exactly once');
  const full = page.replace(BEACON, '');
  const html = full.replace(/<script(?! type="application\/ld)[^>]*>[\s\S]*?<\/script>/g, '');
  if (!html.includes('<meta name="p:domain_verify" content="f8d0aae0b340ff62cb578f4027d59539"')) bad('Pinterest verification is missing');
  if (!isCanvas(url)) {
    // besides the Cloudflare counter the consent banner is the only script on a plain page (three pages also have a viewer for pictures or videos), everything else has to work without it
    const scripts = [...full.matchAll(/<script(?! type="application\/ld)([^>]*)>([\s\S]*?)<\/script>/g)];
    const viewer = { 'stellareat/gallery/': 'gallery.js', 'planetareat/': 'videos.js', 'the-meridian/devlog/captains-uniform/': 'zoom.js' }[url.slice(SITE.length)];
    if (viewer && scripts[1]?.[1].includes(`/${viewer}"`) && !scripts[1][2]) scripts.pop();
    const src = scripts[0]?.[1].match(/ src="([^"]+)"/)?.[1];
    if (scripts.length !== 1 || scripts[0][2] || !src || new URL(src, url).href !== SITE + 'consent.js') bad('expected consent.js as the only script');
  }
  const one = (re, what) => { const m = [...html.matchAll(re)]; if (m.length !== 1) bad(`${m.length} x ${what}`); return m[0]?.[1] || ''; };
  const title = one(/<title>([^<]*)<\/title>/g, 'title');
  const description = one(/<meta name="description" content="([^"]*)"/g, 'description');
  const len = (s) => s.replace(/&[a-z]+;/g, '&').length;
  if (len(title) > 65) bad(`title has ${len(title)} characters`);
  if (len(description) > 165) bad(`description has ${len(description)} characters`);
  for (const [k, v] of Object.entries({ title, description })) {
    if (seen[k].has(v)) bad(`${k} same as ${seen[k].get(v)}`);
    seen[k].set(v, url);
  }
  if (!url.endsWith('404.html') && one(/<link rel="canonical" href="([^"]*)"/g, 'canonical') !== url) bad('canonical points elsewhere');
  if (!isCanvas(url)) one(/<h1[^>]*>([\s\S]*?)<\/h1>/g, 'h1');
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      for (const [, u] of m[1].matchAll(/"(https:\/\/rkayswiss\.github\.io\/[^"#]*)/g)) if (!fs.existsSync(local(u))) bad(`structured data points to missing ${u}`);
      JSON.parse(m[1]);
    } catch (e) { bad(`JSON-LD: ${e.message}`); }
  }
  for (const [, attr, ref] of html.matchAll(/\s(href|src|poster|content)="([^"]+)"/g)) {
    if (attr === 'content' && !ref.startsWith(SITE)) continue;
    if (/^(mailto:|data:|#)/.test(ref)) continue;
    const abs = new URL(ref, url);
    if (abs.origin !== new URL(SITE).origin) { if (attr !== 'href') bad(`loads from outside: ${ref}`); continue; }
    if (!fs.existsSync(local(abs.href))) bad(`broken link ${ref}`);
  }
  // a link named after a profile has to lead there
  for (const [, ref, name] of html.matchAll(/<a\b[^>]* href="([^"]+)"[^>]*>(GitHub|Instagram|YouTube|Spotify)<\/a>/g)) {
    if (!new URL(ref, url).hostname.includes(name.toLowerCase())) bad(`${name} link goes to ${ref}`);
  }
  for (const [, l, alt] of html.matchAll(/hreflang="([\w-]+)" href="(https[^"]+)"/g)) {
    if (!fs.readFileSync(local(alt), 'utf8').includes(`href="${url}"`)) bad(`hreflang ${l} is not answered by ${alt}`);
  }
  if (isCanvas(url) && !/<noscript[\s\S]*class="no-js"/.test(html)) bad('nothing to see without JavaScript');
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) if (!/ alt="/.test(tag)) bad(`picture without alt text: ${tag.slice(0, 90)}`);
  if (!isCanvas(url)) {
    for (const [, alt, cap] of html.matchAll(/<img\b[^>]* alt="([^"]*)"[^>]*><figcaption>([^<]*)/g)) if (!alt || alt === cap) bad(`alt text empty or same as the caption: ${cap}`);
  }
  if (/seriously ill|leave behind|remember me/i.test(html)) bad('personal text that stays in the station');
  if (!isCanvas(url)) {
    if (/[\u2013\u2014]/.test(html)) bad('dash used as punctuation');
    if (/\bRTX\b|4090/.test(html)) bad('names a GPU model');
  }
}
// llms.txt lists the same pages as the sitemap
const llms = [...fs.readFileSync(path.join(root, 'llms.txt'), 'utf8').matchAll(/\]\((https?:[^)]+)\)/g)].map((m) => m[1]);
for (const u of urls) if (!llms.includes(u)) problems.push(`llms.txt: ${u} is missing`);
for (const u of llms) if (u.startsWith(SITE) && !urls.includes(u)) problems.push(`llms.txt: ${u} is not in the sitemap`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`${urls.length} pages checked, no problems`);
