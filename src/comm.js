// Welcome transmission: after the opening flight a call comes in, and on accept
// Reat's hologram plays in a comm window. The clip is hologram light on black,
// so it is screen-blended onto the dark window; the pedestal is a separate PNG.
// Accepting is the click browsers need before a video may play with sound.

const OFFER_DELAY = 1400;  // after the HUD has powered up

export function createComm({ canShow, onAudio }) {
  const root = document.getElementById('comm');
  const video = document.getElementById('comm-video');
  const status = document.getElementById('comm-status');
  const btnAccept = document.getElementById('comm-accept');
  const btnDecline = document.getElementById('comm-decline');
  const btnClose = document.getElementById('comm-close');
  const btnReplay = document.getElementById('comm-replay');

  let state = 'idle'; // idle -> ringing -> live -> closing -> done
  let offerTimer = 0;
  let closeTimer = 0;

  function setState(s) {
    state = s;
    root.dataset.state = s;
    const visible = s === 'ringing' || s === 'live';
    root.setAttribute('aria-hidden', visible ? 'false' : 'true');
    root.inert = !visible;
  }

  // Called once the intro has ended; every page load gets the call again
  function offer() {
    if (state !== 'idle') return;
    clearTimeout(offerTimer);
    offerTimer = setTimeout(() => {
      if (state !== 'idle' || !canShow()) return;
      video.preload = 'auto';
      video.load();
      setState('ringing');
    }, OFFER_DELAY);
  }

  function play() {
    video.play().catch(() => {
      // sound refused after all: play muted, the caption carries the words
      video.muted = true;
      video.play().catch(() => {});
    });
  }

  function accept() {
    if (state !== 'ringing') return;
    setState('live');
    status.textContent = 'LIVE';
    btnReplay.hidden = true;
    video.currentTime = 0;
    onAudio(true);
    // the window opens first, then the hologram starts talking
    setTimeout(() => {
      if (state === 'live') play();
    }, 520);
  }

  // the window stays open after the clip, so the visitor can run it again
  function replay() {
    if (state !== 'live') return;
    status.textContent = 'LIVE';
    btnReplay.hidden = true;
    btnClose.focus();
    video.currentTime = 0;
    onAudio(true);
    play();
  }

  function close(delay = 0) {
    if (state !== 'ringing' && state !== 'live') return;
    clearTimeout(offerTimer);
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      setState('closing');
      onAudio(false);
      setTimeout(() => {
        video.pause();
        video.removeAttribute('src');
        video.load();
        btnReplay.hidden = true;
        setState('done');
      }, 600);
    }, delay);
  }

  video.addEventListener('ended', () => {
    if (state !== 'live') return;
    status.textContent = 'TRANSMISSION END';
    onAudio(false);
    btnReplay.hidden = false;
    btnReplay.focus();
  });

  btnAccept.addEventListener('click', (e) => { e.stopPropagation(); accept(); });
  btnDecline.addEventListener('click', (e) => { e.stopPropagation(); close(); });
  btnClose.addEventListener('click', (e) => { e.stopPropagation(); close(); });
  btnReplay.addEventListener('click', (e) => { e.stopPropagation(); replay(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (state === 'ringing' || state === 'live')) close();
  });

  setState('idle');

  return {
    offer,
    // another mode takes the screen: drop the call without fuss
    dismiss: () => {
      if (state === 'idle') { clearTimeout(offerTimer); return; }
      close();
    },
    get active() { return state === 'ringing' || state === 'live'; },
  };
}
