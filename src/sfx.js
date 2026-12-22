// Sounds for the gate and the jungle, all synthesised: the ring grinding round,
// chevrons locking, the burst when the gate opens, the rush of the trip and a
// jungle bed of insects, birds and dripping water. Plays only while sound is on.
export function createSfx(isEnabled) {
  let ctx = null;
  let out = null;
  let noise = null;
  let bed = null;

  function ensure() {
    if (!isEnabled()) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      out.connect(comp);
      comp.connect(ctx.destination);
      const len = ctx.sampleRate * 2;
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  function noiseSrc() {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    return s;
  }
  function env(g, t0, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.setValueAtTime(peak, t0 + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + hold + rel);
  }

  // the inner ring turning: a heavy grinding rumble for the length of the turn
  function spin(dur = 1.5) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const n = noiseSrc();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 180;
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    env(g, t, 0.12, 0.5, Math.max(0.05, dur - 0.3), 0.25);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(42, t);
    o.frequency.linearRampToValueAtTime(55, t + dur * 0.5);
    o.frequency.linearRampToValueAtTime(40, t + dur);
    const og = ctx.createGain();
    env(og, t, 0.15, 0.08, Math.max(0.05, dur - 0.3), 0.25);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    // a slow judder in the grind
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 9;
    const lg = ctx.createGain();
    lg.gain.value = 60;
    lfo.connect(lg);
    lg.connect(bp.frequency);
    n.connect(bp); bp.connect(g); g.connect(out);
    o.connect(lp); lp.connect(og); og.connect(out);
    n.start(t); o.start(t); lfo.start(t);
    const end = t + dur + 0.3;
    n.stop(end); o.stop(end); lfo.stop(end);
  }
  // a chevron locks: a deep clunk with a short metal ring
  function lock() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.25);
    const g = ctx.createGain();
    env(g, t, 0.004, 0.9, 0.02, 0.35);
    o.connect(g); g.connect(out);
    const n = noiseSrc();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const ng = ctx.createGain();
    env(ng, t, 0.002, 0.6, 0.01, 0.12);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    for (const [f, a] of [[620, 0.07], [1460, 0.04]]) {
      const r = ctx.createOscillator();
      r.frequency.value = f;
      const rg = ctx.createGain();
      env(rg, t + 0.01, 0.003, a, 0.0, 0.6);
      r.connect(rg); rg.connect(out);
      r.start(t); r.stop(t + 0.8);
    }
    o.start(t); n.start(t);
    o.stop(t + 0.5); n.stop(t + 0.3);
  }
  // the gate opens: a roar that rushes out and is pulled back, then a soft hum
  function open() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const n = noiseSrc();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(150, t);
    lp.frequency.exponentialRampToValueAtTime(5200, t + 0.45);
    lp.frequency.exponentialRampToValueAtTime(380, t + 1.8);
    const g = ctx.createGain();
    env(g, t, 0.08, 1.0, 0.5, 1.3);
    n.connect(lp); lp.connect(g); g.connect(out);
    const sub = ctx.createOscillator();
    sub.frequency.setValueAtTime(70, t);
    sub.frequency.exponentialRampToValueAtTime(30, t + 1.6);
    const sg = ctx.createGain();
    env(sg, t, 0.05, 0.7, 0.4, 1.2);
    sub.connect(sg); sg.connect(out);
    n.start(t); sub.start(t);
    n.stop(t + 2.2); sub.stop(t + 2.2);
  }
  function close() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const n = noiseSrc();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(1800, t);
    bp.frequency.exponentialRampToValueAtTime(140, t + 0.8);
    const g = ctx.createGain();
    env(g, t, 0.05, 0.5, 0.2, 0.6);
    n.connect(bp); bp.connect(g); g.connect(out);
    n.start(t); n.stop(t + 1.0);
  }
  // the trip through: a rising rush with a whistle on top
  function travel(dur = 2.6) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const n = noiseSrc();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.8);
    const g = ctx.createGain();
    env(g, t, 0.3, 0.8, dur - 0.7, 0.4);
    n.connect(bp); bp.connect(g); g.connect(out);
    const w = ctx.createOscillator();
    w.type = 'sine';
    w.frequency.setValueAtTime(500, t);
    w.frequency.exponentialRampToValueAtTime(1900, t + dur);
    const wg = ctx.createGain();
    env(wg, t, 0.4, 0.05, dur - 0.8, 0.4);
    w.connect(wg); wg.connect(out);
    n.start(t); w.start(t);
    n.stop(t + dur + 0.1); w.stop(t + dur + 0.1);
  }

  // ---- the bridge: red alert ----
  // a klaxon whoop every 1.25 s for the whole alert, scheduled up front on its own bus so it can be cut short
  let alertBus = null;
  function klaxon(dur = 12) {
    if (!ensure()) return;
    stopAlert(0.05);
    const t = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(out);
    alertBus = bus;
    lock();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    lp.Q.value = 3;
    lp.connect(bus);
    for (let t0 = t + 0.12; t0 < t + dur - 0.4; t0 += 1.25) {
      for (const det of [0, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(330 + det, t0);
        o.frequency.exponentialRampToValueAtTime(760 + det, t0 + 0.72);
        const g = ctx.createGain();
        env(g, t0, 0.03, 0.11, 0.62, 0.12);
        o.connect(g); g.connect(lp);
        o.start(t0); o.stop(t0 + 0.9);
      }
    }
    setTimeout(() => { if (alertBus === bus) alertBus = null; bus.disconnect(); }, (dur + 0.5) * 1000);
  }
  function stopAlert(fade = 0.35) {
    if (!alertBus || !ctx) return;
    const b = alertBus;
    alertBus = null;
    const t = ctx.currentTime;
    b.gain.cancelScheduledValues(t);
    b.gain.setValueAtTime(Math.max(0.0001, b.gain.value), t);
    b.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    setTimeout(() => b.disconnect(), (fade + 0.1) * 1000);
  }
  // standing down: two falling tones
  function clear() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    for (const [f, d] of [[880, 0], [660, 0.16]]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      env(g, t + d, 0.01, 0.12, 0.08, 0.2);
      o.connect(g); g.connect(out);
      o.start(t + d); o.stop(t + d + 0.4);
    }
  }

  // ---- the supernova: a finished film sound (studio/sound, made by tools/sounds.py).
  // Three clips: the film, the dark with the hologram, and the way back. ----
  const NOVA = { film: 1, void: 0.28, rewind: 0.85 }; // and how loud they play
  const reels = {};
  let reel = null; // what is playing: { name, src, gain, at, from }
  // fetched while the visitor reads the terminal, decoded without needing a click
  async function novaLoad() {
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Off) return;
    await Promise.all(Object.keys(NOVA).map(async (name) => {
      if (reels[name]) return;
      try {
        const res = await fetch(`./studio/sound/${name}.mp3`);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        reels[name] = await new Promise((ok, no) => { new Off(2, 1, 48000).decodeAudioData(data, ok, no); });
      } catch { /* the film also works in silence */ }
    }));
  }
  function novaStop(fade = 0.5) {
    if (!reel || !ctx) return;
    const { src, gain } = reel;
    reel = null;
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + fade);
    src.stop(t + fade + 0.02);
  }
  function nova(name, from = 0, fade = 0.02) {
    if (!reels[name] || !ensure()) return;
    novaStop(fade);
    const src = ctx.createBufferSource();
    src.buffer = reels[name];
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(NOVA[name], t + fade);
    // it is mastered already, so it goes straight out
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(t, Math.min(from, src.buffer.duration));
    reel = { name, src, gain, at: t, from };
  }
  // a slow machine shows fewer frames and falls behind: the sound jumps back to the picture
  function novaSync(name, time) {
    if (!reel || reel.name !== name || ctx.state !== 'running') return;
    const late = reel.from + ctx.currentTime - reel.at - time;
    if (Math.abs(late) > 0.14 && time < reel.src.buffer.duration - 0.3) nova(name, time, 0.06);
  }
  // no frames are drawn in a hidden tab, so nothing should sound there either
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !reel) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  // ---- jungle bed ----
  function startJungle() {
    if (bed || !ensure()) return;
    const t = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(0.8, t + 2.5);
    master.connect(out);
    const nodes = [];
    // leaves in the wind
    {
      const n = noiseSrc();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700;
      const g = ctx.createGain();
      g.gain.value = 0.12;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lg = ctx.createGain();
      lg.gain.value = 0.07;
      lfo.connect(lg); lg.connect(g.gain);
      n.connect(lp); lp.connect(g); g.connect(master);
      n.start(); lfo.start();
      nodes.push(n, lfo);
    }
    // two layers of insects, buzzing at different rates
    for (const [f, rate, amp] of [[4300, 23, 0.035], [6600, 31, 0.022]]) {
      const n = noiseSrc();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = 9;
      const g = ctx.createGain();
      g.gain.value = amp;
      const am = ctx.createOscillator();
      am.frequency.value = rate;
      const ag = ctx.createGain();
      ag.gain.value = amp * 0.9;
      am.connect(ag); ag.connect(g.gain);
      // and swell slowly
      const sw = ctx.createOscillator();
      sw.frequency.value = 0.05 + Math.random() * 0.05;
      const sg = ctx.createGain();
      sg.gain.value = amp * 0.6;
      sw.connect(sg); sg.connect(g.gain);
      n.connect(bp); bp.connect(g); g.connect(master);
      n.start(); am.start(); sw.start();
      nodes.push(n, am, sw);
    }
    let timer = 0;
    const birds = () => {
      if (!bed) return;
      const now = ctx.currentTime;
      const kind = Math.random();
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const g = ctx.createGain();
      if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; g.connect(pan); pan.connect(master); } else g.connect(master);
      if (kind < 0.55) {
        // a short run of chirps
        const n = 2 + Math.floor(Math.random() * 4);
        const base = 2200 + Math.random() * 1800;
        for (let i = 0; i < n; i++) {
          const o = ctx.createOscillator();
          const og = ctx.createGain();
          const t0 = now + i * (0.09 + Math.random() * 0.05);
          o.frequency.setValueAtTime(base, t0);
          o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), t0 + 0.06);
          env(og, t0, 0.008, 0.05 + Math.random() * 0.04, 0.02, 0.06);
          o.connect(og); og.connect(g);
          o.start(t0); o.stop(t0 + 0.15);
        }
        g.gain.value = 1;
      } else if (kind < 0.8) {
        // a long falling whistle
        const o = ctx.createOscillator();
        const f = 1400 + Math.random() * 900;
        o.frequency.setValueAtTime(f, now);
        o.frequency.exponentialRampToValueAtTime(f * 0.6, now + 0.7);
        const vib = ctx.createOscillator();
        vib.frequency.value = 7;
        const vg = ctx.createGain();
        vg.gain.value = 30;
        vib.connect(vg); vg.connect(o.frequency);
        env(g, now, 0.05, 0.06, 0.4, 0.3);
        o.connect(g);
        o.start(now); vib.start(now);
        o.stop(now + 0.9); vib.stop(now + 0.9);
      } else {
        // a drip into the pond
        const o = ctx.createOscillator();
        o.type = 'sine';
        const f = 900 + Math.random() * 700;
        o.frequency.setValueAtTime(f, now);
        o.frequency.exponentialRampToValueAtTime(f * 1.8, now + 0.05);
        env(g, now, 0.002, 0.08, 0.0, 0.12);
        o.connect(g);
        o.start(now); o.stop(now + 0.2);
      }
      timer = setTimeout(birds, 700 + Math.random() * 2600);
    };
    bed = { master, nodes, stopTimer: () => clearTimeout(timer) };
    timer = setTimeout(birds, 600);
  }
  function stopJungle() {
    if (!bed) return;
    const b = bed;
    bed = null;
    b.stopTimer();
    const t = ctx.currentTime;
    b.master.gain.cancelScheduledValues(t);
    b.master.gain.setValueAtTime(Math.max(0.0001, b.master.gain.value), t);
    b.master.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    setTimeout(() => { for (const n of b.nodes) { try { n.stop(); } catch { /* already stopped */ } } b.master.disconnect(); }, 1200);
  }

  return {
    play(name, arg) {
      if (name === 'spin') spin(arg);
      else if (name === 'lock') lock();
      else if (name === 'open') open();
      else if (name === 'close') close();
      else if (name === 'travel') travel(arg);
      else if (name === 'alert') klaxon(arg);
      else if (name === 'alertOff') { stopAlert(); clear(); }
      else if (name === 'alertStop') stopAlert();
    },
    startJungle,
    stopJungle,
    nova,
    novaLoad,
    novaSync,
    novaStop,
    get jungleOn() { return !!bed; },
  };
}
