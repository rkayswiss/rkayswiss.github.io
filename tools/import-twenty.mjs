// Take a built Twenty Minutes page, bundle three.js into it (no CDN) and add the
// audio tap from A Little Weight so the home scene reacts to the music.
// Usage: node tools/import-twenty.mjs <folder with the built index.html and song.mp3>
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { addBackLink } from './add-back-link.mjs';
import { addMusicSeo } from './music-seo.mjs';

const root = path.resolve(import.meta.dirname, '..');
const srcDir = process.argv[2];
if (!srcDir) throw new Error('source folder missing');
let html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
const alw = fs.readFileSync(path.join(root, 'a-little-weight', 'index.html'), 'utf8');

const a = alw.indexOf('  <script>\n    // When embedded on the main page');
if (a < 0) throw new Error('audio tap not found');
const tap = alw.slice(a, alw.indexOf('</script>', a) + 9);

const im = html.indexOf('<script type="importmap">');
const ms = html.indexOf('<script type="module">', im);
const me = html.indexOf('</script>', ms);
if (im < 0 || ms < 0) throw new Error('module script not found');
const entry = path.join(root, 'src', '__tm_entry.js');
fs.writeFileSync(entry, html.slice(ms + '<script type="module">'.length, me));
let js;
try {
  const r = await esbuild.build({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', write: false, target: ['es2022'] });
  js = r.outputFiles[0].text;
} finally {
  fs.unlinkSync(entry);
}
html = html.slice(0, im) + `<script type="module">\n${js}\n</script>` + html.slice(me + 9);
html = html.replace('</head>', () => `${tap}\n</head>`);
html = addMusicSeo(addBackLink(html), 'twenty-minutes');

const outDir = path.join(root, 'twenty-minutes');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html);
const song = path.join(srcDir, 'song.mp3');
if (!fs.existsSync(path.join(outDir, 'song.mp3'))) fs.copyFileSync(song, path.join(outDir, 'song.mp3'));
console.log(`twenty-minutes/index.html ${(html.length / 1024).toFixed(0)} KB`);
