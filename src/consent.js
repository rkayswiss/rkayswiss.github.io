// Consent for everything that leaves this site. Until the visitor says yes, no request
// goes to Google, Spotify or the GitHub API: the page runs on its own files only.
// The choice itself sits in localStorage (no cookie), which needs no consent.

// Statistics tag: a Google Tag Manager container ('GTM-...', the GA4 tag lives inside it) or a
// direct GA4 measurement ID ('G-...'). Empty: statistics stay off and the banner only asks
// about outside media.
export const GA_ID = 'GTM-TQBD5QJ6';

const KEY = 'rk-consent';
const VERSION = 1;
const PRIVACY_URL = './privacy/';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function readChoice() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v && v.v === VERSION ? v : null;
  } catch {
    return null;
  }
}

// page: texts for the small banner on the plain pages, which only asks about statistics (src/page-consent.js)
export function createConsent({ page = null } = {}) {
  let choice = readChoice();
  let gaLoaded = false;
  const listeners = [];
  const hasStats = !!GA_ID;

  const has = (cat) => !!(choice && choice[cat]);

  // local development (localhost, file previews) never counts as a visit; add ?ga to test it anyway
  const isLive = !/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname) || new URLSearchParams(location.search).has('ga');

  function loadAnalytics() {
    if (!hasStats || gaLoaded || !has('stats') || !isLive) return;
    gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    // statistics only: no advertising data. Google signals is on in the GA account, the privacy page says so
    window.gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    const s = document.createElement('script');
    s.async = true;
    if (GA_ID.startsWith('GTM-')) {
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GA_ID)}`;
    } else {
      window.gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
    }
    document.head.appendChild(s);
  }

  function dropAnalyticsCookies() {
    const host = location.hostname;
    const domains = ['', host, '.' + host];
    for (const c of document.cookie.split(';')) {
      const name = c.split('=')[0].trim();
      if (!name.startsWith('_ga') && !name.startsWith('_gid')) continue;
      for (const d of domains) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? '; domain=' + d : ''}`;
      }
    }
  }

  function save(next) {
    const before = choice;
    choice = { v: VERSION, stats: hasStats && !!next.stats, media: !!next.media, at: new Date().toISOString() };
    try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch { /* private mode: holds for this visit */ }
    hide();
    const revokedStats = before && before.stats && !choice.stats;
    if (revokedStats && GA_ID) {
      window[`ga-disable-${GA_ID}`] = true;
      dropAnalyticsCookies();
      // the loaded script cannot be unloaded; a reload starts clean without it
      if (gaLoaded) { location.reload(); return; }
    }
    loadAnalytics();
    for (const fn of listeners) fn(choice);
  }

  // ---- banner ----
  const el = document.createElement('section');
  el.className = 'consent';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'false');
  el.setAttribute('aria-labelledby', 'consent-title');
  el.hidden = true;
  const what = hasStats
    ? 'count visits with Google Analytics and load outside content like the Spotify player and live GitHub data'
    : 'load outside content like the Spotify player and live GitHub data';
  if (page) el.dataset.nosnippet = ''; // keeps the question out of search results
  el.innerHTML = page ? `
    <p class="consent-title" id="consent-title">${esc(page.title)}</p>
    <p class="consent-text">${esc(page.text)} <a href="${esc(page.privacyUrl)}">${esc(page.link)}</a></p>
    <div class="consent-actions">
      <button type="button" data-act="stats">${esc(page.yes)}</button>
      <button type="button" data-act="no-stats">${esc(page.no)}</button>
    </div>` : `
    <div class="consent-eyebrow" id="consent-title">PRIVACY // YOUR CHOICE</div>
    <p class="consent-text">This station runs without cookies and only counts visits anonymously through Cloudflare. With your OK, I would like to ${esc(what)}.
      ${hasStats ? 'Google Analytics and outside media stay' : 'Outside media stays'} off until you say yes. <a href="${PRIVACY_URL}" target="_blank" rel="noopener">Privacy notice</a></p>
    <div class="consent-options" hidden>
      ${hasStats ? `<label class="consent-opt"><input type="checkbox" data-cat="stats">
        <span><b>Statistics</b>Google Analytics counts visits and pages. Sets cookies, data goes to Google.</span></label>` : ''}
      <label class="consent-opt"><input type="checkbox" data-cat="media">
        <span><b>Outside media</b>Spotify player on the party deck and live project data from GitHub.</span></label>
    </div>
    <div class="consent-actions">
      <button type="button" class="consent-btn" data-act="all">ACCEPT ALL</button>
      <button type="button" class="consent-btn" data-act="none">ONLY NECESSARY</button>
      <button type="button" class="consent-btn ghost" data-act="choose">CHOOSE</button>
    </div>`;
  document.body.appendChild(el);
  const opts = el.querySelector('.consent-options');
  const chooseBtn = el.querySelector('[data-act="choose"]');
  // clicks and keys on the banner must not skip the intro or steer the scene behind it
  for (const ev of ['pointerdown', 'click', 'keydown', 'wheel', 'mousemove']) {
    el.addEventListener(ev, (e) => e.stopPropagation());
  }
  el.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'all') save({ stats: true, media: true });
    else if (act === 'none') save({ stats: false, media: false });
    // an earlier answer about outside media stays as it is
    else if (act === 'stats') save({ ...choice, stats: true });
    else if (act === 'no-stats') save({ ...choice, stats: false });
    else if (act === 'choose') {
      if (opts.hidden) {
        opts.hidden = false;
        chooseBtn.textContent = 'SAVE CHOICE';
        opts.querySelector('input')?.focus();
      } else {
        const pick = {};
        for (const i of opts.querySelectorAll('input')) pick[i.dataset.cat] = i.checked;
        save(pick);
      }
    }
  });

  function show(force = false) {
    if (!force && choice) return;
    if (!page) {
      for (const i of opts.querySelectorAll('input')) i.checked = has(i.dataset.cat);
      opts.hidden = !force;
      chooseBtn.textContent = force ? 'SAVE CHOICE' : 'CHOOSE';
    }
    el.hidden = false;
    if (page && force) el.querySelector('button').focus();
    document.body.classList.add('consent-open');
    requestAnimationFrame(() => el.classList.add('on'));
  }
  function hide() {
    document.body.classList.remove('consent-open');
    el.classList.remove('on');
    el.hidden = true;
  }

  loadAnalytics();

  return {
    has,
    decided: () => !!choice,
    /** Banner for first visits; does nothing once a choice exists. */
    offer: () => show(false),
    /** Settings, reachable at any time from the privacy button. */
    open: () => show(true),
    grant(cat) { save({ ...(choice || {}), [cat]: true }); },
    onChange(fn) { listeners.push(fn); },
  };
}
