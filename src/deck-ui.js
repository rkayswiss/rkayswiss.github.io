import { DECKS } from './decks.js';

// DOM layer for the lift and the decks: the deck picker on the platform, the
// live screen in the Media Bay, the Spotify panel on the Party Deck and the
// cards on the decks still under construction.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const PIECES = [
  { key: 'alw', src: './a-little-weight/', title: 'A Little Weight', model: 'Gemini Hydrogen' },
  { key: 'tm', src: './twenty-minutes/', title: 'Twenty Minutes', model: 'Claude Opus 5.5' },
];
const SPOTIFY_ARTIST = '0VVHch4AM20xWNIMrwiTav';
const SPOTIFY_EMBED = `https://open.spotify.com/embed/artist/${SPOTIFY_ARTIST}?utm_source=generator&theme=0`;
const SPOTIFY_PAGE = `https://open.spotify.com/artist/${SPOTIFY_ARTIST}`;

const SITE_TEXT = {
  quarters: 'The crew is still bolting this deck together: bunks, lockers and a galley that will one day make decent coffee. Check back soon.',
  command: 'The bridge is still being wired. The console ring is in, the glass is not. Check back soon.',
};

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

export function createDeckUI({ onPick, onStepOff, onToLift, onMedia = () => {} }) {
  // ---- lift picker ----
  const liftEl = el('section', 'deck-lift');
  liftEl.setAttribute('aria-label', 'Lift');
  liftEl.setAttribute('aria-hidden', 'true');
  const stops = [...DECKS].reverse().concat([{ key: 'hangar', num: '00', code: 'HANGAR 03', title: 'Hangar 03', building: false }]);
  liftEl.innerHTML = `
    <div class="dlf-head"><span class="dlf-code"><span class="dlf-dot"></span>LIFT 03 // SELECT DECK</span><button type="button" class="dlf-back"></button></div>
    <div class="dlf-list">${stops.map((s) => `
      <button type="button" class="dlf-stop${s.building ? ' building' : ''}" data-key="${esc(s.key)}">
        <span class="dlf-num">${esc(s.num)}</span>
        <span class="dlf-name">${esc(s.title)}</span>
        <span class="dlf-meta">${s.building ? 'UNDER CONSTRUCTION' : ''}</span>
      </button>`).join('')}</div>`;
  liftEl.inert = true;
  document.body.appendChild(liftEl);
  const liftBack = liftEl.querySelector('.dlf-back');
  const stopBtns = [...liftEl.querySelectorAll('.dlf-stop')];
  let liftHere = null;
  liftEl.querySelector('.dlf-list').addEventListener('click', (e) => {
    const b = e.target.closest('.dlf-stop');
    if (!b || b.getAttribute('aria-current')) return;
    onPick(b.dataset.key);
  });
  liftBack.addEventListener('click', () => onStepOff());

  function showLift(here) {
    liftHere = here;
    for (const b of stopBtns) {
      const isHere = b.dataset.key === here;
      if (isHere) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      const meta = b.querySelector('.dlf-meta');
      meta.textContent = isHere ? 'YOU ARE HERE' : b.classList.contains('building') ? 'UNDER CONSTRUCTION' : '';
    }
    liftBack.innerHTML = here === 'hangar' ? '&larr; STEP OFF' : '&larr; BACK TO DECK';
    liftEl.classList.add('open');
    liftEl.setAttribute('aria-hidden', 'false');
    liftEl.inert = false;
    setTimeout(() => { if (liftHere === here && liftEl.classList.contains('open')) (stopBtns.find((b) => !b.getAttribute('aria-current')) || liftBack).focus({ preventScroll: true }); }, 450);
  }
  function hideLift() {
    liftHere = null;
    liftEl.classList.remove('open');
    liftEl.setAttribute('aria-hidden', 'true');
    liftEl.inert = true;
  }

  // ---- Media Bay: the live page over the projector screen, and a bar under it ----
  const screenEl = el('div', 'deck-screen');
  screenEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(screenEl);
  let frame = null;
  let unloadTimer = 0;
  const media = el('section', 'deck-media');
  media.setAttribute('aria-label', 'Media Bay');
  media.setAttribute('aria-hidden', 'true');
  media.innerHTML = `
    <div class="dm-row">
      <div class="dm-tabs" role="tablist" aria-label="Pieces">${PIECES.map((p, i) => `<button type="button" role="tab" class="dm-tab" data-i="${i}" aria-selected="false">${esc(p.title)}</button>`).join('')}</div>
      <div class="dm-actions">
        <a class="dm-btn dm-open" href="${PIECES[0].src}" target="_blank" rel="noopener">OPEN FULL &#8599;</a>
        <button type="button" class="dm-btn dm-lift">&#9650; LIFT</button>
      </div>
    </div>
    <p class="dm-credit"></p>`;
  media.inert = true;
  document.body.appendChild(media);
  const tabs = [...media.querySelectorAll('.dm-tab')];
  const openLink = media.querySelector('.dm-open');
  const credit = media.querySelector('.dm-credit');
  let piece = 0;
  tabs.forEach((t) => t.addEventListener('click', () => selectPiece(+t.dataset.i)));
  media.querySelector('.dm-lift').addEventListener('click', () => onToLift());

  function selectPiece(i) {
    piece = i;
    const p = PIECES[i];
    tabs.forEach((t, k) => t.setAttribute('aria-selected', k === i ? 'true' : 'false'));
    openLink.href = p.src;
    credit.innerHTML = `Music composed in <b>Reat's Music Studio</b>, my own generative AI music studio. The visuals were made by <b>${esc(p.model)}</b> from the audio alone: it transcribed the lyrics, analyzed the music and built the whole animation itself. Not a video, but a scene rendered live with <b>Three.js</b>.`;
    if (frame && frame.getAttribute('src') !== p.src) frame.setAttribute('src', p.src);
  }
  function loadFrame() {
    clearTimeout(unloadTimer);
    if (!frame) {
      frame = document.createElement('iframe');
      frame.title = 'Music visual';
      frame.allow = 'autoplay; fullscreen';
      frame.allowFullscreen = true;
      screenEl.appendChild(frame);
    }
    frame.setAttribute('src', PIECES[piece].src);
  }
  // unload after the fade so the audio and the second WebGL context stop
  function unloadFrame() {
    clearTimeout(unloadTimer);
    unloadTimer = setTimeout(() => { if (frame) { frame.remove(); frame = null; } }, 600);
  }
  const last = { x: -1, y: -1, w: -1, h: -1 };
  function placeMedia(rect) {
    if (!media.classList.contains('open')) return;
    const show = rect.visible && rect.w > 40;
    screenEl.classList.toggle('show', show);
    media.classList.toggle('show', show);
    if (!show) return;
    // only touch the size when it really changes: every resize makes the page inside rebuild its targets
    if (Math.abs(rect.w - last.w) > 0.5 || Math.abs(rect.h - last.h) > 0.5) {
      screenEl.style.width = `${rect.w.toFixed(1)}px`;
      screenEl.style.height = `${rect.h.toFixed(1)}px`;
      last.w = rect.w; last.h = rect.h;
    }
    if (Math.abs(rect.x - last.x) > 0.5 || Math.abs(rect.y - last.y) > 0.5) {
      screenEl.style.transform = `translate(${rect.x.toFixed(1)}px, ${rect.y.toFixed(1)}px)`;
      last.x = rect.x; last.y = rect.y;
      const vw = window.innerWidth;
      const bw = Math.min(vw - 24, Math.max(rect.w, Math.min(560, vw - 24)));
      const bx = Math.min(vw - 12 - bw, Math.max(12, rect.x + rect.w / 2 - bw / 2));
      media.style.width = `${bw.toFixed(1)}px`;
      media.style.transform = `translate(${bx.toFixed(1)}px, ${(rect.y + rect.h * 1.04 + 26).toFixed(1)}px)`;
    }
  }

  // ---- Party Deck: Spotify embed in a side panel ----
  const party = el('section', 'deck-panel deck-party');
  party.setAttribute('aria-label', 'Party Deck');
  party.setAttribute('aria-hidden', 'true');
  party.innerHTML = `
    <div class="dp-bar"><button type="button" class="dp-lift">&#9650; LIFT</button><span class="dp-code">DECK 02 // PARTY DECK</span></div>
    <div class="dp-body">
      <h2 class="dp-title">Party Deck</h2>
      <p class="dp-text">My music as an artist, made in Reat's Music Studio and out on Spotify. Press play, the floor is yours.</p>
      <div class="dp-embed"></div>
      <a class="dp-link" href="${SPOTIFY_PAGE}" target="_blank" rel="noopener">OPEN ON SPOTIFY &#8599;</a>
    </div>`;
  party.inert = true;
  document.body.appendChild(party);
  const embedBox = party.querySelector('.dp-embed');
  party.querySelector('.dp-lift').addEventListener('click', () => onToLift());

  // ---- the decks still being built ----
  const site = el('section', 'deck-panel deck-site');
  site.setAttribute('aria-hidden', 'true');
  site.innerHTML = `
    <div class="dp-bar"><button type="button" class="dp-lift">&#9650; LIFT</button><span class="dp-code"></span></div>
    <div class="dp-body">
      <div class="ds-tag">UNDER CONSTRUCTION</div>
      <h2 class="dp-title"></h2>
      <p class="dp-text"></p>
    </div>`;
  site.inert = true;
  document.body.appendChild(site);
  site.querySelector('.dp-lift').addEventListener('click', () => onToLift());

  let openKey = null;
  function openPanel(p, on) {
    p.classList.toggle('open', on);
    p.setAttribute('aria-hidden', on ? 'false' : 'true');
    p.inert = !on;
  }
  function openDeck(key) {
    closeDeck();
    openKey = key;
    const d = DECKS.find((x) => x.key === key);
    if (key === 'media') {
      selectPiece(piece);
      last.x = last.y = last.w = last.h = -1;
      loadFrame();
      openPanel(media, true);
      screenEl.setAttribute('aria-hidden', 'false');
      onMedia(true);
      setTimeout(() => { if (openKey === 'media') tabs[piece].focus({ preventScroll: true }); }, 500);
    } else if (key === 'party') {
      if (!embedBox.firstChild) {
        const f = document.createElement('iframe');
        f.title = "Reat's music on Spotify";
        f.src = SPOTIFY_EMBED;
        f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
        embedBox.appendChild(f);
      }
      openPanel(party, true);
      onMedia(true);
      setTimeout(() => { if (openKey === 'party') party.querySelector('.dp-lift').focus({ preventScroll: true }); }, 700);
    } else {
      site.setAttribute('aria-label', d.title);
      site.querySelector('.dp-code').textContent = d.code;
      site.querySelector('.dp-title').textContent = d.title;
      site.querySelector('.dp-text').textContent = SITE_TEXT[key] || '';
      site.classList.toggle('command', key === 'command');
      openPanel(site, true);
      setTimeout(() => { if (openKey === key) site.querySelector('.dp-lift').focus({ preventScroll: true }); }, 700);
    }
  }
  function closeDeck() {
    if (!openKey) return;
    if (openKey === 'media') {
      openPanel(media, false);
      media.classList.remove('show');
      screenEl.classList.remove('show');
      screenEl.setAttribute('aria-hidden', 'true');
      unloadFrame();
      onMedia(false);
    } else if (openKey === 'party') {
      openPanel(party, false);
      // drop the player after the fade so playback stops and nothing keeps talking to Spotify
      setTimeout(() => { if (openKey !== 'party') embedBox.replaceChildren(); }, 600);
      onMedia(false);
    } else {
      openPanel(site, false);
    }
    openKey = null;
  }

  return {
    showLift,
    hideLift,
    get liftOpen() { return liftEl.classList.contains('open'); },
    get liftHere() { return liftHere; },
    openDeck,
    closeDeck,
    get deckOpen() { return openKey; },
    placeMedia,
  };
}
