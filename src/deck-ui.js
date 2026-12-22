import { DECKS } from './decks.js';
import { GLYPHS, glyphDataURL } from './stargate.js';

// DOM layer for the lift and the decks: the deck picker on the platform, the
// live screen in the Media Bay, the Spotify panel on the Party Deck and the
// cards on the other decks.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const PIECES = [
  { key: 'alw', src: './a-little-weight/', title: 'A Little Weight', model: 'Gemini Hydrogen' },
  { key: 'tm', src: './twenty-minutes/', title: 'Twenty Minutes', model: 'Claude Opus 5.5' },
];
const SPOTIFY_ARTIST = '0VVHch4AM20xWNIMrwiTav';
const SPOTIFY_EMBED = `https://open.spotify.com/embed/artist/${SPOTIFY_ARTIST}?utm_source=generator&theme=0`;
const SPOTIFY_PAGE = `https://open.spotify.com/artist/${SPOTIFY_ARTIST}`;

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

export function createDeckUI({ consent, onPick, onStepOff, onToLift, onMedia = () => {}, onDial = () => {}, onEngage = () => {}, onThrough = () => {}, onHome = () => {}, onAlert = () => {}, onWalk = () => {}, onLab = () => {}, onNova = () => {}, onSound = () => {} }) {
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
      <p class="dp-text">My own music as an artist, released on Spotify. Press play, the floor is yours.</p>
      <div class="dp-embed"></div>
      <a class="dp-link" href="${SPOTIFY_PAGE}" target="_blank" rel="noopener">OPEN ON SPOTIFY &#8599;</a>
    </div>`;
  party.inert = true;
  document.body.appendChild(party);
  const embedBox = party.querySelector('.dp-embed');
  // Spotify sets its own cookies, so the player only loads with consent; until then a
  // placeholder offers to load it (which counts as that consent) or to open Spotify directly
  function fillEmbed() {
    if (consent && !consent.has('media')) {
      embedBox.innerHTML = `<div class="dp-embed-gate">
        <p>The Spotify player loads content from Spotify, which sets cookies and receives your IP address.</p>
        <button type="button" class="dp-embed-load">LOAD SPOTIFY PLAYER</button>
        <a href="${SPOTIFY_PAGE}" target="_blank" rel="noopener">or open Spotify in a new tab</a></div>`;
      embedBox.querySelector('.dp-embed-load').addEventListener('click', () => {
        consent.grant('media');
        embedBox.replaceChildren();
        fillEmbed();
      });
      return;
    }
    const f = document.createElement('iframe');
    f.title = "Reat's music on Spotify";
    f.src = SPOTIFY_EMBED;
    f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    embedBox.appendChild(f);
  }
  party.querySelector('.dp-lift').addEventListener('click', () => onToLift());

  // ---- Living Quarters: a short card and the way to walk around ----
  const quarters = el('section', 'deck-panel deck-quarters');
  quarters.setAttribute('aria-label', 'Living Quarters');
  quarters.setAttribute('aria-hidden', 'true');
  quarters.innerHTML = `
    <div class="dp-bar"><button type="button" class="dp-lift">&#9650; LIFT</button><span class="dp-code">DECK 03 // LIVING QUARTERS</span></div>
    <div class="dp-body">
      <h2 class="dp-title">Living Quarters</h2>
      <p class="dp-text">Hydroponic gardens, a lounge with a view, six bunks and a galley that finally makes decent coffee. My own corner is behind you, right beside the lift.</p>
      <button type="button" class="dg-btn dc-walk">LOOK AROUND</button>
    </div>`;
  quarters.inert = true;
  document.body.appendChild(quarters);
  quarters.querySelector('.dp-lift').addEventListener('click', () => onToLift());
  quarters.querySelector('.dc-walk').addEventListener('click', () => onWalk(true));

  // ---- Gate Room: the dialing panel ----
  const gatePanel = el('section', 'deck-panel deck-gate');
  gatePanel.setAttribute('aria-label', 'Gate Room');
  gatePanel.setAttribute('aria-hidden', 'true');
  gatePanel.innerHTML = `
    <div class="dp-bar"><button type="button" class="dp-lift">&#9650; LIFT</button><span class="dp-code">DECK 05 // GATE ROOM</span></div>
    <div class="dp-body">
      <h2 class="dp-title">Gate Room</h2>
      <p class="dp-text dg-hint">Dial seven symbols. Each one turns the ring and locks a chevron.</p>
      <div class="dg-chev" aria-hidden="true">${'<i></i>'.repeat(7)}</div>
      <div class="dg-keys" role="group" aria-label="Gate symbols">${Array.from({ length: GLYPHS }, (_, i) => `<button type="button" class="dg-key" data-i="${i}" aria-label="Symbol ${i + 1}"></button>`).join('')}</div>
      <div class="dg-row">
        <button type="button" class="dg-btn dg-clear">RESET</button>
        <button type="button" class="dg-btn dg-engage" disabled>ENGAGE</button>
      </div>
      <button type="button" class="dg-btn dg-through" hidden>STEP THROUGH &#8594;</button>
    </div>`;
  gatePanel.inert = true;
  document.body.appendChild(gatePanel);
  const gKeys = [...gatePanel.querySelectorAll('.dg-key')];
  const gPips = [...gatePanel.querySelectorAll('.dg-chev i')];
  const gHint = gatePanel.querySelector('.dg-hint');
  const gEngage = gatePanel.querySelector('.dg-engage');
  const gClear = gatePanel.querySelector('.dg-clear');
  const gThrough = gatePanel.querySelector('.dg-through');
  let glyphsDrawn = false;
  gatePanel.querySelector('.dg-keys').addEventListener('click', (e) => {
    const b = e.target.closest('.dg-key');
    if (!b || b.classList.contains('used')) return;
    if (onDial(+b.dataset.i)) b.classList.add('used');
  });
  gEngage.addEventListener('click', () => onEngage());
  gClear.addEventListener('click', () => onEngage('reset'));
  gThrough.addEventListener('click', () => onThrough());
  gatePanel.querySelector('.dp-lift').addEventListener('click', () => onToLift());
  function gateState(st, locked = 0) {
    gPips.forEach((p, i) => p.classList.toggle('on', i < locked));
    gatePanel.dataset.state = st;
    gEngage.disabled = st !== 'ready';
    gThrough.hidden = st !== 'open';
    gClear.disabled = st === 'opening' || st === 'open' || locked === 0;
    if (st === 'idle' && locked === 0) gKeys.forEach((b) => b.classList.remove('used'));
    gatePanel.classList.toggle('busy', st === 'spinning' || st === 'locking' || st === 'opening');
    gHint.textContent =
      st === 'open' ? 'The gate is open. Click the horizon or step through.'
      : st === 'opening' ? 'Establishing the wormhole...'
      : st === 'ready' ? 'Seven chevrons locked. Press ENGAGE to open the gate.'
      : locked > 0 ? `Chevron ${locked} locked. ${7 - locked} to go.`
      : 'Dial seven symbols. Each one turns the ring and locks a chevron.';
    if (st === 'ready') gEngage.focus({ preventScroll: true });
    if (st === 'open') gThrough.focus({ preventScroll: true });
  }

  // ---- Command Deck: the bridge card, the walking card and the red alert ----
  const cmd = el('section', 'deck-panel deck-command');
  cmd.setAttribute('aria-label', 'Command Deck');
  cmd.setAttribute('aria-hidden', 'true');
  cmd.innerHTML = `
    <div class="dp-bar"><button type="button" class="dp-lift">&#9650; LIFT</button><span class="dp-code">DECK 04 // COMMAND DECK</span></div>
    <div class="dp-body">
      <h2 class="dp-title">Command Deck</h2>
      <p class="dp-text">The bridge of the station. Every project on board is steered from here, and the view is not bad either.</p>
      <dl class="dc-stats">
        <div><dt>ORBIT</dt><dd>418.4 KM</dd></div>
        <div><dt>SHIELDS</dt><dd data-s="shields">STANDBY</dd></div>
        <div><dt>CONDITION</dt><dd data-s="cond">GREEN</dd></div>
        <div><dt>CREW</dt><dd>1</dd></div>
      </dl>
      <div class="dg-row dc-row">
        <button type="button" class="dg-btn dc-walk">WALK THE BRIDGE</button>
        <button type="button" class="dg-btn dc-lab">EXPERIMENTS</button>
      </div>
      <button type="button" class="dc-alert"><span class="dc-alert-l">RED ALERT</span></button>
      <p class="dc-hint">Big red button. You know you want to.</p>
    </div>`;
  cmd.inert = true;
  document.body.appendChild(cmd);
  cmd.querySelector('.dp-lift').addEventListener('click', () => onToLift());
  cmd.querySelector('.dc-walk').addEventListener('click', () => onWalk(true));
  const roamCard = el('section', 'deck-panel deck-roam');
  roamCard.setAttribute('aria-hidden', 'true');
  roamCard.innerHTML = `
    <div class="dp-bar"><span class="dp-code"></span></div>
    <div class="dp-body">
      <p class="dp-text dr-help"></p>
      <div class="dg-row">
        <button type="button" class="dc-alert dc-alert-sm"><span class="dc-alert-l">RED ALERT</span></button>
        <button type="button" class="dg-btn dr-back">BACK TO VIEW</button>
      </div>
      <button type="button" class="dg-btn dc-lab dr-lab">EXPERIMENTS TERMINAL</button>
    </div>`;
  roamCard.inert = true;
  document.body.appendChild(roamCard);
  const onTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  // the walking card is shared: only the bridge has the red button
  function dressRoamCard(key) {
    const bridge = key === 'command';
    roamCard.setAttribute('aria-label', bridge ? 'Walking the bridge' : 'Walking the living quarters');
    roamCard.querySelector('.dp-code').textContent = `DECK ${bridge ? '04' : '03'} // ON FOOT`;
    roamCard.querySelector('.dc-alert').hidden = !bridge;
    roamCard.querySelector('.dr-lab').hidden = !bridge;
    roamCard.querySelector('.dr-help').textContent = (onTouch
      ? 'Drag to look around, tap the floor to walk there.'
      : 'Drag to look around. Walk with WASD or the arrow keys, or click the floor.')
      + (bridge ? ' The red button by the chair works too.' : '');
  }
  roamCard.querySelector('.dr-back').addEventListener('click', () => onWalk(false));
  const alertBtns = [...document.querySelectorAll('.dc-alert')];
  alertBtns.forEach((b) => b.addEventListener('click', () => onAlert()));
  // ---- the experiments terminal on the bridge ----
  const lab = el('section', 'deck-panel deck-lab');
  lab.setAttribute('aria-label', 'Experiments terminal');
  lab.setAttribute('aria-hidden', 'true');
  lab.innerHTML = `
    <div class="dp-bar"><button type="button" class="dp-lift dl-back">&larr; STEP BACK</button><span class="dp-code">TERMINAL 04-X // EXPERIMENTS</span></div>
    <div class="dp-body">
      <h2 class="dp-title">Experiments</h2>
      <p class="dp-text">One experiment on file. It pushes the local star past its limit, to see what happens. Everything within reach is destroyed, this station included.</p>
      <dl class="dc-stats">
        <div><dt>TARGET</dt><dd>LOCAL STAR</dd></div>
        <div><dt>YIELD</dt><dd>10<sup>44</sup> J</dd></div>
        <div><dt>SAFETY</dt><dd>SKIPPED</dd></div>
        <div><dt>RUNS</dt><dd data-s="runs">0</dd></div>
      </dl>
      <button type="button" class="dl-start">START SUPERNOVA PROCEDURE</button>
      <p class="dc-hint dl-sound">Better with sound. <button type="button" class="dl-sound-on">Turn it on</button></p>
    </div>`;
  lab.inert = true;
  document.body.appendChild(lab);
  const labStart = lab.querySelector('.dl-start');
  lab.querySelector('.dl-back').addEventListener('click', () => onLab(false));
  labStart.addEventListener('click', () => onNova());
  lab.querySelector('.dl-sound-on').addEventListener('click', () => onSound());
  document.querySelectorAll('.dc-lab').forEach((b) => b.addEventListener('click', () => onLab(true)));
  function labOpen(on) {
    openPanel(cmd, false);
    openPanel(roamCard, false);
    openPanel(lab, on);
    if (on) setTimeout(() => { if (lab.classList.contains('open')) labStart.focus({ preventScroll: true }); }, 600);
  }
  // o: { busy, runs, sound }
  function labState(o) {
    if (o.busy != null) { labStart.disabled = o.busy; labStart.textContent = o.busy ? 'ARMING...' : 'START SUPERNOVA PROCEDURE'; }
    if (o.runs != null) lab.querySelector('[data-s="runs"]').textContent = o.runs ? `${o.runs}, UNDONE` : '0';
    if (o.sound != null) lab.querySelector('.dl-sound').hidden = o.sound;
  }

  const vignette = el('div', 'alert-vignette');
  vignette.setAttribute('aria-hidden', 'true');
  document.body.appendChild(vignette);
  const live = el('div', 'sr-only');
  live.setAttribute('role', 'status');
  document.body.appendChild(live);
  function alertState(on) {
    for (const b of alertBtns) {
      b.classList.toggle('on', on);
      b.querySelector('.dc-alert-l').textContent = on ? 'STAND DOWN' : 'RED ALERT';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    cmd.querySelector('[data-s="shields"]').textContent = on ? 'RAISED' : 'STANDBY';
    cmd.querySelector('[data-s="cond"]').textContent = on ? 'RED' : 'GREEN';
    cmd.classList.toggle('red', on);
    roamCard.classList.toggle('red', on);
    vignette.classList.toggle('on', on);
    document.body.classList.toggle('red-alert', on);
    live.textContent = on ? 'Red alert. All hands to stations.' : 'Standing down. Condition green.';
  }
  function roamMode(on) {
    const key = openKey;
    const card = key === 'command' ? cmd : key === 'quarters' ? quarters : null;
    if (!card) return;
    if (on) dressRoamCard(key);
    openPanel(card, !on);
    openPanel(roamCard, on);
    setTimeout(() => {
      if (openKey !== key) return;
      (on ? roamCard.querySelector('.dr-back') : card.querySelector('.dc-walk')).focus({ preventScroll: true });
    }, 600);
  }

  // ---- the jungle: how to move, and the way home ----
  const jungle = el('section', 'deck-panel deck-jungle');
  jungle.setAttribute('aria-label', 'Jungle');
  jungle.setAttribute('aria-hidden', 'true');
  jungle.innerHTML = `
    <div class="dp-bar"><span class="dp-code">P4R 7K2 // UNCHARTED</span></div>
    <div class="dp-body">
      <p class="dp-text dj-help"></p>
      <button type="button" class="dg-btn dj-home">DIAL HOME</button>
    </div>`;
  jungle.inert = true;
  document.body.appendChild(jungle);
  const jHome = jungle.querySelector('.dj-home');
  jHome.addEventListener('click', () => onHome());
  const touchy = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  jungle.querySelector('.dj-help').textContent = touchy
    ? 'Drag to look around, tap the ground to walk there. Something was left behind here.'
    : 'Drag to look around. Walk with WASD or the arrow keys, or click the ground. Something was left behind here.';
  function showJungle(on) {
    jungle.classList.toggle('open', on);
    jungle.setAttribute('aria-hidden', on ? 'false' : 'true');
    jungle.inert = !on;
    jHome.disabled = false;
    jHome.textContent = 'DIAL HOME';
  }
  function jungleDialing() { jHome.disabled = true; jHome.textContent = 'DIALING...'; }

  let openKey = null;
  function openPanel(p, on) {
    p.classList.toggle('open', on);
    p.setAttribute('aria-hidden', on ? 'false' : 'true');
    p.inert = !on;
  }
  function openDeck(key) {
    closeDeck();
    openKey = key;
    if (key === 'media') {
      selectPiece(piece);
      last.x = last.y = last.w = last.h = -1;
      loadFrame();
      openPanel(media, true);
      screenEl.setAttribute('aria-hidden', 'false');
      onMedia(true);
      setTimeout(() => { if (openKey === 'media') tabs[piece].focus({ preventScroll: true }); }, 500);
    } else if (key === 'party') {
      if (!embedBox.firstChild) fillEmbed();
      openPanel(party, true);
      onMedia(true);
      setTimeout(() => { if (openKey === 'party') party.querySelector('.dp-lift').focus({ preventScroll: true }); }, 700);
    } else if (key === 'gate') {
      if (!glyphsDrawn) {
        glyphsDrawn = true;
        gKeys.forEach((b, i) => { b.style.backgroundImage = `url(${glyphDataURL(i, '#ffc47a', 96)})`; });
      }
      openPanel(gatePanel, true);
      setTimeout(() => { if (openKey === 'gate') (gatePanel.querySelector('.dg-key:not(.used)') || gatePanel.querySelector('.dp-lift')).focus({ preventScroll: true }); }, 700);
    } else if (key === 'command') {
      openPanel(cmd, true);
      setTimeout(() => { if (openKey === 'command') cmd.querySelector('.dc-walk').focus({ preventScroll: true }); }, 700);
    } else if (key === 'quarters') {
      openPanel(quarters, true);
      setTimeout(() => { if (openKey === 'quarters') quarters.querySelector('.dc-walk').focus({ preventScroll: true }); }, 700);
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
    } else if (openKey === 'gate') {
      openPanel(gatePanel, false);
    } else if (openKey === 'command') {
      openPanel(cmd, false);
      openPanel(roamCard, false);
      openPanel(lab, false);
    } else if (openKey === 'quarters') {
      openPanel(quarters, false);
      openPanel(roamCard, false);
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
    gateState,
    alertState,
    roamMode,
    labOpen,
    labState,
    showJungle,
    jungleDialing,
  };
}
