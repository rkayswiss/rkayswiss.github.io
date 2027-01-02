// The plain HTML pages next to the 3D station: what search engines index and what people
// get when they just want to read. Same facts as the station, complete without JavaScript.
// Every page has consent.js, which asks before Google Analytics loads, and the cookie free Cloudflare counter (BEACON).
// Nothing else comes from outside.
// Two pages add a picture viewer (gallery.js, zoom.js), and both work without it.
// Copy rules: no dashes as punctuation, no GPU model names (say 24 GB VRAM).

import fs from 'node:fs';

export const SITE = 'https://rkayswiss.github.io/';
// Cloudflare Web Analytics, the same line as in src/index.html, the music pages and the privacy page (tools/check-seo.mjs compares)
export const BEACON = `<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "fa689cdc60f646d9b7455c9e88ae0af7"}'></script><!-- End Cloudflare Web Analytics -->`;
export const PERSON_ID = SITE + '#person';
const PROFILE = {
  github: 'https://github.com/trontronicent',
  instagram: 'https://www.instagram.com/reatkay',
  youtube: 'https://www.youtube.com/@TheMeridian3D',
  spotify: 'https://open.spotify.com/artist/0VVHch4AM20xWNIMrwiTav',
};
export const SAME_AS = Object.values(PROFILE);
export const JOBS = ['Software Engineer', 'Machine Learning Engineer', 'Music Producer', 'DJ'];
export const ALTERNATE_NAMES = [
  'Reto Kummer',
  '@reatkay',
  'rkayswiss',
];
const APP_ID = SITE + 'video-studio/#app';
const REELS_UPLOADED = '2026-12-16T12:00:00+01:00';
// The personal opening of this chapter belongs to the 3D station only, not to pages made for search.
const WHY_I_BUILD = 'I started building the tools I always wished I had, in the hope that they will be useful to someone.';
const MERIDIAN_CHANNEL = 'https://www.youtube.com/@TheMeridian3D';
const MERIDIAN_REDDIT = 'https://www.reddit.com/r/spaceships/';
const MERIDIAN_SHORT = 'https://www.youtube.com/shorts/JBfPJhDyBoc';
const PLANETA_SHORT = 'https://www.youtube.com/shorts/r6MSkjdAWts';
const MAP_REPO = 'https://github.com/trontronicent/reatsmapmaker-release';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const ldScript = (graph) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;

const CSS = `
:root { --cyan: #5ce1ff; --amber: #ffb35c; --line: rgba(92, 225, 255, 0.18); --head: #eef9fd; }
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
body { margin: 0; background: #04101c; color: #cfe6f0; font: 17px/1.65 "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif; }
a { color: var(--cyan); text-underline-offset: 3px; }
a:focus-visible { outline: 2px solid var(--amber); outline-offset: 3px; }
.top { border-bottom: 1px solid var(--line); }
.top nav { max-width: 1060px; margin: 0 auto; padding: 14px 24px; display: flex; flex-wrap: wrap; gap: 6px 24px; font-size: 15px; }
.top a { text-decoration: none; padding: 4px 0; }
.top a:first-child { color: var(--head); font-weight: 600; margin-right: auto; }
.top a[aria-current] { color: var(--amber); }
main { max-width: 1060px; margin: 0 auto; padding: 40px 24px 72px; }
main > p, main > ul, main > ol, main > h2, main > h3, .prose { max-width: 720px; }
.crumbs { font-size: 14px; margin: 0 0 20px; color: #8ab4cc; }
h1 { color: var(--head); font-size: clamp(30px, 5vw, 46px); line-height: 1.15; letter-spacing: -0.01em; margin: 0 0 16px; max-width: 860px; text-wrap: balance; }
h2 { color: var(--head); font-size: 27px; line-height: 1.25; margin: 56px 0 12px; }
h3 { color: var(--head); font-size: 20px; line-height: 1.3; margin: 32px 0 8px; }
.lead { font-size: 20px; line-height: 1.55; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; margin: 28px 0 36px; }
.btn { display: inline-block; padding: 11px 20px; border: 1px solid var(--cyan); border-radius: 4px; text-decoration: none; }
.btn.main { background: var(--cyan); color: #04101c; font-weight: 600; }
.btn.exp { border-color: var(--amber); color: var(--amber); }
.btn.exp.main { background: var(--amber); color: #04101c; font-weight: 600; }
.btn.disabled { opacity: 0.52; pointer-events: none; cursor: default; }
.btn:hover { border-color: var(--amber); }
.dl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; max-width: 860px; margin: 28px 0 20px; }
.dl-card { border: 1px solid var(--line); border-radius: 6px; padding: 18px 20px; background: rgba(92, 225, 255, 0.03); display: flex; flex-direction: column; gap: 10px; }
.dl-card.exp { border-color: rgba(255, 179, 92, 0.34); background: rgba(255, 179, 92, 0.035); }
.dl-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.dl-badge { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; padding: 3px 8px; border-radius: 3px; background: rgba(92, 225, 255, 0.14); color: var(--cyan); }
.dl-card.exp .dl-badge { background: rgba(255, 179, 92, 0.16); color: var(--amber); }
.dl-ver { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 14px; color: var(--head); }
.dl-card p { margin: 0; font-size: 15px; line-height: 1.5; color: #b7d7e6; }
.dl-card .btn { text-align: center; margin-top: auto; }
.dl-meta { font-size: 13px; color: #8ab4cc; }
.dl-versions { margin-top: 2px; border-top: 1px solid var(--line); padding-top: 8px; font-size: 14px; }
.dl-card.exp .dl-versions { border-top-color: rgba(255, 179, 92, 0.24); }
.dl-versions summary { cursor: pointer; color: #8ab4cc; list-style: none; }
.dl-versions summary::-webkit-details-marker { display: none; }
.dl-versions summary::before { content: "+ "; color: var(--cyan); }
.dl-card.exp .dl-versions summary::before { color: var(--amber); }
.dl-versions[open] summary::before { content: "- "; }
.dl-versions ul { list-style: none; padding: 6px 0 0; margin: 0; }
.dl-versions li { margin: 5px 0; display: flex; justify-content: space-between; gap: 10px; }
.dl-links { display: flex; flex-wrap: wrap; gap: 12px; margin: 0 0 28px; }
img, video { display: block; max-width: 100%; height: auto; border-radius: 4px; }
.logo { width: min(100%, 520px); margin: 0 0 28px; }
figure { margin: 24px 0; }
figcaption { font-size: 14px; color: #8ab4cc; margin-top: 8px; }
.feature { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 16px 48px; align-items: start; padding: 32px 0; border-top: 1px solid var(--line); }
.feature h3 { font-size: 23px; }
.feature h3:first-child, .feature h2:first-child { margin-top: 0; }
.feature figure { margin: 0; }
.reels { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 24px; }
.reels figure { margin: 0; }
.reels video { width: 100%; aspect-ratio: 9 / 16; background: #02050a; }
.note { max-width: 720px; border-left: 3px solid var(--amber); padding: 4px 0 4px 18px; margin: 0 0 36px; }
.note p { margin: 8px 0; }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; max-width: 720px; font-size: 16px; margin: 16px 0; }
th, td { text-align: left; padding: 9px 12px 9px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
th { color: var(--head); font-weight: 600; }
code, pre { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 15px; color: #ffcf96; }
pre { background: #02080f; border: 1px solid var(--line); border-radius: 4px; padding: 14px 16px; overflow-x: auto; max-width: 720px; }
li { margin: 6px 0; }
.gallery { display: flex; flex-wrap: wrap; gap: 12px; margin: 32px 0; }
.gallery figure { margin: 0; flex: calc(var(--w) / var(--h) * 100) 1 calc(var(--w) / var(--h) * 280px); }
.gallery a { display: block; text-decoration: none; }
.gallery img { width: 100%; }
.gallery a:hover img { filter: brightness(1.12); }
.viewer { width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; border: 0; padding: 0; background: #000; color: #cfe6f0; }
.viewer[open] { display: grid; grid-template-rows: minmax(0, 1fr) auto; }
.viewer img { width: 100%; height: 100%; object-fit: contain; border-radius: 0; }
.viewer div { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 10px 20px; font-size: 15px; }
.viewer p { margin: 0 auto 0 0; }
.viewer button { font: inherit; color: var(--cyan); background: none; border: 1px solid var(--line); border-radius: 4px; padding: 6px 14px; cursor: pointer; }
.viewer button:hover { border-color: var(--amber); }
.viewer button:focus-visible { outline: 2px solid var(--amber); outline-offset: 2px; }
footer { border-top: 1px solid var(--line); }
footer div { max-width: 1060px; margin: 0 auto; padding: 24px; font-size: 15px; display: flex; flex-wrap: wrap; gap: 8px 24px; }
@media (max-width: 780px) { .feature { grid-template-columns: minmax(0, 1fr); } .top nav { gap: 6px 16px; font-size: 14px; } }
`;

// The full screen viewer for very large pictures, only on pages that use zoom.js
const ZOOM_CSS = `
.zoom-link { display: block; text-decoration: none; }
.zoom-link:hover img { filter: brightness(1.12); }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 24px; }
@media (max-width: 780px) { .pair { grid-template-columns: minmax(0, 1fr); } }
.zoom { width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; border: 0; padding: 0; background: #000; color: #cfe6f0; }
.zoom[open] { display: grid; grid-template-rows: minmax(0, 1fr) auto; }
.zoom .stage { min-width: 0; min-height: 0; }
html:has(.zoom[open]) { overflow: hidden; }
.zoom .stage :focus { outline: none; }
.zoom .stage:has(:focus-visible) + .bar { box-shadow: 0 -2px var(--amber); }
.zoom .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 20px; font-size: 15px; }
.zoom .bar p { margin: 0 auto 0 0; }
.zoom button { font: inherit; color: var(--cyan); background: none; border: 1px solid var(--line); border-radius: 4px; min-height: 44px; padding: 6px 14px; cursor: pointer; }
.zoom button:hover { border-color: var(--amber); }
.zoom button:focus-visible { outline: 2px solid var(--amber); outline-offset: 2px; }
`;

// The lists of what works, on the PlanetaREAT and StellaREAT pages
const COMPAT_CSS = `
main :target, main [id] { scroll-margin-top: 16px; }
.compat { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 8px 40px; margin: 24px 0; }
.compat h3 { margin-top: 8px; }
.compat ul { list-style: none; margin: 0; padding: 0; }
.compat li { position: relative; padding: 9px 0 9px 28px; border-top: 1px solid var(--line); }
.compat li::before { position: absolute; left: 2px; font-weight: 700; }
.yes li::before { content: "\\2713"; color: #6fe3a1; }
.no li::before { content: "\\2717"; color: #ff8a7a; }
.open li::before { content: "?"; color: var(--amber); }
`;
// The status bar on the PlanetaREAT page
const ALPHA_CSS = COMPAT_CSS + `
.alpha { background: var(--amber); color: #04101c; }
.alpha div { max-width: 1060px; margin: 0 auto; padding: 18px 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 28px; }
.alpha strong { font-size: clamp(28px, 4vw, 38px); line-height: 1.1; white-space: nowrap; }
.alpha p { flex: 1 1 380px; margin: 0; line-height: 1.5; }
.alpha a { color: inherit; font-weight: 600; }
.alpha a:focus-visible { outline-color: #04101c; }
.feature h2 { margin-top: 0; }
.videos [hidden] { display: none; }
.videos figure + figure { margin-top: 24px; }
.yt { position: relative; display: block; }
.yt::before { content: ""; position: absolute; inset: 0; margin: auto; width: 84px; height: 84px; border-radius: 50%; background: var(--cyan); }
.yt::after { content: ""; position: absolute; inset: 0; margin: auto; width: 26px; height: 30px; transform: translateX(4px); background: #04101c; clip-path: polygon(0 0, 100% 50%, 0 100%); }
.yt:hover::before { background: var(--amber); }
.videos iframe { display: block; width: 100%; aspect-ratio: 9 / 16; border: 0; border-radius: 4px; background: #000; }
.picks { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
.picks a { display: flex; align-items: center; gap: 12px; padding: 8px; border: 1px solid var(--line); border-radius: 4px; font-size: 14px; line-height: 1.4; text-decoration: none; color: #8ab4cc; }
.picks strong { display: block; font-size: 16px; color: var(--head); }
.picks a:hover, .picks a[aria-current] { border-color: var(--amber); }
.picks img { width: 45px; height: 80px; object-fit: cover; }
@media (max-width: 780px) { .videos { order: -1; } }
`;

