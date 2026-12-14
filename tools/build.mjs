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
const outHtml = html.replace('<!--BUNDLE-->', () => `<script type="module">\n${js}\n</script>`);

fs.writeFileSync(path.join(root, 'index.html'), outHtml, 'utf8');
console.log(`Built index.html (${(outHtml.length / 1024).toFixed(1)} KB)`);
