// Titles, share cards and structured data for the standalone music pages. Safe to run again.
// Usage: node tools/music-seo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { SITE, PERSON_ID, SAME_AS, ALTERNATE_NAMES, JOBS, esc, ldScript } from './pages.mjs';

const root = path.resolve(import.meta.dirname, '..');
const PAGES = {
  'a-little-weight': {
    title: 'A Little Weight by Reat Kay · Live Music Visualizer',
    description: 'A twilight highway drawn live in your browser, moving with the song A Little Weight by Reat Kay. Play the full song or a seamless four bar loop.',
    name: 'A Little Weight', audio: 'full.flac', duration: 'PT5M15S', alt: 'A highway at twilight from the music visual A Little Weight',
    still: 'The visual is a drive along a highway at twilight, two people in an open car, in time with the song.',
  },
  'twenty-minutes': {
    title: 'Twenty Minutes by Reat Kay · Real Time Music Film',
    description: 'A real time music film in your browser: a tunnel of clock rings, cut to the beat of the song Twenty Minutes by Reat Kay.',
    name: 'Twenty Minutes', audio: 'song.mp3', duration: 'PT4M50S', alt: 'A tunnel of glowing clock rings from the music film Twenty Minutes',
    still: 'The film flies through a tunnel of clock rings, cut to the beat.',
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
<meta name="p:domain_verify" content="f8d0aae0b340ff62cb578f4027d59539">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="sitemap" type="application/xml" href="../sitemap.xml">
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
    { '@type': 'Person', '@id': PERSON_ID, name: 'Reat Kay', alternateName: ALTERNATE_NAMES, url: SITE, jobTitle: JOBS, sameAs: SAME_AS },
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
  const noJs = `<!--no-js-->
<noscript id="no-js-page">
  <style>
    html, body { height: auto; overflow: auto; }
    body > *:not(.no-js):not(noscript) { display: none !important; }
    .no-js { max-width: 760px; margin: 0 auto; padding: 48px 24px; font: 17px/1.6 "Segoe UI", -apple-system, sans-serif; color: #e6e8ef; }
    .no-js h1 { font-size: 36px; line-height: 1.15; margin: 0 0 12px; }
    .no-js p { margin: 0 0 14px; }
    .no-js img { display: block; width: 100%; height: auto; margin: 16px 0; }
    .no-js audio { width: 100%; margin: 0 0 20px; }
    .no-js a { color: #ffb066; }
  </style>
  <div class="no-js">
    <h1>${esc(p.name)}</h1>
    <p>A song by Reat Kay. ${esc(p.still)}</p>
    <img src="../studio/og/${slug}.jpg" width="1200" height="630" alt="${esc(p.alt)}">
    <audio controls preload="none" src="./${p.audio}" aria-label="${esc(p.name)} by Reat Kay"></audio>
    <p id="visual-note">On this page the picture usually moves live with the music. That needs JavaScript and a graphics card, so you see a still here.</p>
    <p><a href="../">Back to the main page</a></p>
  </div>
</noscript>
<script>
  // No graphics card (or no WebGL): the visual would hang, so show the page above. ?3d starts it anyway.
  (() => {
    if (new URLSearchParams(location.search).has('3d')) return;
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const card = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (gl && !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) return;
    window.__readingPage = true;
    document.body.insertAdjacentHTML('afterbegin', document.getElementById('no-js-page').textContent);
    if (gl) document.getElementById('visual-note').insertAdjacentHTML('beforeend', ' <a href="?3d" rel="nofollow">Start the visual anyway</a>, it may be slow.');
  })();
</script>
<!--/no-js-->`;
  let rest = html.slice(end).replace(/<!--no-js-->[\s\S]*?<!--\/no-js-->\n?/, '');
  rest = rest.replace(/<body[^>]*>\r?\n?/, (m) => `${m.trimEnd()}\n${noJs}\n`)
    .replace(/<canvas id="(c|canvas)"[^>]*>/, (m, id) => `<canvas id="${id}" role="img" aria-label="${esc(p.alt)}">`);
  const stop = "if (window.__readingPage) throw new Error('No graphics card, visual not started');\n";
  if (!rest.includes(stop)) rest = rest.replace(/<script type="module">\r?\n/, (m) => m + stop);
  if (!rest.includes(stop)) throw new Error(`${slug}: module script not found`);
  return head + rest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  for (const slug of Object.keys(PAGES)) {
    const file = path.join(root, slug, 'index.html');
    fs.writeFileSync(file, addMusicSeo(fs.readFileSync(file, 'utf8'), slug));
    console.log(`${slug}: done`);
  }
}
