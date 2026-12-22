// Titles, share cards and structured data for the standalone music pages. Safe to run again.
// Usage: node tools/music-seo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { SITE, PERSON_ID, SAME_AS, esc, ldScript } from './pages.mjs';

const root = path.resolve(import.meta.dirname, '..');
const PAGES = {
  'a-little-weight': {
    title: 'A Little Weight by Reat Kay · Live Music Visualizer',
    description: 'A twilight highway drawn live in your browser, moving with the song A Little Weight by Reat Kay. Play the full song or a seamless four bar loop.',
    name: 'A Little Weight', duration: 'PT5M15S', alt: 'A highway at twilight from the music visual A Little Weight',
  },
  'twenty-minutes': {
    title: 'Twenty Minutes by Reat Kay · Real Time Music Film',
    description: 'A real time music film in your browser: a tunnel of clock rings, cut to the beat of the song Twenty Minutes by Reat Kay.',
    name: 'Twenty Minutes', duration: 'PT4M50S', alt: 'A tunnel of glowing clock rings from the music film Twenty Minutes',
  },
};

export function addMusicSeo(html, slug) {
  const p = PAGES[slug];
  const url = `${SITE}${slug}/`;
  const image = `${SITE}studio/og/${slug}.jpg`;
  const block = `<!--seo-->
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="author" content="Reat Kay">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Reat Kay">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(p.alt)}">
<meta name="twitter:card" content="summary_large_image">
${ldScript([
    { '@type': 'MusicRecording', name: p.name, url, image, duration: p.duration, byArtist: { '@id': PERSON_ID } },
    { '@type': 'Person', '@id': PERSON_ID, name: 'Reat Kay', url: SITE, sameAs: SAME_AS },
  ])}
<!--/seo-->`;
  const end = html.indexOf('</head>');
  let head = html.slice(0, end);
  if (head.includes('<!--seo-->')) head = head.replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, () => block);
  else {
    head = head
      .replace(/[ \t]*<meta name="description"[^>]*>\r?\n/, '')
      .replace(/[ \t]*<link rel="(?:canonical|icon)"[^>]*>\r?\n/g, '')
      .replace(/[ \t]*<title>[^<]*<\/title>/, () => block);
  }
  if (!head.includes('<!--seo-->')) throw new Error(`${slug}: no <title> to replace`);
  return head + html.slice(end);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  for (const slug of Object.keys(PAGES)) {
    const file = path.join(root, slug, 'index.html');
    fs.writeFileSync(file, addMusicSeo(fs.readFileSync(file, 'utf8'), slug));
    console.log(`${slug}: done`);
  }
}
