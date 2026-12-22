// Reads the releases of Reat's Video Studio from GitHub into src/releases.json: node tools/sync-releases.mjs
// The site takes its version, download links and new dev log entries from there, so visitors never ask GitHub.
// Runs by itself in .github/workflows/releases.yml. A release counts once both archives are attached.
import fs from 'node:fs';
import path from 'node:path';

const REPO = 'trontronicent/reats-video-studio';
const file = path.resolve(import.meta.dirname, '..', 'src', 'releases.json');

// Release notes are markdown, the site shows plain sentences without dashes and without GPU model names
export const plain = (s) => s
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/[*`]/g, '').replace(/\s*[\u2013\u2014]\s*/g, ', ')
  .replace(/\b(an? )?(NVIDIA )?(GeForce )?RTX \d{4}( Ti| Super)?\b/gi, 'an NVIDIA GPU')
  .replace(/\s+/g, ' ').trim();

/** first sentence of the notes as title, the points under "What is new" as text */
export function entry(version, notes) {
  const lines = notes.replace(/\r/g, '').split('\n');
  const first = plain(lines.find((l) => l.trim() && !/^\s*(#|[-*] |!)/.test(l)) || '').match(/^.*?[.!?](?= |$)/)?.[0].replace(/[.!?]$/, '') || '';
  const title = first && first.length <= 70 ? `${version}: ${first[0].toLowerCase()}${first.slice(1)}` : `Version ${version}`;
  const body = [];
  let on = false;
  for (const l of lines) {
    if (/^#+ /.test(l)) { on = /what('s| is) new/i.test(l); continue; }
    if (!on || !l.trim()) continue;
    if (/^\s+\S/.test(l) && body.length) body[body.length - 1] += ' ' + l.trim();
    else body.push(l.replace(/^[-*] /, ''));
  }
  const text = body.map(plain).filter((l) => l && !/changelog/i.test(l));
  return { title, body: text.length ? text : [`Version ${version} is out. The release page on GitHub lists what changed.`] };
}

export function pick(releases) {
  return releases.filter((r) => !r.draft && /^v\d+\.\d+\.\d+$/.test(r.tag_name)).flatMap((r) => {
    const version = r.tag_name.slice(1);
    const has = (ext) => r.assets.some((a) => a.state === 'uploaded' && a.name === `reats-video-studio-${version}.${ext}`);
    return has('zip') && has('tar.gz') ? [{ version, date: r.published_at.slice(0, 10), ...entry(version, r.body || '') }] : [];
  }).sort((a, b) => b.version.localeCompare(a.version, 'en', { numeric: true }));
}

async function api(p) {
  const token = process.env.GITHUB_TOKEN;
  const r = await fetch(`https://api.github.com/repos/${REPO}/${p}`, { headers: { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) } });
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${p}`);
  return r.json();
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const list = pick(await api('releases?per_page=30'));
  if (!list.length) throw new Error('No usable release found, the site stays as it is');
  for (const r of list) r.commit = (await api(`commits/v${r.version}`)).sha.slice(0, 7);
  const text = JSON.stringify(list, null, 2) + '\n';
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  if (text !== old) fs.writeFileSync(file, text, 'utf8');
  console.log(text === old ? `No change, ${list[0].version} is the newest` : `Updated to ${list[0].version}`);
}