const T = {
  en: { home: 'Reat Kay', studio: 'Video Studio', map: 'MapMaker', meridian: 'The Meridian', stella: 'StellaREAT', planeta: 'PlanetaREAT', about: 'About', station: 'Enter the 3D station', privacy: 'Privacy', crumbs: 'Breadcrumb' },
  de: { home: 'Reat Kay', studio: 'Video Studio', map: 'MapMaker', meridian: 'The Meridian', stella: 'StellaREAT', planeta: 'PlanetaREAT', about: 'Über mich', station: 'Zur 3D Station', privacy: 'Datenschutz', crumbs: 'Brotkrumen' },
};

// p: { path, lang, title, description, h1, crumbs: [[name, path]], og: {file, alt}, body, graph, alt: {lang: path}, noindex }
function render(p) {
  const lang = p.lang || 'en';
  const t = T[lang];
  const url = SITE + p.path;
  const up = p.absolute ? '/' : '../'.repeat(p.path.split('/').filter(Boolean).length) || './';
  const og = SITE + p.og.file;
  const trail = [['Reat Kay', ''], ...p.crumbs];
  const graph = [
    ...(p.graph || []),
    { '@type': 'BreadcrumbList', itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) },
  ];
  const studioPath = lang === 'de' ? 'de/video-studio/' : 'video-studio/';
  const link = (path, text) => `<a href="${up}${path}"${path === p.path ? ' aria-current="page"' : ''}>${esc(text)}</a>`;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.description)}" />
  <meta name="author" content="Reat Kay" />
  <meta name="p:domain_verify" content="f8d0aae0b340ff62cb578f4027d59539" />
  <meta name="robots" content="${p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-video-preview:-1'}" />
  <meta name="theme-color" content="#04101c" />
  ${p.noindex ? '' : `<link rel="canonical" href="${url}" />`}
  ${p.alt ? Object.entries(p.alt).map(([l, path]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${path}" />`).join('\n  ') : ''}
  <link rel="icon" href="${up}favicon.svg" type="image/svg+xml" />
  <link rel="sitemap" type="application/xml" href="${up}sitemap.xml" />
  <meta property="og:type" content="${p.ogType || 'website'}" />
  <meta property="og:site_name" content="Reat Kay" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${og}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(p.og.alt)}" />
  <meta property="og:locale" content="${lang === 'de' ? 'de_DE' : 'en_US'}" />
  <meta name="twitter:card" content="summary_large_image" />
  ${p.noindex ? '' : ldScript(graph)}
  <style>${CSS}${p.css || ''}</style>
  <script src="${up}consent.js" defer></script>${p.script ? `\n  <script src="${up}${p.script}" defer></script>` : ''}
</head>
<body>
<header class="top"><nav aria-label="Main">
  ${link('', t.home)} ${link(studioPath, t.studio)} ${link('mapmaker/', t.map)} ${link('the-meridian/', t.meridian)} ${link('stellareat/', t.stella)} ${link('planetareat/', t.planeta)} ${link('about/', t.about)}
</nav></header>
${p.banner ? p.banner(up) : ''}
<main>
  ${p.crumbs.length > 1 ? `<p class="crumbs">${p.crumbs.slice(0, -1).map(([n, path]) => `<a href="${up}${path}">${esc(n)}</a>`).join(' / ')} / ${esc(p.crumbs.at(-1)[0])}</p>` : ''}
  ${p.logo ? `<img class="logo" src="${up}${p.logo.file}" width="${p.logo.size[0]}" height="${p.logo.size[1]}" alt="${esc(p.logo.alt)}">` : ''}
  <h1>${esc(p.h1)}</h1>
${p.body(up)}
</main>
<footer><div>
  <a href="${up}">${t.station}</a>
  <a href="https://github.com/trontronicent">GitHub</a>
  <a href="https://www.instagram.com/reatkay">Instagram</a>
  <a href="${up}privacy/">${t.privacy}</a>
  ${p.alt ? (lang === 'de' ? `<a href="${up}video-studio/" hreflang="en" lang="en">English</a>` : `<a href="${up}de/video-studio/" hreflang="de" lang="de">Deutsch</a>`) : ''}
</div></footer>
${BEACON}
</body>
</html>
`.replace(/^[ \t]+\n/gm, '');
}

const SIZE = { pose: [768, 1344] };
const ALT_DE = {
  'audio-to-video': 'Formular für Audio zu Video mit der Wellenform eines Songs, einem orange markierten Loop und einem Textfeld für den Prompt',
  editor: 'Videoeditor mit der Vorschau eines gezeichneten tanzenden Mannes und einer Timeline mit Titel, drei Clips und Ton',
  'four-takes': 'Vergleich von vier Versionen desselben gezeichneten Mannes in Lederjacke, jede in einer anderen Tanzpose',
  pose: 'Gezeichneter Mann im grünen Kapuzenpulli, der im Regen auf einem Bahnsteig zwischen zwei Zügen winkt',
};
const makeShot = (alts) => (up, name, cap) => {
  const [w, h] = SIZE[name] || [1200, 1500];
  return `<figure><img src="${up}studio/img/${name}.webp" width="${w}" height="${h}" alt="${esc(alts[name])}" loading="lazy" decoding="async"><figcaption>${esc(cap)}</figcaption></figure>`;
};
const reelHtml = (up, r, title = r.title) => `<figure><video controls playsinline preload="none" poster="${up}studio/reels/${r.id}.webp" src="${up}studio/reels/${r.id}.mp4" width="720" height="1280" aria-label="${esc(title)}"></video><figcaption>${esc(title)} (${esc(r.dur)})</figcaption></figure>`;
const reelLd = (r, description) => {
  const [m, s] = r.dur.split(':').map(Number);
  return {
    '@type': 'VideoObject', name: r.title, description,
    thumbnailUrl: `${SITE}studio/reels/${r.id}.webp`, contentUrl: `${SITE}studio/reels/${r.id}.mp4`,
    uploadDate: REELS_UPLOADED, duration: `PT${m ? m + 'M' : ''}${s}S`, creator: { '@id': PERSON_ID },
  };
};

export const personLd = (chapters) => ({
  '@type': 'Person', '@id': PERSON_ID, name: 'Reat Kay', alternateName: ALTERNATE_NAMES, url: SITE,
  image: SITE + 'studio/welcome/hologram-still.webp',
  jobTitle: JOBS, sameAs: SAME_AS,
  description: 'Software and machine learning engineer, 3D filmmaker, music producer and DJ. Maker of Reat\'s Video Studio, Reat\'s MapMaker, StellaREAT, PlanetaREAT and The Meridian.',
  knowsAbout: [...new Set(chapters.slice(0, 3).flatMap((c) => c.tags))],
});

export function buildPages({ ABOUT_CHAPTERS, WHAT_IS, DEVLOG, SOURCE, IMG_ALT, tools }) {
  const shot = makeShot(IMG_ALT);
  const shotDe = makeShot(ALT_DE);
  const version = SOURCE.release.replace(/^v/, '');
  const dl = (d) => `${SOURCE.url}/releases/download/${SOURCE.release}/${d.file}`;
  const win = SOURCE.downloads.find((d) => d.os === 'Windows');
  const lin = SOURCE.downloads.find((d) => d.os === 'Linux');
  const allReels = WHAT_IS.sections.flatMap((s) => (s.reels || []).map((r) => ({ r, about: s.p })));
  const person = personLd(ABOUT_CHAPTERS);
  const app = {
    '@type': 'SoftwareApplication', '@id': APP_ID, name: "Reat's Video Studio", url: SITE + 'video-studio/',
    applicationCategory: 'MultimediaApplication', operatingSystem: 'Windows 10, Windows 11, Linux',
    softwareVersion: version, license: 'https://www.apache.org/licenses/LICENSE-2.0',
    description: WHAT_IS.lead, downloadUrl: SOURCE.releaseUrl, sameAs: SOURCE.url, isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    screenshot: ['editor', 'audio-to-video', 'loops'].map((n) => `${SITE}studio/img/${n}.webp`),
    author: { '@id': PERSON_ID },
  };
  const studioAlt = { en: 'video-studio/', de: 'de/video-studio/', 'x-default': 'video-studio/' };
  const ogStudio = { file: 'studio/og/video-studio.jpg', alt: "Reat's Video Studio: the timeline editor with clips cut to a song" };

  const barSeconds = (bars, bpm) => (bars * 4 * 60) / bpm;
  const fmt = (n) => `${n.toFixed(1)} s`;
  const mark = (n) => (n <= 16.0001 ? fmt(n) : n <= 20 ? `${fmt(n)} *` : `${fmt(n)} **`);
  const barTable = [90, 100, 110, 120, 124, 128, 140, 174].map((bpm) =>
    `<tr><th scope="row">${bpm} BPM</th>${[2, 4, 8].map((b) => `<td>${mark(barSeconds(b, bpm))}</td>`).join('')}</tr>`).join('\n    ');

  const studio = {
    path: 'video-studio/', title: "Reat's Video Studio · Free Local AI Music Video Maker",
    description: 'Free, open source AI video studio that runs on your own PC. Find loops on the beat, generate clips from your song and cut them on a timeline. Windows and Linux.',
    h1: 'Make AI music videos on your own computer',
    crumbs: [['Video Studio', 'video-studio/']], og: ogStudio, alt: studioAlt,
    graph: [app, person, ...allReels.map(({ r, about }) => reelLd(r, about))],
    body: (up) => `
  <p class="lead">${esc(WHAT_IS.lead)}</p>
  <div class="actions">
    <a class="btn main" href="${dl(win)}">Download for Windows</a>
    <a class="btn" href="${dl(lin)}">Download for Linux</a>
    <a class="btn" href="${SOURCE.url}">Source on GitHub</a>
  </div>
  <p>Version ${version}, public beta. Free and open source under the Apache 2.0 license. Built on ComfyUI and LTX 2.3 for video, and FLUX.2 Klein for images.</p>

  <h2>See it work</h2>
  <div class="reels">${allReels.map(({ r }) => reelHtml(up, r)).join('\n  ')}</div>

  <h2>What it does</h2>
  ${WHAT_IS.sections.map((s) => `<section class="feature"><div><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p></div>${s.img ? shot(up, s.img, s.cap || s.h) : ''}</section>`).join('\n  ')}

  <h2>What your computer needs</h2>
  <div class="scroll"><table>
    <tr><td></td><th scope="col">Minimum</th><th scope="col">Recommended</th></tr>
    <tr><th scope="row">System</th><td>Windows 10 or 11 (64 bit), or Linux x86_64</td><td>Windows 11 or Ubuntu 24.04</td></tr>
    <tr><th scope="row">GPU</th><td>NVIDIA with 12 GB VRAM. 8 GB works, but it is tight</td><td>24 GB VRAM, 16 GB is good</td></tr>
    <tr><th scope="row">RAM</th><td>32 GB</td><td>64 GB</td></tr>
    <tr><th scope="row">Disk</th><td>About 60 GB</td><td>About 104 GB more for all optional models</td></tr>
    <tr><th scope="row">NVIDIA driver</th><td>550 or newer</td><td>580 or newer</td></tr>
  </table></div>
  <h3>How long can a clip be?</h3>
  <p>Measured with 24 GB VRAM and 64 GB RAM: up to 16 seconds per clip at 1280x704, and up to 20 seconds at 960x544 or 768x448. RAM is the real limit for long videos. The built in limit tester finds the numbers for your own computer.</p>

  <h2>Install it</h2>
  <ol>
    <li>Download the archive for your system and unpack it into a folder with enough space. With Git, this works too and is easier to update:
      <pre>git clone ${SOURCE.url}.git</pre></li>
    <li>Start <code>install.bat</code> on Windows or <code>./install.sh</code> on Linux. A wizard opens in your browser.</li>
    <li>Follow the steps. The wizard checks the system, sets up Python, ComfyUI and the models, and finds models you already have on the disk.</li>
    <li>Start the studio with the launcher the installer created and generate a short first clip: 5 seconds at 768x448.</li>
  </ol>
  <p>If your own GPU is too small, there is a Google Colab notebook in the repository. Making videos needs an L4, A100 or G4 runtime with high RAM. The free T4 is only enough to try the installer.</p>

  <h2>Good to know</h2>
  <h3>Is anything uploaded?</h3>
  <p>No. The studio runs on your computer only. The internet is needed for the installation, because the models are downloaded from HuggingFace.</p>
  <h3>Can I use the videos commercially?</h3>
  <p>The studio itself is under Apache 2.0. The AI models are not part of it and each keeps its own license. Some allow non commercial use only, for example FLUX.2 Klein 9B, InsightFace for face swap and CodeFormer. The installer shows the license of every model.</p>
  <h3>Do I need to know ComfyUI?</h3>
  <p>No. The installer can set ComfyUI up for you and the studio runs it in the background. If you already have a ComfyUI, it can use that one.</p>
  <h3>Something broke. Where do I report it?</h3>
  <p>It is a beta, so that can happen. <a href="${SOURCE.issueUrl}">Open an issue on GitHub</a> and attach the diagnostics ZIP from the settings page. It contains no token, no prompts and no media.</p>

  <h2>Read on</h2>
  <ul>
    <li><a href="${up}video-studio/beat-synced-music-video/">How to make a music video that follows the beat</a>, with clip lengths for common tempos</li>
    <li><a href="${up}video-studio/devlog/">Dev log</a>, what changed and why</li>
    <li><a href="${up}#studio">Visit the studio's hangar</a> in the 3D station</li>
  </ul>`,
  };

  const editorReels = allReels.filter(({ r }) => /^editor-(audio|range)/.test(r.id));
  const guide = {
    path: 'video-studio/beat-synced-music-video/', ogType: 'article',
    title: 'How to Make a Beat Synced AI Music Video Locally',
    description: 'Make a music video on your own PC that follows the beat: find loops, generate clips from the sound, cut on bars. With a clip length table from 90 to 174 BPM.',
    h1: 'How to make an AI music video that follows the beat',
    crumbs: [['Video Studio', 'video-studio/'], ['Beat synced music video', 'video-studio/beat-synced-music-video/']],
    og: { file: 'studio/og/beat-guide.jpg', alt: 'Audio to video in the studio with a loop selected in the waveform of a song' },
    graph: [person, {
      '@type': 'Article', headline: 'How to make an AI music video that follows the beat',
      description: 'A local workflow with audio to video, a beat grid and clip lengths that fit whole bars.',
      image: SITE + 'studio/og/beat-guide.jpg', author: { '@id': PERSON_ID }, publisher: { '@id': PERSON_ID },
      datePublished: '2026-12-22', dateModified: '2026-12-22', about: { '@type': 'Thing', '@id': APP_ID, name: "Reat's Video Studio", url: SITE + 'video-studio/' }, mainEntityOfPage: SITE + 'video-studio/beat-synced-music-video/',
    }, ...editorReels.map(({ r, about }) => reelLd(r, about))],
    body: (up) => `
  <p class="lead">Most AI clips look fine alone and fall apart under a song, because their length has nothing to do with the music. The fix is to decide the length in bars first and generate second. I was a DJ before I built video tools, so this is the order that made sense to me.</p>
  <p>The steps use <a href="${up}video-studio/">Reat's Video Studio</a>, which is free and runs on your own computer. The clip length table below helps with any other tool too.</p>

  <h2>Clip lengths that fit whole bars</h2>
  <p>In 4/4 time a bar has four beats, so its length in seconds is 240 divided by the tempo. Four bars at 124 BPM last 7.7 seconds.</p>
  <div class="scroll"><table>
    <tr><th scope="col">Tempo</th><th scope="col">2 bars</th><th scope="col">4 bars</th><th scope="col">8 bars</th></tr>
    ${barTable}
  </table></div>
  <p>With 24 GB VRAM and 64 GB RAM I measured up to 16 seconds per clip at 1280x704 with LTX 2.3. Lengths with * only fit at 960x544 or 768x448, where the limit is 20 seconds. Lengths with ** need two clips. For most songs four bars are a good size: long enough to show something, short enough to throw away.</p>

  <h2>The steps</h2>
  <section class="feature"><div>
    <h3>1. Let the detector find the loops</h3>
    <p>Load your song in audio to video and press "Detect loopable areas". The detector looks for loopable parts on the beat grid and lists them. You can set how long a loop may be at most. Click one to use it for the clip.</p>
    <h3>2. Generate from the sound</h3>
    <p>The model hears the part of the song you picked, so the movement comes from the music and not only from the prompt. If a figure should also hold a pose, pose control can guide the arms while face and lips follow the sound.</p>
  </div>${shot(up, 'audio-to-video', 'Audio to video: the selected loop in the waveform, the detector below it.')}</section>
  <section class="feature"><div>
    <h3>3. Make several takes and be strict</h3>
    <p>Every generation lands as a take. Compare them side by side, keep one, reject the rest. If a take ends well, continue it from its last frame.</p>
  </div>${shot(up, 'four-takes', 'Four takes of the same prompt in the compare view.')}</section>
  <section class="feature"><div>
    <h3>4. Cut on bars, not on seconds</h3>
    <p>In the editor the ruler can count bars and beats, and cuts snap to them, from whole bars down to sixteenths and triplets. The grid follows live recordings with tempo changes and drift. If the detection is off, correct it with tap tempo, meter and downbeat, and check it with the metronome.</p>
  </div>${shot(up, 'loops', 'The editor with a looped range, transitions and markers on the timeline.')}</section>

  <h3>5. Fill the gaps from the timeline</h3>
  <p>Mark a range on the timeline and generate a clip from the sound right there. It lands back in place. When the edit is done, export it as MP4.</p>
  <div class="reels">${editorReels.map(({ r }) => reelHtml(up, r)).join('\n  ')}</div>

  <h2>Try it with your own song</h2>
  <p>You need an NVIDIA GPU with 12 GB VRAM or more and 32 GB RAM. The <a href="${up}video-studio/">Video Studio page</a> has the downloads and the full requirements.</p>
  <p>Two pieces I made from songs of my own, drawn live in the browser instead of generated as video: <a href="${up}a-little-weight/">A Little Weight</a> and <a href="${up}twenty-minutes/">Twenty Minutes</a>.</p>`,
  };

  const devlog = {
    path: 'video-studio/devlog/', title: "Dev Log · Reat's Video Studio",
    description: 'What changed in Reat\'s Video Studio and why: the beat grid editor, pose control, Linux support, the visual installer and the public beta.',
    h1: "Dev log of Reat's Video Studio",
    crumbs: [['Video Studio', 'video-studio/'], ['Dev log', 'video-studio/devlog/']], og: ogStudio, graph: [person],
    body: (up) => `
  <p class="lead">What changed in the studio and why, newest first. The full history is on <a href="${SOURCE.url}">GitHub</a>.</p>
  ${DEVLOG.map((d) => `<section class="${d.img ? 'feature' : 'prose'}"><div><h2>${esc(d.title)}</h2><p class="crumbs"><time datetime="${d.date}">${d.date}</time></p>${d.body.map((b) => `<p>${esc(b)}</p>`).join('')}</div>${d.img ? shot(up, d.img, d.title) : ''}</section>`).join('\n  ')}`,
  };

  const mapmaker = {
    path: 'mapmaker/', title: "Reat's MapMaker · Free Fantasy Map Generator for Windows",
    description: 'Free offline fantasy map generator. Type a seed and get a hand drawn looking parchment map with named regions, rivers and mountains. One exe, no installer.',
    h1: 'A fantasy world map from any word you type',
    crumbs: [['MapMaker', 'mapmaker/']],
    og: { file: 'studio/og/mapmaker.jpg', alt: 'A parchment style fantasy map of a land called Sarnreth, with mountains, forests, rivers and named regions' },
    graph: [person, {
      '@type': 'SoftwareApplication', name: "Reat's MapMaker", url: SITE + 'mapmaker/', applicationCategory: 'DesignApplication',
      operatingSystem: 'Windows 10, Windows 11', softwareVersion: '0.1', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' }, downloadUrl: `${MAP_REPO}/releases/latest`,
      screenshot: SITE + 'studio/img/mapmaker.webp', sameAs: MAP_REPO, author: { '@id': PERSON_ID },
      description: 'Procedural fantasy world map generator. Grows a world from a seed and draws it as an old chart on parchment.',
    }],
    body: (up) => `
  <p class="lead">Reat's MapMaker grows a whole world from a seed and draws it as an old chart: parchment, ink, a compass rose and a name for every region. It is free, works offline and is a single file for Windows.</p>
  <div class="actions">
    <a class="btn main" href="${MAP_REPO}/releases/latest">Download for Windows</a>
    <a class="btn" href="${MAP_REPO}">Project on GitHub</a>
  </div>
  <figure><img src="${up}studio/img/mapmaker.webp" width="1455" height="1075" alt="Reat's MapMaker with a generated parchment map of Sarnreth, made from the seed Kaerkhomtil" decoding="async"><figcaption>The land of Sarnreth, from the seed Kaerkhomtil@2.</figcaption></figure>

  <h2>What you get</h2>
  <ul>
    <li>Coastlines, mountain ranges, rivers, lakes, forests and all the names come out of the seed. Nothing is placed by hand.</li>
    <li>Four sizes, from about 770 km to about 3070 km across, and five climates.</li>
    <li>Click a name to rename or remove it, drag it somewhere else, or click on open map to add your own.</li>
    <li>Every map is saved as a PNG that remembers its seed and your edits, so you can open it later and keep working on it.</li>
  </ul>

  <h2>The same seed gives the same map, also years from now</h2>
  <p>Every seed carries the version of the generator that made it, like <code>Kaerkhomtil@2</code>. When the generator gets better, the old version stays in the program. Share the whole seed including the number after the @, and the other person gets exactly your map.</p>

  <h2>For your table, your story or your game</h2>
  <p>Do whatever you like with the maps you make. A small line that says "Created with Reat's MapMaker" sits under the frame, and I would be happy if you leave it there.</p>
  <p>The generator comes from a game I am working on. Before you found your colony there, you see the world as an old chart. I wanted those charts outside the game too, so I put a small window around it.</p>

  <h2>Requirements and limits</h2>
  <ul>
    <li>Windows 10 or 11, 64 bit. Everything it needs is inside the exe.</li>
    <li>No installer, no admin rights, no telemetry. It does not talk to the internet.</li>
    <li>Big worlds take a moment to draw, and every name edit redraws the map.</li>
    <li>There is no undo yet, so save a copy before larger edits.</li>
    <li>Some antivirus programs are nervous about single file programs like this one. That is a false alarm.</li>
  </ul>`,
  };

  // The Meridian: only what the Short, the channel and the trailer already tell. No plot, no names of crew.
  const MERIDIAN_ID = SITE + 'the-meridian/#series';
  const meridianLd = { '@type': 'CreativeWorkSeries', '@id': MERIDIAN_ID, name: 'The Meridian', url: SITE + 'the-meridian/' };
  // Every devlog page starts with this, because many readers arrive from a search and never saw the main page
  const aboutMeridian = (up) => `<div class="note"><p><strong>New here?</strong> <a href="${up}the-meridian/">The Meridian</a> is a 3D animated sci-fi series I am making in Blender. It is about a single ship, the last battlecarrier of a fallen empire. New shots appear on YouTube at <a href="${MERIDIAN_CHANNEL}">@TheMeridian3D</a>.</p></div>`;
  const followMeridian = (up) => `<div class="actions">
    <a class="btn main" href="${MERIDIAN_CHANNEL}">Follow @TheMeridian3D on YouTube</a>
    <a class="btn" href="${up}the-meridian/">More about The Meridian</a>
  </div>`;
  const UNIFORM_DIR = 'studio/meridian/devlog/uniform/';
  const INSIGNIA_ALT = 'Gold uniform parts laid out on dark navy cloth: two braided shoulder boards, badges with a blade in front of a globe, pilot wings, a belt buckle, five buttons and sleeve stripes';
  const UNIFORM = {
    path: 'the-meridian/devlog/captains-uniform/', date: '2026-12-26',
    h1: 'The captain\'s uniform, close enough to count the threads',
    teaser: 'The badges, buttons and braids of the officer uniform in one picture with 133 megapixels. You can zoom in until you see single fibers.',
  };
  const meridianShot = (up, name, alt, cap, lazy = true) => `<figure><img src="${up}studio/meridian/${name}.webp" width="1600" height="900" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async"><figcaption>${esc(cap)}</figcaption></figure>`;
  const meridian = {
    path: 'the-meridian/', ogType: 'article',
    title: 'The Meridian · A 3D Sci-Fi Series Made in Blender',
    description: 'The Meridian is an animated sci-fi series in the making, rendered in Blender. Meet the 700 meter battlecarrier and watch the opening shot in the Arkanus Sector.',
    h1: 'The Meridian: a sci-fi series I am making in Blender',
    crumbs: [['The Meridian', 'the-meridian/']],
    og: { file: 'studio/og/meridian.jpg', alt: 'The battlecarrier Meridian above a planet, with a burning orange star behind her stern' },
    graph: [person, {
      '@type': 'CreativeWorkSeries', '@id': MERIDIAN_ID, name: 'The Meridian', url: SITE + 'the-meridian/', genre: 'Science fiction', inLanguage: 'en',
      description: 'Short cinematic sci-fi episodes that follow the battlecarrier Meridian on her journey, rendered in Blender.',
      image: SITE + 'studio/og/meridian.jpg', sameAs: MERIDIAN_CHANNEL, creator: { '@id': PERSON_ID },
    }, {
      '@type': 'Article', headline: 'The Meridian: a sci-fi series I am making in Blender',
      description: 'The ship, the opening shot and how it is built.',
      image: SITE + 'studio/og/meridian.jpg', author: { '@id': PERSON_ID }, publisher: { '@id': PERSON_ID },
      datePublished: '2026-12-24', dateModified: '2027-01-01', about: { '@id': MERIDIAN_ID }, mainEntityOfPage: SITE + 'the-meridian/',
    }, {
      '@type': 'VideoObject', name: 'Somewhere in the Arkanus Sector', description: 'The Meridian enters the Arkanus Sector. Her lights come on in the dark, then a star rises behind the hull. Rendered in Blender.',
      thumbnailUrl: SITE + 'studio/meridian/arkanus-sector.webp', contentUrl: SITE + 'studio/meridian/arkanus-sector.mp4',
      uploadDate: '2026-12-24T00:13:59-08:00', duration: 'PT9S', isPartOf: { '@id': MERIDIAN_ID }, creator: { '@id': PERSON_ID },
    }],
    body: (up) => `
  <p class="lead">The Meridian is a 3D animated sci-fi series about a single ship: the last battlecarrier of an empire that fell silent two hundred years ago. I am building it in Blender, and the first shot is ready to watch.</p>
  <div class="actions">
    <a class="btn main" href="${MERIDIAN_CHANNEL}">Follow @TheMeridian3D on YouTube</a>
    <a class="btn" href="${MERIDIAN_SHORT}">Watch the Short on YouTube</a>
    <a class="btn" href="${MERIDIAN_REDDIT}" target="_blank" rel="noopener noreferrer">r/spaceships on Reddit</a>
  </div>
  ${meridianShot(up, 'hero', 'The long grey battlecarrier Meridian above a blue planet, with a huge orange star burning behind her stern', 'The Meridian in front of the star of the Arkanus Sector.', false)}

  <section class="feature"><div>
    <h2>The first shot: somewhere in the Arkanus Sector</h2>
    <p>It starts almost black. The lights of the ship come on one after another, from bow to stern, and for a moment they are all you can see. Then a star rises behind the hull and you get an idea of how big she is.</p>
    <p>This is the opening of a longer sequence I am working on. The Short went up on my own channel. Everything that comes next goes to <a href="${MERIDIAN_CHANNEL}">@TheMeridian3D</a>, so that is the place to follow.</p>
  </div><figure><video controls playsinline preload="none" poster="${up}studio/meridian/arkanus-sector.webp" src="${up}studio/meridian/arkanus-sector.mp4" width="720" height="1280" aria-label="Somewhere in the Arkanus Sector"></video><figcaption>Somewhere in the Arkanus Sector (0:09)</figcaption></figure></section>

  <h2>The ship</h2>
  <p>When the Terran Imperium fell, its fleets scattered and its shipyards went cold. One battlecarrier never stood down. She has no fleet behind her and no orders left to follow.</p>
  <div class="scroll"><table>
    <tr><th scope="row">Class</th><td>Battlecarrier, the last of her kind</td></tr>
    <tr><th scope="row">Length</th><td>700 meters</td></tr>
    <tr><th scope="row">Guns</th><td>89: 23 heavy turrets with four barrels each, and 66 flak guns</td></tr>
    <tr><th scope="row">Fighters</th><td>30</td></tr>
    <tr><th scope="row">Hangars</th><td>2</td></tr>
  </table></div>
  ${meridianShot(up, 'hangar', 'Open hangar in the side of the ship with parked fighters, a transport and small crew figures, while two fighters fly past outside', 'Hangar 1. The small figures on the deck are crew.')}
  ${meridianShot(up, 'core', 'View along a deep gap in the hull with lit windows on both walls and a glowing orange core at the bottom', 'The ship is built around a burning core. You can look down into it from above.')}

  <h2>How it is made in Blender</h2>
  <p>The ship is modeled at real size, one Blender unit is one meter. That keeps everything honest: a deck is as high as a person needs it, a fighter has to fit through the hangar door, and a turret has to turn without hitting the one next to it.</p>
  <p>The pictures are rendered with Cycles. Turrets, hangar doors, missile hatches, engines and the armor over the core all move and have their own controls, so one model works for a quiet flyby and for a battle.</p>
  <p>The star is real geometry too, with a corona and flares. The ship stands in its light and the planet throws its shadow the right way. I am turning it into an add-on for Blender called <a href="${up}stellareat/">StellaREAT</a>.</p>
  ${meridianShot(up, 'turret', 'Close view of a heavy gun turret with four worn barrels on riveted grey armor plates', 'One of the 23 heavy turrets.')}

  <section class="feature"><div>
    <h2>From the devlog</h2>
    <h3><a href="${up}${UNIFORM.path}">${esc(UNIFORM.h1)}</a></h3>
    <p>${esc(UNIFORM.teaser)}</p>
    <p><a href="${up}the-meridian/devlog/">All devlog entries</a></p>
  </div><figure><a href="${up}${UNIFORM.path}"><img src="${up}${UNIFORM_DIR}insignia.webp" width="1600" height="900" alt="${esc(INSIGNIA_ALT)}" loading="lazy" decoding="async"></a></figure></section>

  <h2>What comes next</h2>
  <p>I am working on the intro, a film of about a minute and a half with the ship, her fighters and her first battle on screen. Short episodes should follow after that. There is no date yet, because I would rather finish a shot than announce it.</p>
  <p>If you want to see it grow, follow <a href="${MERIDIAN_CHANNEL}">The Meridian on YouTube</a>. If you like spaceships in general, have a look at <a href="${MERIDIAN_REDDIT}" target="_blank" rel="noopener noreferrer">r/spaceships on Reddit</a>. My home page is also a <a href="${up}">3D space station</a> you can fly through right in the browser.</p>`,
  };

  // [file, width, height, part of the 16K picture (left, top, width, height), alt text, caption]
  const zoomShot = (up, [file, w, h, part, alt, cap], lazy = true) => `<figure><a class="zoom-link" href="${up}${UNIFORM_DIR}insignia-large.webp" data-zoom="${part}"><img src="${up}${UNIFORM_DIR}${file}.webp" width="${w}" height="${h}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async"></a><figcaption>${esc(cap)}</figcaption></figure>`;
  const uniform = {
    path: UNIFORM.path, ogType: 'article', script: 'zoom.js', css: ZOOM_CSS,
    title: 'Sci-Fi Uniform Insignia in Blender, in 16K · The Meridian',
    description: 'Braided shoulder boards, worn brass badges and real cloth: how I built the officer insignia of The Meridian in Blender. With a 16K render to zoom into.',
    h1: UNIFORM.h1,
    crumbs: [['The Meridian', 'the-meridian/'], ['Devlog', 'the-meridian/devlog/'], ['The captain\'s uniform', UNIFORM.path]],
    og: { file: 'studio/og/meridian-uniform.jpg', alt: INSIGNIA_ALT },
    graph: [person, meridianLd, {
      '@type': 'BlogPosting', headline: UNIFORM.h1, description: UNIFORM.teaser, inLanguage: 'en',
      image: [{ '@type': 'ImageObject', name: 'Officer insignia of The Meridian', description: INSIGNIA_ALT, contentUrl: `${SITE}${UNIFORM_DIR}insignia-large.webp`, width: 3840, height: 2160, creator: { '@id': PERSON_ID } }, SITE + 'studio/og/meridian-uniform.jpg'],
      author: { '@id': PERSON_ID }, publisher: { '@id': PERSON_ID }, datePublished: UNIFORM.date, dateModified: UNIFORM.date,
      about: { '@id': MERIDIAN_ID }, isPartOf: { '@type': 'Blog', '@id': SITE + 'the-meridian/devlog/#blog', name: 'The Meridian Devlog', url: SITE + 'the-meridian/devlog/' }, mainEntityOfPage: SITE + UNIFORM.path,
    }],
    body: (up) => `
  <p class="crumbs"><time datetime="${UNIFORM.date}">${UNIFORM.date}</time></p>
  <p class="lead">The officers of the Meridian wear navy blue with gold. I laid out the badges, buttons and braids of that uniform on its own cloth and rendered it at 15360 x 8640 pixels, so you can look at each piece as closely as you like.</p>
  ${aboutMeridian(up)}
  ${zoomShot(up, ['insignia', 1600, 900, '', INSIGNIA_ALT, 'All parts at the size they have on the uniform. Select the picture to zoom in.'], false)}
  <div class="actions"><a class="btn main" href="${up}${UNIFORM_DIR}insignia-large.webp" data-zoom="">Zoom into the 16K render</a></div>

  <h2>Braided shoulder boards</h2>
  <p>Only the captain wears the braided boards, all other officers have flat ones covered in gold cloth. The braid is real geometry: three strands with three cords each, and every cord is twisted from three thinner ones. A small relaxation step pushes the cords apart until they rest on each other instead of cutting through.</p>
  <p>This close up, the ends were the hard part. On the uniform you never see where the cords stop. Here you would, so I braided them longer. Now they run around the edge of the board and end underneath it.</p>
  ${zoomShot(up, ['braids', 1200, 1500, '864,960,3456,4272', 'Two shoulder boards side by side, each covered by a thick braid of twisted golden cords', 'The shoulder boards of the captain. Select any picture here to jump to that spot in the 16K render.'])}

  <h2>Badges of old brass</h2>
  <p>The sign of the ship is a blade in front of an open globe, with a small star in the gap of the ring. It sits on the cap, and each side of the collar carries one half of it. The three windows are the badge of the bridge crew, the wings belong to the pilots.</p>
  <p>The badges are dull and tarnished, dark in the recesses and bright along the edges. The color of the metal is not a guess: gold and brass are calculated from measured optical data, and the tarnish is a film of oxide only a few nanometers thick.</p>
  <p>The little star on the cap is a separate piece, and on this cloth it would have floated in the air. I had to cut it loose so that it lies down like everything else.</p>
  ${zoomShot(up, ['emblem', 1600, 900, '5376,1008,3936,1392', 'Three brass emblems on navy cloth: a full globe with a blade and a small star in the middle, and one half of it on each side', 'The cap emblem in the middle, the two collar halves beside it.'])}
  <div class="pair">
  ${zoomShot(up, ['bridge-badge', 1600, 900, '4752,2736,2592,1248', 'Brass badge with three window frames, a four pointed star in the middle one and two bars below', 'The bridge badge. The second, thin bar is only for the captain.'])}
  ${zoomShot(up, ['wings', 1600, 900, '6000,4224,2736,1296', 'Brass pilot wings with three curved feathers on each side of an upright blade', 'The wings of the pilots.'])}
  </div>

  <h2>Buckle and buttons</h2>
  <p>The first buckle was fine on a belt, but at this size you could see small steps around the round recess. I rebuilt its surface from a height map: same shape, no steps. The buttons carry the same seal and have scratches from being worn.</p>
  <div class="pair">
  ${zoomShot(up, ['buckle', 1500, 1000, '864,5520,2832,2160', 'Rectangular golden belt buckle with a round dark recess that holds the brass seal of the ship', 'The belt buckle with the seal of the ship.'])}
  ${zoomShot(up, ['buttons', 1600, 900, '4080,6288,5088,1104', 'Five round golden buttons with a corded rim, each turned a little differently on navy cloth', 'Five buttons, all turned a little differently.'])}
  </div>

  <h2>The picture in numbers</h2>
  <div class="scroll"><table>
    <tr><th scope="row">Size</th><td>15360 x 8640 pixels, 133 megapixels</td></tr>
    <tr><th scope="row">Renderer</th><td>Blender 5.1 with Cycles, 2048 samples per pixel</td></tr>
    <tr><th scope="row">Render time</th><td>1 hour and 9 minutes, in 16 overlapping parts</td></tr>
    <tr><th scope="row">Camera</th><td>100 mm at f/64, so everything stays sharp</td></tr>
  </table></div>
  <p>The cloth gives way a little under each piece, and the fine hairs on it are real curves. Zoom in on an empty spot and you will find them.</p>
  <p>The original file has about 700 MB. The viewer on this page only loads the small tiles you are looking at, so it also works on a phone.</p>

  <h2>More from the ship</h2>
  <p>These uniforms belong to the officers of a 700 meter battlecarrier. You can see her, and the first shot of the series, on <a href="${up}the-meridian/">the main page of The Meridian</a>. What I write next goes into the <a href="${up}the-meridian/devlog/">devlog</a>.</p>
  ${followMeridian(up)}
  <dialog class="zoom" aria-label="Zoom into the 16K render" data-tiles="${UNIFORM_DIR}tiles/" data-width="15360" data-height="8640"><div class="stage"></div><div class="bar"><p aria-live="polite">Scroll or pinch to zoom, drag to move.</p><button type="button" data-zoom-by="1.6">Zoom in</button><button type="button" data-zoom-by="0.625">Zoom out</button><button type="button" data-all>Show all</button><button type="button" data-close>Close</button></div></dialog>`,
  };

  const meridianLog = {
    path: 'the-meridian/devlog/', title: 'The Meridian Devlog · Making a Sci-Fi Series in Blender',
    description: 'Behind the scenes of The Meridian: how the ship, the uniforms and the shots of a 3D animated sci-fi series are made in Blender.',
    h1: 'Devlog: how The Meridian is made',
    crumbs: [['The Meridian', 'the-meridian/'], ['Devlog', 'the-meridian/devlog/']],
    og: { file: 'studio/og/meridian-uniform.jpg', alt: INSIGNIA_ALT },
    graph: [person, meridianLd, {
      '@type': 'Blog', '@id': SITE + 'the-meridian/devlog/#blog', name: 'The Meridian Devlog', url: SITE + 'the-meridian/devlog/', inLanguage: 'en',
      about: { '@id': MERIDIAN_ID }, author: { '@id': PERSON_ID },
      blogPost: [{ '@type': 'BlogPosting', headline: UNIFORM.h1, url: SITE + UNIFORM.path, datePublished: UNIFORM.date, image: SITE + 'studio/og/meridian-uniform.jpg', author: { '@id': PERSON_ID } }],
    }],
    body: (up) => `
  <p class="lead">Ships, uniforms, light and the things that went wrong on the way. Newest entry first.</p>
  ${aboutMeridian(up)}
  <section class="feature"><div>
    <h2><a href="${up}${UNIFORM.path}">${esc(UNIFORM.h1)}</a></h2>
    <p class="crumbs"><time datetime="${UNIFORM.date}">${UNIFORM.date}</time></p>
    <p>${esc(UNIFORM.teaser)}</p>
  </div><figure><a href="${up}${UNIFORM.path}"><img src="${up}${UNIFORM_DIR}insignia.webp" width="1600" height="900" alt="${esc(INSIGNIA_ALT)}" decoding="async"></a></figure></section>
  ${followMeridian(up)}`,
  };

  // StellaREAT: the zip lies next to the list Blender reads for updates. For a new version replace the zip, then
  // blender --command extension server-generate --repo-dir=stellareat/download
  // That writes a path next to the list, change archive_url to the GitHub release afterwards (both work here).
  // The parameters let Blender add the list as a repository when the link is dragged into its window.
  const stellaPkg = JSON.parse(fs.readFileSync(new URL('../stellareat/download/index.json', import.meta.url), 'utf8')).data[0];
  const stellaRepo = 'https://github.com/rkayswiss/stellareat';
  const stellaZip = new URL(stellaPkg.archive_url, SITE + 'stellareat/download/').href;
  const stellaDrag = `${stellaZip}?repository=${encodeURIComponent(SITE + 'stellareat/download/index.json')}&amp;blender_version_min=${stellaPkg.blender_version_min}`;
  // Version channels for StellaREAT. Keep stellareat/download/index.json on Beta only so Blender auto-updates
  // never push an Experimental build onto Beta users. Add entries to `experimental` once a release ZIP is live.
  const stellaBetaVersions = [
    { version: stellaPkg.version, label: `v${stellaPkg.version} (Latest Beta)`, href: stellaDrag, note: 'Blender 5.1+, auto-update' },
  ];
  const stellaExpVersions = [
    { version: '0.4.0-exp.1', label: 'v0.4.0-exp.1 (Neutron Stars)', href: `${stellaRepo}/releases/download/v0.4.0-exp.1/stellareat-0.4.0-exp.1.zip`, note: 'Manual ZIP install' },
  ];
  const renderVersionList = (items, summaryLabel, emptyNote) => {
    if (!items.length) return `<details class="dl-versions"><summary>${esc(summaryLabel)}</summary><p class="dl-meta">${esc(emptyNote)}</p></details>`;
    const rows = items.map((v) => `<li><a href="${v.href}">${esc(v.label)}</a><span class="dl-meta">${esc(v.note || '')}</span></li>`).join('');
    return `<details class="dl-versions"><summary>${esc(summaryLabel)} (${items.length})</summary><ul>${rows}</ul></details>`;
  };
  const latestExp = stellaExpVersions[0] || null;
  const STELLA_ID = SITE + 'stellareat/#app';
  const starShot = (up, name, alt, cap, [w, h] = [1600, 900], lazy = true) => `<figure><img src="${up}studio/stellareat/${name}.webp" width="${w}" height="${h}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async"><figcaption>${esc(cap)}</figcaption></figure>`;
  const stellareat = {
    path: 'stellareat/', ogType: 'article', css: COMPAT_CSS,
    title: 'StellaREAT · A Star Generator Add-on for Blender',
    description: 'StellaREAT is a Blender add-on that builds cinematic stars from a spectral class: plasma, sunspots, corona, moving arcs and light. Free and open source, now in beta.',
    h1: 'StellaREAT: stars for Blender, from a spectral class',
    crumbs: [['StellaREAT', 'stellareat/']],
    logo: { file: 'studio/stellareat/logo.webp', size: [1040, 280], alt: 'StellaREAT logo: a golden star with orbits' },
    og: { file: 'studio/og/stellareat.jpg', alt: 'A glowing orange star with a corona and plasma arcs, next to the StellaREAT logo' },
    graph: [person, {
      '@type': 'SoftwareApplication', '@id': STELLA_ID, name: 'StellaREAT', url: SITE + 'stellareat/',
      applicationCategory: 'MultimediaApplication', applicationSubCategory: 'Blender add-on', operatingSystem: 'Windows', softwareRequirements: 'Blender 5.1 or newer',
      description: 'Blender add-on that builds animated, cinematic stars from a spectral class.',
      softwareVersion: stellaPkg.version, downloadUrl: stellaZip, license: 'https://www.gnu.org/licenses/gpl-3.0.html', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
      image: SITE + 'studio/og/stellareat.jpg', creativeWorkStatus: 'Beta', author: { '@id': PERSON_ID },
    }],
    body: (up) => `
  <p class="lead">Pick a spectral class, press one button, and a complete star stands in your Blender scene: boiling plasma, sunspots, a corona, arcs that move, and a lamp that lights everything around it.</p>
  <p>It started with the star of <a href="${up}the-meridian/">The Meridian</a>, my sci-fi series. I turned it into an add-on that can make all kinds of stars. It is free, open source and in beta.</p>
  <div class="dl-grid" id="downloads">
    <section class="dl-card" aria-labelledby="dl-beta-title">
      <div class="dl-head">
        <span class="dl-badge" id="dl-beta-title">Beta: Recommended</span>
        <span class="dl-ver">v${esc(stellaPkg.version)}</span>
      </div>
      <p>The public beta, and the better choice for everyday scenes. Supports automatic updates via Blender's repository link.</p>
      <a class="btn main" href="${stellaDrag}">Download Beta ${esc(stellaPkg.version)}</a>
      <p class="dl-meta">Blender 5.1+ · ZIP · Auto-update enabled</p>
      ${renderVersionList(stellaBetaVersions, 'Select Beta version', 'No Beta versions listed yet.')}
    </section>

    <section class="dl-card exp" aria-labelledby="dl-exp-title">
      <div class="dl-head">
        <span class="dl-badge" id="dl-exp-title">Experimental</span>
        <span class="dl-ver">${latestExp ? `v${esc(latestExp.version)}` : 'Next'}</span>
      </div>
      <p>Preview of what comes next: neutron stars, pulsars, magnetars, and an experimental generator with finer plasma and eruptions you can place by hand. Kept separate so Beta auto-updates stay safe.</p>
      ${latestExp
        ? `<a class="btn exp main" href="${latestExp.href}">Download Experimental ${esc(latestExp.version)}</a>`
        : `<span class="btn exp main disabled" aria-disabled="true">Coming soon</span>`}
      <p class="dl-meta">Back up scenes before testing. Does not overwrite Beta auto-updates.</p>
      ${renderVersionList(stellaExpVersions, 'Select Experimental version', 'First experimental build is currently in testing.')}
      <p class="dl-meta"><a href="#experimental-tests">Test results so far</a></p>
    </section>
  </div>
  <div class="dl-links">
    <a class="btn" href="#install">How to install it</a>
    <a class="btn" href="${stellaRepo}">GitHub</a>
    <a class="btn" href="${stellaRepo}/releases">All releases</a>
  </div>
  <div class="note">
    <p><strong>This is a beta.</strong> It can still have bugs, and settings may change before version 1.0. Save your scene before you try it.</p>
    <p><strong>Version channels:</strong> <strong>Beta</strong> gets the tested releases and receives Blender auto-updates. <strong>Experimental</strong> builds are strictly opt-in previews for testing new features early; always save a backup of your scene first.</p>
    <p><strong>Version stability:</strong> Future generator updates are designed not to break your existing scenes.</p>
    <p><strong>Beta, tested:</strong> Windows with Blender 5.1 and 5.3, in Cycles (NVIDIA GPU and processor), Eevee and Workbench. Workbench only shows a plain preview.</p>
    <p><strong>Beta, not tested yet:</strong> Mac, Linux, AMD and Intel GPUs. Other render engines like Octane or Redshift are not supported.</p>
  </div>

  <h2 id="experimental-tests">Experimental: test results</h2>
  <p>These are the results for version ${esc(latestExp ? latestExp.version : '')}.</p>
  <div class="compat">
    <section><h3>Tested and working</h3>
      <ul class="yes">
        <li>Blender 5.1 and 5.3 on Windows</li>
        <li>Blender 5.3 on Linux, tested in WSL</li>
        <li>Cycles on an NVIDIA GPU (Windows) and on the processor (Linux)</li>
        <li>Every switch of the neutron star, all quality levels, saving and loading</li>
        <li>Stars from Beta 0.3.0 stay the same: 87 comparisons, no difference</li>
      </ul></section>
    <section><h3>Known limits</h3>
      <ul class="no">
        <li>Beta and Experimental cannot run at the same time. If both are on, Experimental waits and shows a button to switch</li>
        <li>Neutron stars and stars from the experimental generator can still look different in the next build</li>
        <li>Parts of a neutron star can flash gray for a moment in the live view</li>
      </ul></section>
    <section><h3>Not tested yet</h3>
      <ul class="open">
        <li>Eevee beyond a few test pictures on Windows</li>
        <li>Eevee and GPU rendering on Linux</li>
        <li>Mac</li>
        <li>AMD and Intel GPUs</li>
      </ul></section>
  </div>
  ${starShot(up, 'hero', 'Orange star with a network of dark and bright plasma, long corona streamers and plasma arcs at its edge', 'Signature, the star of The Meridian. It is one of seven presets.', undefined, false)}

  <h2>From blue giants to red dwarfs</h2>
  <p>The classes O, B, A, F, G, K and M are the ones astronomers use, from the hottest to the coolest. Color, spots and arcs follow from that: hot stars are smooth and blue with a wide wind, cool ones are orange or red with dark spots and big arcs.</p>
  ${starShot(up, 'classes', 'Eight stars side by side: blue O and B stars, a white A star, a pale F star, a golden G star, orange K stars and a red M star', 'All seven classes, and the Signature star.', [1600, 798])}
  <p>It is made for film, so some things are bent on purpose. A real star is nearly white and far too bright to show any detail. Here the colors are deeper and the corona is much brighter than it would be.</p>

  <h2>Close enough to land on</h2>
  <p>A detail slider adds finer and finer plasma, so the camera can go from the whole disc down to just above the surface. A star can have a radius of ten kilometers in the scene, and one button places a camera at the edge or over the ground.</p>
  ${starShot(up, 'edge', 'Close view of the edge of a star with huge plasma arcs rising from the surface', 'At the edge of the Signature star.')}
  ${starShot(up, 'giant', 'View across the surface of a giant star toward a sunspot with plasma rising above it', 'Just above a star with a radius of one kilometer.')}

  <h2>Simple, or every single knob</h2>
  <p>Simple mode has a handful of sliders: class, activity, size, detail, seed. Custom mode opens up the rest, and everything stays editable after the star is made.</p>
  <ul>
    <li><strong>Arcs:</strong> number, height, width, thickness, how much they differ, how they sway, and an eruption slider that lets them burst out of the surface</li>
    <li><strong>Surface and spots:</strong> turbulence, granules, size and number of spots, bright veins around them</li>
    <li><strong>Corona and halo:</strong> brightness, reach, heat and streamers</li>
    <li><strong>Animation:</strong> speed for each part, rotation, or everything frozen</li>
    <li><strong>Seeds:</strong> the same number always gives the same star, and spots and arcs can have their own</li>
  </ul>
  ${starShot(up, 'arcs', 'Nine versions of the same orange star with narrow, wide, high, thin, thick, equal and very different arcs', 'One star, nine settings for the arcs.', [1400, 1400])}

  <h2>It moves</h2>
  <p>Plasma, arcs and corona move without a single keyframe. For this two second clip I sped them up so that you can see the flow, and used the eruption slider to let the arcs grow. Normally a star is calmer than that.</p>
  <figure><video controls muted playsinline preload="none" poster="${up}studio/stellareat/animation.webp" src="${up}studio/stellareat/animation.mp4" width="1920" height="1080" aria-label="Two second clip of an orange star: the plasma flows, the arcs grow and the camera moves slowly closer. No sound."></video><figcaption>Two seconds, no sound. Also in <a href="${up}studio/stellareat/animation-4k.mp4">4K</a>.</figcaption></figure>

  <h2>Your own colors</h2>
  <p>Surface, spots, edge, corona, arcs and halo can each have their own color or a gradient. That is where physics ends and the fun begins.</p>
  ${starShot(up, 'golden-arcs', 'Deep blue star with golden plasma arcs around its edge', 'A blue star with golden arcs.')}
  ${starShot(up, 'nebula', 'Violet star surface below a huge arc that fades from violet to pink and cream', 'The Nebula gradient, close up.')}

  <h2>It lights your scene</h2>
  <p>Every star brings its own lamp in the matching color. The light gets weaker with distance, like real light, so a planet gets its crescent without any extra work.</p>
  ${starShot(up, 'planet', 'Golden star on the left and the thin lit crescent of a dark planet on the right', 'Golden Sun with a planet. The star is the only light.')}

  <p>There are more pictures, and larger ones, in the <a href="${up}stellareat/gallery/">StellaREAT gallery</a>.</p>

  <h2 id="install">Install it</h2>
  <p>You need Blender 5.1 or newer. There are two ways:</p>
  <ul>
    <li><strong>Drag it in (Beta auto-updates):</strong> open Blender and drag the <a href="${stellaDrag}">Beta download link</a> from your browser into its window. The first time, Blender only asks to add this page as a repository, and there you choose whether it checks for updates. Then drag the same link in once more and confirm with Enable Add-on checked.</li>
    <li><strong>From the file (recommended for Experimental or pinned versions):</strong> pick a specific version above, save the ZIP and leave it packed. In Blender open Edit, Preferences, Add-ons, then the small arrow at the top right, and choose Install from Disk. This keeps that exact version pinned with no automatic updates.</li>
  </ul>
  <p>Then press N in the 3D view, open the StellaREAT tab and press Create Star. Switch the view to Rendered to see it glow.</p>
  <p>Does Eevee say "Shadow buffer full" when you are close to the star? The star itself looks the same, but shadows in your scene can go missing. Open the Render properties, then Performance, Memory, and set Shadow Pool to 1 GB.</p>

  <h2>Where it stands</h2>
  <p>Version ${stellaPkg.version} is the first public beta. Cycles gives the best picture, Eevee comes close. The add-on needs nothing besides Blender, and once installed it works offline.</p>
  <p>The license is GPL 3 or later, and the ZIP is the complete source code. Whatever you render with it is yours. Releases and source notes live on <a href="${stellaRepo}">GitHub</a>. I also plan to offer it on the Blender Extensions platform and will link it here when it is there. You can see its star at work in <a href="${up}the-meridian/">The Meridian</a>.</p>`,
  };

  // [file, width, height of the large picture, title, alt text, one line about it]
  const ART = [
    ['eclipse', 3840, 2160, 'Eclipse', 'A black planet exactly in front of an orange star, so only a ring of fire, tall plasma arcs and long corona streamers are visible around it', 'A planet covers the whole disc and leaves the corona.'],
    ['ringed', 3840, 1646, 'Blue giant with a ringed planet', 'A dark planet with wide gray rings in the foreground, a thin blue light on its edge, and a huge pale blue star glowing behind it on the right', 'Class O, the hottest there is.'],
    ['tower', 2304, 2880, 'Signature', 'Upright view of an orange star with a large loop of plasma standing on its upper edge and faint corona clouds above it', 'The star of The Meridian.'],
    ['ice-gold', 2304, 2880, 'Ice and gold', 'Upright view of a deep blue star with bright white patches and several golden plasma arcs along its left edge', 'Two gradients, one star.'],
    ['abstract', 2304, 2880, 'Straight down', 'Close view of plasma filling the whole picture, with fine orange threads swirling around bright and dark patches', 'Just above a star with a radius of one kilometer.'],
    ['nebula', 3840, 1646, 'Violet gate', 'Curved violet star surface with two broad columns of glowing threads rising left and right like a gate, and pink haze between them', 'The Nebula gradient at the edge.'],
    ['eruption', 3840, 2160, 'Restless dwarf', 'Red orange star at the lower right with large and small plasma loops bursting from its edge into a dark red sky', 'A young red dwarf, eruption turned up.'],
    ['mono', 3840, 2160, 'Without color', 'Black and white picture of a star with rough bright and dark plasma and three pale loops standing on its edge', 'Every part set to the White gradient.'],
    ['aurora', 3840, 1646, 'Green tide', 'Green star surface with a tall braided arc that fades from blue at its feet to pale cream at the top, and smaller loops on the right', 'The Aurora gradient at the edge.'],
    ['transit', 3840, 2160, 'Passing by', 'Large orange star at the upper left with fiery plasma, and a small planet to the right of it, lit as a thin crescent', 'The star is the only light in the scene.'],
    ['binary', 3840, 2160, 'Two suns', 'A blue star on the left, a smaller orange star with arcs at the upper right, and the blue lit edge of a planet in the lower right corner', 'Every star brings its own lamp.'],
    ['ember', 3840, 2160, 'Ember', 'Dim, deep red star with one large arc at the upper left, and a small golden crescent moon far away on the right', 'A late M star, one of the presets.'],
    ['sunrise', 3840, 2160, 'Sunrise', 'A bright golden star with a glowing corona and one tall arc, half risen behind the dark, curved horizon of a planet', 'Seen from low above a planet.'],
  ];
  const ART_DIR = 'studio/stellareat/gallery/';
  const gallery = {
    path: 'stellareat/gallery/', script: 'gallery.js', title: 'StellaREAT Gallery · Stars Rendered in Blender',
    description: 'An eclipse, a ringed planet in front of a blue giant, violet and green plasma arcs: large pictures of stars made with the Blender add-on StellaREAT.',
    h1: 'Stars, made in Blender',
    crumbs: [['StellaREAT', 'stellareat/'], ['Gallery', 'stellareat/gallery/']],
    og: { file: 'studio/og/stellareat-gallery.jpg', alt: ART[0][4] },
    graph: [person, {
      '@type': 'ImageGallery', name: 'StellaREAT Gallery', url: SITE + 'stellareat/gallery/', author: { '@id': PERSON_ID }, about: { '@type': 'Thing', '@id': STELLA_ID, name: 'StellaREAT', url: SITE + 'stellareat/' },
      image: ART.map(([file, w, h, title, alt]) => ({ '@type': 'ImageObject', name: title, description: alt, contentUrl: `${SITE}${ART_DIR}${file}.webp`, thumbnailUrl: `${SITE}${ART_DIR}${file}-small.webp`, width: w, height: h, creator: { '@id': PERSON_ID } })),
    }],
    body: (up) => `
  <p class="lead">Every star here comes from <a href="${up}stellareat/">StellaREAT</a>, my star generator for Blender. Each picture is one render: no photo, no painting, and nothing added afterwards.</p>
  <p>Select a picture to see it large.</p>
  <div class="gallery">
  ${ART.map(([file, w, h, title, alt, line], i) => `<figure style="--w:${w};--h:${h}"><a href="${up}${ART_DIR}${file}.webp"><img src="${up}${ART_DIR}${file}-small.webp" width="${Math.round(w / 4)}" height="${Math.round(h / 4)}" alt="${esc(alt)}"${i > 2 ? ' loading="lazy"' : ''} decoding="async"></a><figcaption><strong>${esc(title)}.</strong> ${esc(line)}</figcaption></figure>`).join('\n  ')}
  </div>
  <dialog class="viewer" aria-label="Large picture"><div><p aria-live="polite"></p><button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Next</button><button type="button" data-close>Close</button></div></dialog>`,
  };

  // PlanetaREAT: works like StellaREAT above, for a new version replace the zip, then
  // blender --command extension server-generate --repo-dir=planetareat/download
  const planetaPkg = JSON.parse(fs.readFileSync(new URL('../planetareat/download/index.json', import.meta.url), 'utf8')).data[0];
  const planetaRepo = 'https://github.com/rkayswiss/planetareat';
  const planetaZip = new URL(planetaPkg.archive_url, SITE + 'planetareat/download/').href;
  const planetaDrag = `${planetaZip}?repository=${encodeURIComponent(SITE + 'planetareat/download/index.json')}&amp;blender_version_min=${planetaPkg.blender_version_min}`;
  const planetShot = (up, name, alt, cap, [w, h] = [1600, 900], lazy = true) => starShot(up, name, alt, cap, [w, h], lazy).replace('studio/stellareat/', 'studio/planetareat/');
  const planetareat = {
    path: 'planetareat/', ogType: 'article', css: ALPHA_CSS, script: 'videos.js',
    title: 'PlanetaREAT · A Planet Generator Add-on for Blender',
    description: 'PlanetaREAT is a Blender add-on for cinematic planets: ten types, moving clouds, atmosphere, city lights, lava and rings. Free, open source, in early alpha.',
    h1: 'PlanetaREAT: procedural planets for Blender',
    banner: () => `<aside class="alpha" aria-label="Project status"><div><strong>Early Alpha</strong><p>Expect bugs and missing pieces. Save your scene before you try it, and do not build a paid job on it yet. <a href="#works">What works and what does not</a></p></div></aside>`,
    crumbs: [['PlanetaREAT', 'planetareat/']],
    logo: { file: 'studio/planetareat/logo.webp', size: [1040, 254], alt: 'PlanetaREAT logo: a blue planet with orbits' },
    og: { file: 'studio/og/planetareat.jpg', alt: 'The curved horizon of a blue planet with clouds, next to the PlanetaREAT logo and the words Early Alpha' },
    graph: [person, {
      '@type': 'SoftwareApplication', '@id': SITE + 'planetareat/#app', name: 'PlanetaREAT', url: SITE + 'planetareat/',
      applicationCategory: 'MultimediaApplication', applicationSubCategory: 'Blender add-on', operatingSystem: 'Windows, Linux', softwareRequirements: 'Blender 5.1 or newer',
      description: 'Blender add-on that builds animated, cinematic planets from a type and a seed.',
      softwareVersion: planetaPkg.version, downloadUrl: planetaZip, license: 'https://www.gnu.org/licenses/gpl-3.0.html', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
      image: SITE + 'studio/og/planetareat.jpg', creativeWorkStatus: 'Alpha', author: { '@id': PERSON_ID },
    }, {
      '@type': 'VideoObject', name: 'PlanetaREAT: Free Procedural Planet Add-on for Blender', description: 'A short look at the planets and the sliders of PlanetaREAT.',
      url: PLANETA_SHORT, embedUrl: PLANETA_SHORT.replace('shorts', 'embed'), thumbnailUrl: SITE + 'studio/planetareat/short.webp',
      uploadDate: '2026-12-27T12:00:17-08:00', duration: 'PT17S', about: { '@id': SITE + 'planetareat/#app' }, creator: { '@id': PERSON_ID },
    }],
    body: (up) => `
  <p class="lead">Pick a type, press one button, and a whole planet stands in your Blender scene: ground, seas, three layers of moving clouds, an atmosphere, and a night side with city lights.</p>
  <p>It is the sister of <a href="${up}stellareat/">StellaREAT</a>, my star generator, and it began with the planet of <a href="${up}the-meridian/">The Meridian</a>. It is free and open source.</p>
  <div class="actions">
    <a class="btn main" href="${planetaDrag}">Download alpha ${planetaPkg.version}</a>
    <a class="btn" href="#install">How to install it</a>
    <a class="btn" href="${planetaRepo}">GitHub</a>
  </div>
  <div class="feature">
    <div>
      <h2>Shape it live</h2>
      <p>Simple mode has a handful of sliders: water, clouds, atmosphere, time of day, seed. Custom mode opens up the rest, from the width of a canyon to the color of an aurora, and everything stays editable.</p>
      <ul>
        <li><strong>Seeds:</strong> clouds, craters, lava, rings and cities can have their own, so you can change one and keep the others</li>
        <li><strong>Animation:</strong> clouds, bands, lava and rings move without a single keyframe</li>
        <li><strong>Planet code:</strong> copy a planet as text and build it again somewhere else</li>
        <li><strong>Your own maps:</strong> use world maps for heights, colors, clouds and night lights, and leave the rest procedural</li>
      </ul>
    </div>
    <div class="videos">
      <figure id="short"><a class="yt" href="${PLANETA_SHORT}" data-id="${PLANETA_SHORT.split('/').pop()}" data-title="PlanetaREAT Short on YouTube"><img src="${up}studio/planetareat/short.webp" width="810" height="1440" alt="Play the Short: a planet half in the dark with city lights, under the PlanetaREAT logo"></a><figcaption>Press play to load it from YouTube. Only then does Google get data, see the <a href="${up}privacy/">privacy notice</a>.</figcaption></figure>
      <figure id="demo"><video controls muted playsinline preload="none" poster="${up}studio/planetareat/demo.webp" src="${up}studio/planetareat/demo.mp4" width="810" height="1440" aria-label="41 second screen recording of Blender: sliders change the water, type, time of day, lava, craters, rings and colors of a planet. No sound."></video><figcaption>Recorded picture by picture, so it looks smoother than Cycles does while you drag a slider.</figcaption></figure>
      <nav class="picks" aria-label="Choose a video">
        <a href="#short"><img src="${up}studio/planetareat/short.webp" width="54" height="96" alt=""><span><strong>The Short</strong>17 seconds, with music</span></a>
        <a href="#demo"><img src="${up}studio/planetareat/demo.webp" width="54" height="96" alt=""><span><strong>More in Blender</strong>41 seconds, no sound</span></a>
      </nav>
    </div>
  </div>

  ${planetShot(up, 'hero', 'Horizon of a blue planet with streaks of cloud, brown land, a thin blue atmosphere and a red line of dusk', 'Signature, the planet of The Meridian.', undefined, false)}

  <h2 id="works">What works and what does not</h2>
  <p>I tested version ${planetaPkg.version} on one computer, so this list is honest but short.</p>
  <div class="compat">
    <section><h3>Works with</h3>
      <ul class="yes">
        <li>Blender 5.1 and 5.3 on Windows</li>
        <li>Blender 5.3 on Linux, tested in WSL</li>
        <li>Cycles on NVIDIA GPUs (OptiX and CUDA) and on the processor</li>
        <li>Eevee with Vulkan and OpenGL</li>
      </ul></section>
    <section><h3>Does not work with</h3>
      <ul class="no">
        <li>Blender 5.0 and older</li>
        <li>Open Shading Language on OptiX. Leave it off, you do not need it</li>
        <li>Cloud shadows in Eevee, they are in Cycles only</li>
        <li>Octane, Redshift and other render engines</li>
      </ul></section>
    <section><h3>Not tested yet</h3>
      <ul class="open">
        <li>Mac</li>
        <li>AMD and Intel GPUs</li>
        <li>Blender 5.2</li>
      </ul></section>
  </div>
  <div class="note">
    <p><strong>The first look in Eevee takes patience.</strong> Blender has to translate each kind of planet once, and that can take a few minutes. After that it is fast, also the next time you open Blender.</p>
    <p>Workbench and the Solid view only show a plain ball in the color of the planet.</p>
  </div>

  <h2>Ten kinds of planets</h2>
  <p>Most types come in several looks, and the seed picks one. The same number always gives the same planet.</p>
  ${planetShot(up, 'types', 'Ten planets in two rows: Terran, Ocean, Desert, Ice and Lava, then Barren, Toxic, a Gas Giant with rings, Ice Giant and Exotic', 'All ten types, each with one of its seeds.', [1600, 720])}

  <h2>Day, night and dusk</h2>
  <p>One slider moves the sun. Cities light up on the dark side, the air turns red at the edge, and auroras can hang over the poles. The planet brings its own sun, or you choose a lamp or a star from StellaREAT.</p>
  ${planetShot(up, 'night', 'Planet half in the dark: orange city lights on the night side, a red line of dusk and bright clouds over land on the day side', 'Terran, seed 7.')}

  <h2>Lava and craters</h2>
  <p>Lava is dark for the most part. Only a seam that has just torn open is bright, and it cools from orange to red to black. Craters have an age: a younger impact wipes out the older ones in its reach.</p>
  ${planetShot(up, 'lava', 'Dark lava planet with glowing orange cracks on its night side', 'Lava, seed 2.')}
  ${planetShot(up, 'craters', 'Gray cratered horizon with large and small craters in low sunlight', 'Barren, seed 3.')}

  <h2>Or something that does not exist</h2>
  <p>Every color is yours to change.</p>
  ${planetShot(up, 'neon', 'Pink and violet banded gas giant with a yellow storm and wide turquoise rings', 'A gas giant with its own colors.')}
  ${planetShot(up, 'garden', 'Dark planet covered in glowing green patches, with violet rings in front of it', 'Plants that shine at night.')}
  ${planetShot(up, 'ice', 'Pale ice planet crossed by wide dark red cracks under a red glowing atmosphere', 'Ice with red cracks.')}

  <h2>Is it all procedural?</h2>
  <p>Yes, with one exception. Every planet is computed from noise, formulas and its seed. Only the Signature planet takes the coasts and clouds of one side from two stored maps, so that it matches the film. They were made from noise as well, and the panel tells you about it. There is a version of it without the maps too.</p>

  <h2 id="install">Install it</h2>
  <p>You need Blender 5.1 or newer. There are two ways:</p>
  <ul>
    <li><strong>Drag it in:</strong> open Blender and drag the <a href="${planetaDrag}">download link</a> from your browser into its window. The first time, Blender only asks to add this page as a repository, and there you choose whether it checks for updates. Then drag the same link in once more and confirm with Enable Add-on checked.</li>
    <li><strong>From the file:</strong> click the link to save the ZIP and leave it packed. In Blender open Edit, Preferences, Add-ons, then the small arrow at the top right, and choose Install from Disk. This way there are no automatic updates.</li>
  </ul>
  <p>Then press N in the 3D view, open the PlanetaREAT tab and create a planet. Switch the view to Rendered to see it.</p>

  <h2>Where it stands</h2>
  <p>Version ${planetaPkg.version} is an early alpha. Cycles gives the best picture. The add-on is made for views from space down to low flyovers, not for landing on the ground.</p>
  <p>The license is GPL 3 or later, and the ZIP is the complete source code. Whatever you render with it is yours. Releases and source notes live on <a href="${planetaRepo}">GitHub</a>. If something breaks, open an issue there or write to me on <a href="${PROFILE.instagram}">Instagram</a> and tell me your Blender version and graphics card.</p>`,
  };

  const about = {
    path: 'about/', title: 'About Reat Kay · Software Engineer, Producer and DJ',
    description: 'Reat Kay is a software and machine learning engineer, music producer and DJ. The story behind Reat\'s Video Studio, MapMaker and the 3D station.',
    h1: 'About Reat Kay', ogType: 'profile',
    crumbs: [['About', 'about/']], og: { file: 'og-image.jpg', alt: 'The 3D station of Reat Kay above a planet at night' },
    graph: [{ '@type': 'ProfilePage', url: SITE + 'about/', mainEntity: { '@id': PERSON_ID } }, person],
    body: (up) => `
  <p class="lead">Hi, my name is Reat Kay and I build software, both the traditional way and with agentic engineering. This is the reading version of the planets in my <a href="${up}">3D station</a>.</p>
  <p>You may also know me as ${ALTERNATE_NAMES.slice(0, -1).join(', ')} or ${ALTERNATE_NAMES.at(-1)}.</p>
  ${ABOUT_CHAPTERS.map((c) => {
    const body = c.id === 'legacy' ? WHY_I_BUILD : c.body;
    // some chapters open their details with the body again, word for word or nearly
    const rest = c.details[0].slice(0, 60) === c.body.slice(0, 60) ? c.details.slice(1) : c.details;
    const sentence = (h) => { const s = h.toLowerCase().replace(/\bi\b/g, 'I'); return s[0].toUpperCase() + s.slice(1); };
    const fix = (h) => sentence(h).replace(/reat's video studio/i, "Reat's Video Studio").replace(/\((infp|enfp)\)/i, (m) => m.toUpperCase()).replace(/\(entp vibe\)/i, '(ENTP vibe)');
    return `<section class="prose" id="${c.id}"><h2>${esc(c.title)}</h2><p>${esc(body)}</p>${rest.map((d) => (typeof d === 'string' ? `<p>${esc(d)}</p>` : `<h3>${esc(fix(d.h))}</h3>`)).join('')}</section>`;
  }).join('\n  ')}
  <h2>Things I made</h2>
  <ul>
    <li><a href="${up}video-studio/">Reat's Video Studio</a>: music videos with AI on your own computer</li>
    <li><a href="${up}mapmaker/">Reat's MapMaker</a>: fantasy maps from a seed</li>
    <li><a href="${up}the-meridian/">The Meridian</a>: a 3D sci-fi series made in Blender</li>
    <li><a href="${up}stellareat/">StellaREAT</a>: a free star generator for Blender, in beta</li>
    <li><a href="${up}planetareat/">PlanetaREAT</a>: a free planet generator for Blender, in early alpha</li>
    <li><a href="${up}a-little-weight/">A Little Weight</a>: a twilight highway that plays with the song</li>
    <li><a href="${up}twenty-minutes/">Twenty Minutes</a>: a real time music film</li>
    ${tools.filter((t) => t.description && !/reats-video-studio|reatsmapmaker/.test(t.name)).map((t) => `<li><a href="${esc(t.url)}">${esc(t.name)}</a>: ${esc(t.description)}</li>`).join('\n    ')}
  </ul>
  <p>You can find me on <a href="${PROFILE.github}">GitHub</a>, <a href="${PROFILE.instagram}">Instagram</a>, <a href="${PROFILE.youtube}">YouTube</a> and <a href="${PROFILE.spotify}">Spotify</a>.</p>`,
  };

  const deReel = {
    'editor-audio-sync': 'Zu einem Song generiert, ganz ohne Handarbeit synchron',
    'editor-range-a2v': 'Einen Takt markieren, die Szene aus ihrem eigenen Ton generieren',
    'editor-curves': 'Weiche Bezierkurven direkt in der Timeline',
    'pose-editor': 'Eine Pose, zwei Welten: der Poseneditor',
  };
  const studioDe = {
    path: 'de/video-studio/', lang: 'de', title: "Reat's Video Studio · KI Musikvideos lokal erstellen",
    description: 'Kostenloses Open Source Studio für KI Videos auf dem eigenen PC: Loops im Takt finden, Clips aus dem Song generieren und schneiden. Für Windows und Linux.',
    h1: 'KI Musikvideos auf dem eigenen Computer erstellen',
    crumbs: [['Video Studio', 'de/video-studio/']], og: ogStudio, alt: studioAlt,
    graph: [{ ...app, description: 'Lokales Studio für KI Videos und Bilder, gebaut auf ComfyUI und LTX 2.3.' }, person],
    body: (up) => `
  <p class="lead">Reat's Video Studio ist eine Web App, die komplett auf deinem eigenen Computer läuft: kein Konto, keine Cloud, kein Upload. Damit kannst du wirklich eigene Videos zu deiner Musik machen, statt dieselben Bausteine zu benutzen wie alle anderen.</p>
  <div class="actions">
    <a class="btn main" href="${dl(win)}">Download für Windows</a>
    <a class="btn" href="${dl(lin)}">Download für Linux</a>
    <a class="btn" href="${SOURCE.url}/blob/main/README.de.md">Anleitung auf GitHub</a>
  </div>
  <p>Version ${version}, öffentliche Beta. Kostenlos und Open Source unter der Lizenz Apache 2.0. Gebaut auf ComfyUI und LTX 2.3 für Videos und FLUX.2 Klein für Bilder. Die Oberfläche gibt es auf Deutsch und Englisch.</p>

  <h2>So sieht das aus</h2>
  <div class="reels">${allReels.map(({ r }) => reelHtml(up, r, deReel[r.id] || r.title)).join('\n  ')}</div>

  <h2>Was das Studio kann</h2>
  <section class="feature"><div><h3>Videos aus Text, Bild und Ton</h3><p>Text zu Video, Bild zu Video, erstes und letztes Bild, Clips fortsetzen, Audio zu Video und Hochskalieren. Bei Audio zu Video findet das Studio Stellen im Song, die sich als Loop eignen. So passt der Clip schon zur Musik, bevor er generiert wird.</p></div>${shotDe(up, 'audio-to-video', 'Audio zu Video: Song wählen, Loops im Takt finden, generieren.')}</section>
  <section class="feature"><div><h3>Schnitt im Takt</h3><p>Der Editor hat Videospuren, Tonspuren, Titel, Übergänge und Kurven. Das Taktraster folgt auch Liveaufnahmen mit Tempowechseln, und Schnitte rasten auf Takten und Schlägen ein. Fertige Videos exportierst du als MP4.</p></div>${shotDe(up, 'editor', 'Der Editor mit Titel, drei Clips, Übergängen und Taktmarkern.')}</section>
  <section class="feature"><div><h3>Mehrere Takes vergleichen</h3><p>Jede Generierung landet als Take. Du kannst Takes behalten oder verwerfen, nebeneinander vergleichen und vom letzten Bild aus fortsetzen. In der Mediathek siehst du zu jeder Datei Prompt, Einstellungen und Ausgangsmaterial.</p></div>${shotDe(up, 'four-takes', 'Vier Takes desselben Prompts im Vergleich.')}</section>
  <section class="feature"><div><h3>Posen und Bilder</h3><p>Videos können einer Pose oder der Bewegung aus einem anderen Video folgen. Das Image Studio erstellt und bearbeitet Bilder mit FLUX.2 Klein.</p></div>${shotDe(up, 'pose', 'Ein Bild, das mit der Posensteuerung entstanden ist.')}</section>

  <h2>Was dein Computer braucht</h2>
  <div class="scroll"><table>
    <tr><td></td><th scope="col">Minimum</th><th scope="col">Empfohlen</th></tr>
    <tr><th scope="row">System</th><td>Windows 10 oder 11 (64 Bit) oder Linux x86_64</td><td>Windows 11 oder Ubuntu 24.04</td></tr>
    <tr><th scope="row">Grafikkarte</th><td>NVIDIA mit 12 GB VRAM. 8 GB gehen, sind aber knapp</td><td>24 GB VRAM, 16 GB sind gut</td></tr>
    <tr><th scope="row">RAM</th><td>32 GB</td><td>64 GB</td></tr>
    <tr><th scope="row">Speicherplatz</th><td>Etwa 60 GB</td><td>Etwa 104 GB mehr für alle optionalen Modelle</td></tr>
  </table></div>
  <p>Gemessen mit 24 GB VRAM und 64 GB RAM: bis zu 16 Sekunden pro Clip bei 1280x704 und bis zu 20 Sekunden bei 960x544 oder 768x448. Der eingebaute Limit Tester findet die Werte für deinen eigenen Computer.</p>

  <h2>Installation</h2>
  <ol>
    <li>Archiv für dein System herunterladen und in einen Ordner mit genug Platz entpacken.</li>
    <li>Unter Windows <code>install.bat</code> starten, unter Linux <code>./install.sh</code>. Im Browser öffnet sich ein Assistent.</li>
    <li>Den Schritten folgen. Der Assistent prüft das System, richtet Python, ComfyUI und die Modelle ein und erkennt Modelle, die schon auf der Festplatte liegen.</li>
    <li>Das Studio starten und mit einem kurzen Clip beginnen: 5 Sekunden bei 768x448.</li>
  </ol>

  <h2>Gut zu wissen</h2>
  <p>Das Studio schickt nichts ins Netz. Internet brauchst du nur für die Installation, weil die Modelle von HuggingFace geladen werden. Die KI Modelle haben eigene Lizenzen, und einige erlauben nur nicht kommerzielle Nutzung. Der Installer zeigt dir die Lizenz jedes Modells.</p>
  <p>Es ist eine Beta. Wenn etwas nicht klappt, <a href="${SOURCE.issueUrl}">melde es auf GitHub</a>.</p>
  <p>Auf Englisch gibt es außerdem eine <a href="${up}video-studio/beat-synced-music-video/" hreflang="en">Anleitung für Musikvideos im Takt</a> und das <a href="${up}video-studio/devlog/" hreflang="en">Entwicklungstagebuch</a>.</p>`,
  };

  const notFound = {
    path: '', file: '404.html', absolute: true, noindex: true, title: 'Page not found · Reat Kay',
    description: 'This page does not exist.', h1: 'There is nothing at this address', crumbs: [], og: { file: 'og-image.jpg', alt: 'The 3D station of Reat Kay' },
    body: () => `
  <p class="lead">The link may be old or mistyped. These pages exist:</p>
  <ul>
    <li><a href="/">The 3D station</a></li>
    <li><a href="/video-studio/">Reat's Video Studio</a></li>
    <li><a href="/mapmaker/">Reat's MapMaker</a></li>
    <li><a href="/the-meridian/">The Meridian</a></li>
    <li><a href="/stellareat/">StellaREAT</a></li>
    <li><a href="/planetareat/">PlanetaREAT</a></li>
    <li><a href="/about/">About Reat Kay</a></li>
  </ul>`,
  };

  return [studio, guide, devlog, mapmaker, meridian, meridianLog, uniform, stellareat, gallery, planetareat, about, studioDe, notFound]
    .map((p) => ({ path: p.path, file: p.file || `${p.path}index.html`, indexed: !p.noindex, html: render(p) }));
}
