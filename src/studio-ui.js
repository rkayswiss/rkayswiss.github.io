import { WHAT_IS, DEVLOG, SOURCE, IMG_ALT } from './studio-content.js';
import { DOORS } from './hangar.js';

// DOM layer of the Reat's Video Studio hangar: HUD, door buttons, room windows and a lightbox.
// Everything is built here so index.html only carries the styles.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (name) => `./studio/img/${name}.webp`;
const reel = (name, ext) => `./studio/reels/${name}.${ext}`;
const ICON_ENLARGE = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const ICON_SHRINK = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

const reelCards = (reels) => !reels || !reels.length ? '' : `<div class="sr-reels">${reels.map((r) => `
  <button type="button" class="sr-reel" data-reel="${esc(r.id)}" data-cap="${esc(r.title)}" aria-label="Play reel with sound: ${esc(r.title)}">
    <span class="sr-reel-poster"><img loading="lazy" decoding="async" alt="" data-src="${reel(r.id, 'webp')}"><span class="sr-reel-play" aria-hidden="true"></span></span>
    <span class="sr-reel-text"><span class="sr-reel-kicker">WATCH REEL${r.dur ? ` &middot; ${esc(r.dur)}` : ''} &middot; SOUND ON</span><span class="sr-reel-title">${esc(r.title)}</span></span>
  </button>`).join('')}</div>`;

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function whatIsHtml() {
  const w = WHAT_IS;
  const specs = w.specs.map(([k, v]) => `<div class="sr-spec"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  const sections = w.sections.map((s, i) => `
    <section class="sr-sec">
      <h3><span>${String(i + 1).padStart(2, '0')}</span>${esc(s.h)}</h3>
      <p>${esc(s.p)}</p>
      ${reelCards(s.reels)}
      ${s.img ? `<figure class="sr-fig"><button type="button" class="sr-shot" data-img="${esc(s.img)}" data-cap="${esc(s.cap || '')}" aria-label="Enlarge screenshot: ${esc(s.cap || s.h)}"><img loading="lazy" decoding="async" alt="${esc(IMG_ALT[s.img] || s.cap || s.h)}" data-src="${img(s.img)}"></button><figcaption>${esc(s.cap || '')}</figcaption></figure>` : ''}
    </section>`).join('');
  return `
    <div class="sr-code">${esc(w.code)}</div>
    <h2 class="sr-title">${esc(w.title)}</h2>
    <div class="sr-sub">${esc(w.sub)}</div>
    <p class="sr-lead">${esc(w.lead)}</p>
    <div class="sr-specs">${specs}</div>
    ${sections}
    <p class="sr-end">More in the <button type="button" class="sr-link" data-goto="devlog">Dev Log</button>, and the code and downloads in the <button type="button" class="sr-link" data-goto="repo">Source Bay</button>.</p>`;
}

const ext = (url, text, cls = 'sr-xlink') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`;

function repoHtml() {
  const s = SOURCE;
  const dl = s.downloads.map((d) => ext(`${s.url}/releases/download/${s.release}/${d.file}`,
    `<span class="src-os">${esc(d.os)}</span><b>${esc(d.file)}</b><span class="src-note">${esc(d.note)}</span>`, 'src-dl')).join('');
  const sections = s.sections.map((x, i) => `
    <section class="sr-sec">
      <h3><span>${String(i + 2).padStart(2, '0')}</span>${esc(x.h)}</h3>
      <p>${esc(x.p)}</p>
    </section>`).join('');
  return `
    <div class="sr-code">BAY 03 // SOURCE</div>
    <h2 class="sr-title">GitHub Repo</h2>
    <div class="sr-sub">${esc(s.repo)}</div>
    <p class="sr-lead">${esc(s.lead)}</p>
    <p class="src-repo">${ext(s.url, 'Open the repository &rarr;', 'src-btn')}</p>
    <section class="sr-sec">
      <h3><span>01</span>Download ${esc(s.release)} (beta)</h3>
      <div class="src-dls">${dl}</div>
      <p class="src-small">All files and notes on the ${ext(s.releaseUrl, 'release page')}. Later versions are always under ${ext(s.latestUrl, 'latest release')}.</p>
    </section>
    ${sections}
    <p class="src-repo">${ext(s.issueUrl, 'Report a bug &rarr;', 'src-btn')}</p>
    <p class="sr-end">What changed lately is in the <button type="button" class="sr-link" data-goto="devlog">Dev Log</button>.</p>`;
}

function devlogHtml() {
  const index = DEVLOG.map((e, i) => `<button type="button" class="dl-idx" data-jump="${i}"><span>${esc(e.date.slice(5).replace('-', '.'))}</span>${esc(e.title)}</button>`).join('');
  const posts = DEVLOG.map((e, i) => `
    <article class="dl-post" id="dl-post-${i}">
      <header><time datetime="${esc(e.date)}">${esc(e.date)}</time><span class="dl-tag">${esc(e.tag)}</span></header>
      <h3>${esc(e.title)}</h3>
      ${e.img ? `<button type="button" class="sr-shot dl-cover" data-img="${esc(e.img)}" data-cap="${esc(e.title)}" aria-label="Enlarge picture: ${esc(e.title)}"><img loading="lazy" decoding="async" alt="${esc(IMG_ALT[e.img] || e.title)}" data-src="${img(e.img)}"></button>` : ''}
      ${e.body.map((p) => `<p>${esc(p)}</p>`).join('')}
    </article>`).join('');
  return `
    <div class="sr-code">BAY 02 // ARCHIVE</div>
    <h2 class="sr-title">Dev Log</h2>
    <div class="sr-sub">Transmissions from the build of Reat's Video Studio, newest first</div>
    <nav class="dl-index" aria-label="Dev log entries">${index}</nav>
    ${posts}`;
}

export function createStudioUI({ onDoor, onLift = () => {}, onBack, onUndock, onGoto, onMedia = () => {}, holo = null }) {
  // HUD: undock button and location
  const hud = el('div', 'studio-hud');
  hud.id = 'studio-hud';
  hud.setAttribute('aria-hidden', 'true');
  hud.innerHTML = `
    <button type="button" class="sh-btn" id="studio-undock">&larr; UNDOCK</button>
    <div class="sh-loc"><span class="sh-code" id="studio-loc-code">HANGAR 03 // DOCKED</span><span class="sh-name">Projects <i>&amp;</i> Showcases</span></div>`;
  hud.inert = true;
  document.body.appendChild(hud);
  hud.querySelector('#studio-undock').addEventListener('click', () => onUndock());
  const locCode = hud.querySelector('#studio-loc-code');

  // Door buttons, projected onto the doors on wide screens and stacked on phones
  const doorsEl = el('nav', 'studio-doors');
  doorsEl.setAttribute('aria-label', 'Hangar doors');
  const doorBtns = DOORS.map((d, i) => {
    const b = el('button', `studio-door${d.locked ? ' locked' : ''}`,
      `<span class="sd-code">${esc(d.code)}</span><span class="sd-label">${esc(d.title)}</span><span class="sd-meta">${d.locked ? 'SEALED' : 'ENTER &rarr;'}</span>`);
    b.type = 'button';
    if (d.locked) b.setAttribute('aria-disabled', 'true');
    b.addEventListener('click', () => onDoor(i));
    b.addEventListener('mouseenter', () => { hoverBtn = i; });
    b.addEventListener('mouseleave', () => { if (hoverBtn === i) hoverBtn = -1; });
    doorsEl.appendChild(b);
    return b;
  });
  let hoverBtn = -1;
  // the lift platform gets a button of its own, projected over the platform
  const liftBtn = el('button', 'studio-door lift-btn', '<span class="sd-code">LIFT 03 // PLATFORM</span><span class="sd-label">Decks</span><span class="sd-meta">CALL LIFT &#9650;</span>');
  liftBtn.type = 'button';
  liftBtn.setAttribute('aria-label', 'Lift to the decks: Media Bay, Party Deck, Living Quarters, Command Deck, Gate Room');
  liftBtn.addEventListener('click', () => onLift());
  let hoverLift = false;
  liftBtn.addEventListener('mouseenter', () => { hoverLift = true; });
  liftBtn.addEventListener('mouseleave', () => { hoverLift = false; });
  doorsEl.appendChild(liftBtn);
  doorsEl.inert = true;
  document.body.appendChild(doorsEl);

  const toast = el('div', 'studio-toast');
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  let toastTimer = 0;

  // Arrows under the two holo screens in Bay 01: screenshots on the left, reels on the right
  const holoEl = el('nav', 'studio-holo');
  holoEl.setAttribute('aria-label', 'Holo screens');
  const holoBars = [
    { name: 'screenshot', title: 'SCREENSHOTS' },
    { name: 'reel', title: 'REELS' },
  ].map((h, i) => {
    const bar = el('div', 'sh-holo-bar', `
      <button type="button" class="sh-holo-btn" data-dir="-1" aria-label="Previous ${h.name}">&lsaquo;</button>
      <span class="sh-holo-mid"><span class="sh-holo-code">${h.title} <b></b></span><span class="sh-holo-label"></span></span>
      ${i === 1 ? '<button type="button" class="sh-holo-btn sh-holo-snd" aria-pressed="false" aria-label="Sound for this reel">&#9834;</button>' : ''}
      <button type="button" class="sh-holo-btn" data-dir="1" aria-label="Next ${h.name}">&rsaquo;</button>
      <button type="button" class="sh-holo-btn sh-holo-zoom" aria-pressed="false" aria-label="Enlarge ${h.name}">${ICON_ENLARGE}</button>`);
    bar.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => { holo.step(i, +b.dataset.dir); syncHolo(); }));
    const zoom = bar.querySelector('.sh-holo-zoom');
    zoom.addEventListener('click', () => { if (focused === i) unfocusHolo(); else focusHolo(i); });
    holoEl.appendChild(bar);
    return { bar, zoom, name: h.name, count: bar.querySelector('.sh-holo-code b'), label: bar.querySelector('.sh-holo-label') };
  });
  // Enlarge: the camera moves up to the screen and the story panel steps aside until it moves back
  let focused = -1;
  function setFocusUI(i) {
    focused = i;
    holoEl.classList.toggle('focus', i >= 0);
    document.body.classList.toggle('holo-focus', i >= 0);
    room.inert = i >= 0 || !room.classList.contains('open');
    holoBars.forEach((hb, k) => {
      const on = k === i;
      hb.bar.classList.toggle('focused', on);
      hb.zoom.innerHTML = on ? ICON_SHRINK : ICON_ENLARGE;
      hb.zoom.setAttribute('aria-pressed', on ? 'true' : 'false');
      hb.zoom.setAttribute('aria-label', on ? 'Back to the room' : `Enlarge ${hb.name}`);
    });
  }
  function focusHolo(i) {
    if (!holo || !holo.focus(i)) return;
    setFocusUI(i);
  }
  function unfocusHolo() {
    if (focused < 0) return;
    if (holo) holo.unfocus();
    setFocusUI(-1);
  }
  const sndBtn = holoEl.querySelector('.sh-holo-snd');
  sndBtn.addEventListener('click', () => {
    const on = holo.sound(holo.muted);
    sndBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    sndBtn.classList.toggle('on', on);
    onMedia(on);
  });
  holoEl.inert = true;
  document.body.appendChild(holoEl);
  function syncHolo() {
    if (!holo) return;
    holoBars.forEach((hb, i) => {
      const info = holo.info(i);
      hb.count.textContent = `${String(info.index + 1).padStart(2, '0')}/${String(info.count).padStart(2, '0')}`;
      hb.label.textContent = info.label;
    });
    const on = !holo.muted;
    sndBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    sndBtn.classList.toggle('on', on);
  }
  function soundOff() {
    if (holo && !holo.muted) { holo.sound(false); onMedia(false); }
    syncHolo();
  }
  function showHolo(on) {
    holoEl.classList.toggle('open', on);
    holoEl.inert = !on;
    if (on) syncHolo(); else { soundOff(); if (focused >= 0) setFocusUI(-1); }
  }
  const hpt = { x: 0, y: 0, visible: false };
  function placeHolo(project) {
    if (!holoEl.classList.contains('open')) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    // phones: the story panel covers the bottom, so the bars sit side by side right above it
    const stacked = w <= 980 && focused < 0;
    holoEl.classList.toggle('stacked', stacked);
    if (stacked) {
      const top = room.getBoundingClientRect().top;
      holoBars.forEach((hb, i) => {
        hb.bar.style.left = `${(w * (i ? 0.75 : 0.25)).toFixed(1)}px`;
        hb.bar.style.top = `${Math.max(60, top - hb.bar.offsetHeight - 18).toFixed(1)}px`;
        hb.bar.style.visibility = '';
      });
      return;
    }
    holoBars.forEach((hb, i) => {
      project(i, w, h, hpt);
      const bw = hb.bar.offsetWidth;
      // keep the bar on screen, also when a close up pushes the anchor to the edge
      const x = Math.min(w - bw / 2 - 8, Math.max(bw / 2 + 8, hpt.x));
      const y = Math.min(h - hb.bar.offsetHeight - 16, hpt.y);
      hb.bar.style.left = `${x.toFixed(1)}px`;
      hb.bar.style.top = `${y.toFixed(1)}px`;
      hb.bar.style.visibility = hpt.visible && (focused < 0 || focused === i) ? '' : 'hidden';
    });
  }

  // Room window
  const room = el('section', 'studio-room');
  room.id = 'studio-room';
  room.setAttribute('aria-hidden', 'true');
  room.innerHTML = `
    <div class="pw-bar"><button type="button" id="studio-room-back">&larr; HANGAR</button><span class="sr-bar-code" id="studio-room-code"></span></div>
    <div class="pw-scroll sr-scroll" id="studio-room-scroll"></div>`;
  room.inert = true;
  document.body.appendChild(room);
  const roomScroll = room.querySelector('#studio-room-scroll');
  const roomCode = room.querySelector('#studio-room-code');
  room.querySelector('#studio-room-back').addEventListener('click', () => onBack());
  const rendered = {};
  let roomKey = null;

  // Lightbox
  const lb = el('div', 'studio-lightbox');
  lb.setAttribute('aria-hidden', 'true');
  lb.innerHTML = '<figure><img alt=""><video controls playsinline preload="none"></video><figcaption></figcaption></figure><button type="button" class="sh-btn" aria-label="Close">&times; CLOSE</button>';
  lb.inert = true;
  document.body.appendChild(lb);
  const lbImg = lb.querySelector('img');
  const lbVid = lb.querySelector('video');
  const lbCap = lb.querySelector('figcaption');
  const openLightbox = (isVideo) => {
    lb.classList.toggle('video', isVideo);
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    lb.inert = false;
  };
  const closeLightbox = () => {
    if (lb.classList.contains('video')) {
      lbVid.pause();
      lbVid.removeAttribute('src');
      lbVid.load();
      lb.classList.remove('video');
      if (holo) holo.hold(false);
      onMedia(false);
    }
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    lb.inert = true;
  };
  lb.addEventListener('click', (e) => { if (e.target !== lbVid) closeLightbox(); });

  roomScroll.addEventListener('click', (e) => {
    const shot = e.target.closest('.sr-shot');
    if (shot) {
      lbImg.src = img(shot.dataset.img);
      lbImg.alt = IMG_ALT[shot.dataset.img] || shot.dataset.cap || '';
      lbCap.textContent = shot.dataset.cap || '';
      openLightbox(false);
      return;
    }
    const rl = e.target.closest('.sr-reel');
    if (rl) {
      lbVid.poster = reel(rl.dataset.reel, 'webp');
      lbVid.src = reel(rl.dataset.reel, 'mp4');
      lbVid.setAttribute('aria-label', rl.dataset.cap || '');
      lbCap.textContent = rl.dataset.cap || '';
      soundOff();
      if (holo) holo.hold(true);
      openLightbox(true);
      onMedia(true);
      lbVid.play().catch(() => {});
      return;
    }
    const jump = e.target.closest('[data-jump]');
    if (jump) {
      const post = roomScroll.querySelector(`#dl-post-${jump.dataset.jump}`);
      if (post) roomScroll.scrollTo({ top: post.offsetTop - 12, behavior: 'smooth' });
      return;
    }
    const go = e.target.closest('[data-goto]');
    if (go) onGoto(go.dataset.goto);
  });

  function fill(key) {
    if (rendered[key]) { roomScroll.innerHTML = rendered[key]; return; }
    rendered[key] = key === 'what' ? whatIsHtml() : key === 'repo' ? repoHtml() : devlogHtml();
    roomScroll.innerHTML = rendered[key];
  }

  function openRoom(key) {
    roomKey = key;
    fill(key);
    // images start loading only now
    roomScroll.querySelectorAll('img[data-src]').forEach((im) => { im.src = im.dataset.src; });
    roomCode.textContent = (DOORS.find((d) => d.key === key) || DOORS[1]).code;
    locCode.textContent = roomCode.textContent;
    roomScroll.scrollTop = 0;
    room.classList.toggle('devlog', key === 'devlog');
    room.classList.add('open');
    showHolo(key === 'what');
    room.setAttribute('aria-hidden', 'false');
    room.inert = false;
    document.body.classList.add('studio-room-open');
    setTimeout(() => { if (roomKey === key) room.querySelector('#studio-room-back').focus({ preventScroll: true }); }, 900);
  }
  function closeRoom() {
    roomKey = null;
    room.classList.remove('open');
    showHolo(false);
    room.setAttribute('aria-hidden', 'true');
    room.inert = true;
    document.body.classList.remove('studio-room-open');
    locCode.textContent = 'HANGAR 03 // DOCKED';
    closeLightbox();
  }

  function showHud(on) {
    hud.classList.toggle('open', on);
    hud.setAttribute('aria-hidden', on ? 'false' : 'true');
    hud.inert = !on;
  }
  function showDoors(on) {
    doorsEl.classList.toggle('open', on);
    doorsEl.inert = !on;
  }
  const pt = { x: 0, y: 0, visible: false };
  const lpt = { x: 0, y: 0, visible: false };
  function placeDoors(project, hover, liftProject, liftHot) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const stacked = w <= 980;
    doorsEl.classList.toggle('stacked', stacked);
    for (let i = 0; i < doorBtns.length; i++) {
      const b = doorBtns[i];
      b.classList.toggle('hot', hover === i || hoverBtn === i);
      if (stacked) { b.style.left = ''; b.style.top = ''; continue; }
      project(i, w, h, pt);
      b.style.left = `${pt.x.toFixed(1)}px`;
      b.style.top = `${pt.y.toFixed(1)}px`;
    }
    liftBtn.classList.toggle('hot', !!liftHot || hoverLift);
    if (stacked || !liftProject) { liftBtn.style.left = ''; liftBtn.style.top = ''; return; }
    liftProject(w, h, lpt);
    liftBtn.style.left = `${lpt.x.toFixed(1)}px`;
    liftBtn.style.top = `${lpt.y.toFixed(1)}px`;
  }
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('open'), 2600);
  }

  return {
    showHud,
    showDoors,
    placeDoors,
    placeHolo,
    unfocusHolo,
    get holoFocused() { return focused >= 0; },
    openRoom,
    closeRoom,
    say,
    setLoc(code) { locCode.textContent = code; },
    get hoverLift() { return hoverLift; },
    closeLightbox,
    get lightboxOpen() { return lb.classList.contains('open'); },
    get hoverButton() { return hoverBtn; },
    get roomKey() { return roomKey; },
  };
}
