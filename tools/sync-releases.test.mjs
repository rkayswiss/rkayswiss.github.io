// node --test tools/sync-releases.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { entry, pick } from './sync-releases.mjs';

const asset = (v) => ['zip', 'tar.gz'].map((e) => ({ state: 'uploaded', name: `reats-video-studio-${v}.${e}` }));
const rel = (v, more = {}) => ({ tag_name: 'v' + v, draft: false, published_at: '2027-01-02T03:04:05Z', body: '', assets: asset(v), ...more });

test('newest first, drafts, odd tags and releases without archives are left out', () => {
  const got = pick([rel('0.9.9'), rel('0.10.0'), rel('0.11.0', { draft: true }), rel('0.12.0', { assets: [] }), rel('1.0.0', { tag_name: 'nightly' })]);
  assert.deepEqual(got.map((r) => r.version), ['0.10.0', '0.9.9']);
  assert.equal(got[0].date, '2027-01-02');
});

test('notes become a title and plain sentences', () => {
  const e = entry('1.2.0', 'Faster exports \u2014 and more. Second sentence.\n\n## Download\n\n- a zip\n\n## What is new in 1.2.0\n\n- **Editor:** see [this](https://x.y) on an RTX 4090.\n  Goes on.\n- `two`\n\nThe full list is in the [CHANGELOG](x).\n\n## Known limits\n\n- none');
  assert.equal(e.title, '1.2.0: faster exports, and more');
  assert.deepEqual(e.body, ['Editor: see this on an NVIDIA GPU. Goes on.', 'two']);
});

test('empty notes still give an entry', () => {
  assert.equal(entry('1.2.0', '').title, 'Version 1.2.0');
  assert.equal(entry('1.2.0', '').body.length, 1);
});
