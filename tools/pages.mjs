// The plain HTML pages next to the 3D station: what search engines index and what people
// get when they just want to read. Same facts as the station, complete without JavaScript.
// The only script is consent.js: it asks before Google Analytics loads, nothing else comes from outside.
// Copy rules: no dashes as punctuation, no GPU model names (say 24 GB VRAM).

export const SITE = 'https://rkayswiss.github.io/';
export const PERSON_ID = SITE + '#person';
export const SAME_AS = [
  'https://github.com/trontronicent',
  'https://www.instagram.com/reatkay',
  'https://open.spotify.com/artist/0VVHch4AM20xWNIMrwiTav',
];
const APP_ID = SITE + 'video-studio/#app';
const REELS_UPLOADED = '2026-12-16T12:00:00+01:00';
// The personal opening of this chapter belongs to the 3D station only, not to pages made for search.
const WHY_I_BUILD = 'I started building the tools I always wished I had, in the hope that they will be useful to someone.';
const MERIDIAN_CHANNEL = 'https://www.youtube.com/@TheMeridian3D';
const MERIDIAN_SHORT = 'https://www.youtube.com/shorts/JBfPJhDyBoc';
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
.btn:hover { border-color: var(--amber); }
img, video { display: block; max-width: 100%; height: auto; border-radius: 4px; }
figure { margin: 24px 0; }
figcaption { font-size: 14px; color: #8ab4cc; margin-top: 8px; }
.feature { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 16px 48px; align-items: start; padding: 32px 0; border-top: 1px solid var(--line); }
.feature h3 { font-size: 23px; }
.feature h3:first-child, .feature h2:first-child { margin-top: 0; }
.feature figure { margin: 0; }
.reels { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 24px; }
.reels figure { margin: 0; }
.reels video { width: 100%; aspect-ratio: 9 / 16; background: #02050a; }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; max-width: 720px; font-size: 16px; margin: 16px 0; }
th, td { text-align: left; padding: 9px 12px 9px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
th { color: var(--head); font-weight: 600; }
code, pre { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 15px; color: #ffcf96; }
pre { background: #02080f; border: 1px solid var(--line); border-radius: 4px; padding: 14px 16px; overflow-x: auto; max-width: 720px; }
li { margin: 6px 0; }
footer { border-top: 1px solid var(--line); }
footer div { max-width: 1060px; margin: 0 auto; padding: 24px; font-size: 15px; display: flex; flex-wrap: wrap; gap: 8px 24px; }
@media (max-width: 780px) { .feature { grid-template-columns: minmax(0, 1fr); } .top nav { gap: 6px 16px; font-size: 14px; } }
`;

const T = {
  en: { home: 'Reat Kay', studio: 'Video Studio', map: 'MapMaker', meridian: 'The Meridian', about: 'About', station: 'Enter the 3D station', privacy: 'Privacy', crumbs: 'Breadcrumb' },
  de: { home: 'Reat Kay', studio: 'Video Studio', map: 'MapMaker', meridian: 'The Meridian', about: 'Über mich', station: 'Zur 3D Station', privacy: 'Datenschutz', crumbs: 'Brotkrumen' },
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
  <style>${CSS}</style>
  <script src="${up}consent.js" defer></script>
</head>
<body>
<header class="top"><nav aria-label="Main">
  ${link('', t.home)} ${link(studioPath, t.studio)} ${link('mapmaker/', t.map)} ${link('the-meridian/', t.meridian)} ${link('about/', t.about)}
</nav></header>
<main>
  ${p.crumbs.length > 1 ? `<p class="crumbs">${p.crumbs.slice(0, -1).map(([n, path]) => `<a href="${up}${path}">${esc(n)}</a>`).join(' / ')} / ${esc(p.crumbs.at(-1)[0])}</p>` : ''}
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
  '@type': 'Person', '@id': PERSON_ID, name: 'Reat Kay', url: SITE,
  image: SITE + 'studio/welcome/hologram-still.webp',
  jobTitle: 'Software Engineer', sameAs: SAME_AS,
  description: 'Software and machine learning engineer, former DJ and producer. Maker of Reat\'s Video Studio and Reat\'s MapMaker.',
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
      datePublished: '2026-12-22', dateModified: '2026-12-22', about: { '@id': APP_ID }, mainEntityOfPage: SITE + 'video-studio/beat-synced-music-video/',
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
      datePublished: '2026-12-24', dateModified: '2026-12-24', about: { '@id': MERIDIAN_ID }, mainEntityOfPage: SITE + 'the-meridian/',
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
  <p>The star is real geometry too, with a corona and flares. The ship stands in its light and the planet throws its shadow the right way.</p>
  ${meridianShot(up, 'turret', 'Close view of a heavy gun turret with four worn barrels on riveted grey armor plates', 'One of the 23 heavy turrets.')}

  <h2>What comes next</h2>
  <p>I am working on the intro, a film of about a minute and a half with the ship, her fighters and her first battle on screen. Short episodes should follow after that. There is no date yet, because I would rather finish a shot than announce it.</p>
  <p>If you want to see it grow, follow <a href="${MERIDIAN_CHANNEL}">The Meridian on YouTube</a>. If you like spaceships in general, my home page is a <a href="${up}">3D space station</a> you can fly through right in the browser.</p>`,
  };

  const about = {
    path: 'about/', title: 'About Reat Kay · Software Engineer and Former DJ',
    description: 'Reat Kay is a software and machine learning engineer, former hard trance DJ and producer. The story behind Reat\'s Video Studio, MapMaker and the 3D station.',
    h1: 'About Reat Kay', ogType: 'profile',
    crumbs: [['About', 'about/']], og: { file: 'og-image.jpg', alt: 'The 3D station of Reat Kay above a planet at night' },
    graph: [{ '@type': 'ProfilePage', url: SITE + 'about/', mainEntity: { '@id': PERSON_ID } }, person],
    body: (up) => `
  <p class="lead">Hi, my name is Reat Kay and I build software, both the traditional way and with agentic engineering. This is the reading version of the planets in my <a href="${up}">3D station</a>.</p>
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
    <li><a href="${up}a-little-weight/">A Little Weight</a>: a twilight highway that plays with the song</li>
    <li><a href="${up}twenty-minutes/">Twenty Minutes</a>: a real time music film</li>
    ${tools.filter((t) => t.description && !/reats-video-studio|reatsmapmaker/.test(t.name)).map((t) => `<li><a href="${esc(t.url)}">${esc(t.name)}</a>: ${esc(t.description)}</li>`).join('\n    ')}
  </ul>
  <p>You can find me on <a href="https://github.com/trontronicent">GitHub</a>, <a href="https://www.instagram.com/reatkay">Instagram</a> and <a href="${SAME_AS[2]}">Spotify</a>.</p>`,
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
    <li><a href="/about/">About Reat Kay</a></li>
  </ul>`,
  };

  return [studio, guide, devlog, mapmaker, meridian, about, studioDe, notFound]
    .map((p) => ({ path: p.path, file: p.file || `${p.path}index.html`, indexed: !p.noindex, html: render(p) }));
}
