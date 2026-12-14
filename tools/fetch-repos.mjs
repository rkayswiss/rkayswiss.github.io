// Snapshot the public tool repositories into src/tools.json so the page never
// depends on a live API: node tools/fetch-repos.mjs
import fs from 'node:fs';
import path from 'node:path';

const USER = 'trontronicent';
const EXCLUDE = new Set([USER, `${USER}.github.io`]);
const root = path.resolve(import.meta.dirname, '..');

const res = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`, {
  headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'githubio-snapshot' },
});
if (!res.ok) throw new Error(`GitHub API ${res.status}`);
const repos = await res.json();

const tools = repos
  .filter((r) => !r.fork && !r.archived && !r.private && !EXCLUDE.has(r.name))
  .map((r) => ({
    name: r.name,
    description: r.description || '',
    url: r.html_url,
    language: r.language || '',
    pushed: r.pushed_at,
  }));

fs.writeFileSync(path.join(root, 'src', 'tools.json'), JSON.stringify(tools, null, 2) + '\n');
console.log(`Wrote ${tools.length} tools to src/tools.json`);
