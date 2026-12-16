// Put the back link (tools/back-link.html) into the standalone music pages, once.
// Usage: node tools/add-back-link.mjs [page.html ...]   (default: both music pages)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const snippet = fs.readFileSync(path.join(root, 'tools', 'back-link.html'), 'utf8');

export function addBackLink(html) {
  if (html.includes('id="home-back"') || html.includes("a.id = 'home-back'")) return html;
  const at = html.lastIndexOf('</body>');
  if (at < 0) throw new Error('</body> not found');
  return html.slice(0, at) + snippet + html.slice(at);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const pages = process.argv.slice(2);
  const list = pages.length ? pages : ['a-little-weight/index.html', 'twenty-minutes/index.html'].map((p) => path.join(root, p));
  for (const p of list) {
    const before = fs.readFileSync(p, 'utf8');
    const after = addBackLink(before);
    if (after === before) { console.log(`${p}: already has the back link`); continue; }
    fs.writeFileSync(p, after);
    console.log(`${p}: back link added`);
  }
}
