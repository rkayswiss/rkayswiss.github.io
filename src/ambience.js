// Procedural space ambience: a deep drone, air from the life support, a slow
// shimmer, and warp whooshes. Everything is synthesised, no audio files.
export function createAmbience() {
  let ctx = null;
  let master = null;
  let bed = null;
  let enabled = false;
  let ducked = false;

  function noiseBuffer(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) {
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.5;
        } else {
          d[i] = w;
        }
      }
    }
    return buf;
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    master.connect(comp);
    comp.connect(ctx.destination);

    bed = ctx.createGain();
    bed.gain.value = 1;
    bed.connect(master);

    // Deep drone: detuned low tones through a slowly breathing low-pass
    const droneLp = ctx.createBiquadFilter();
    droneLp.type = 'lowpass';
    droneLp.frequency.value = 220;
    droneLp.Q.value = 2.5;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.22;
    droneLp.connect(droneGain);
    droneGain.connect(bed);
    for (const [f, type, g] of [[55, 'sawtooth', 0.35], [55.4, 'sawtooth', 0.35], [82.4, 'sine', 0.5], [110.2, 'triangle', 0.18]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(droneLp);
      o.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.045;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 120;
    lfo.connect(lfoAmt);
    lfoAmt.connect(droneLp.frequency);
    lfo.start();

    // Life support air: brown noise, band-limited
    const air = ctx.createBufferSource();
    air.buffer = noiseBuffer(6, true);
    air.loop = true;
    const airBp = ctx.createBiquadFilter();
    airBp.type = 'bandpass';
    airBp.frequency.value = 520;
    airBp.Q.value = 0.6;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.09;
    air.connect(airBp);
    airBp.connect(airGain);
    airGain.connect(bed);
    air.start();

    // High shimmer: two quiet sines with slow tremolo, panned apart
    for (const [f, pan, rate] of [[1318.5, -0.6, 0.07], [1975.5, 0.6, 0.05]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.0;
      const trem = ctx.createOscillator();
      trem.frequency.value = rate;
      const tremAmt = ctx.createGain();
      tremAmt.gain.value = 0.012;
      trem.connect(tremAmt);
      tremAmt.connect(g.gain);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      o.connect(g);
      g.connect(p);
      p.connect(bed);
      o.start();
      trem.start();
    }
  }

  function applyLevel() {
    if (!ctx) return;
    const target = enabled ? 0.55 : 0;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(target, ctx.currentTime, enabled ? 0.8 : 0.25);
    bed.gain.setTargetAtTime(ducked ? 0.0 : 1.0, ctx.currentTime, 0.4);
  }

  async function setEnabled(on) {
    enabled = on;
    if (on && !ctx) build();
    if (ctx && on) await ctx.resume().catch(() => {});
    applyLevel();
  }

  // Duck the bed while the music player is open
  function setDucked(on) {
    ducked = on;
    applyLevel();
  }

  // Warp whoosh: filtered noise sweep plus a falling tone, panned by screen x
  function warp(pan = 0, out = false) {
    if (!ctx || !enabled || ducked) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(1.2, false);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4;
    bp.frequency.setValueAtTime(out ? 300 : 3200, t);
    bp.frequency.exponentialRampToValueAtTime(out ? 3800 : 260, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(bp);
    bp.connect(g);
    g.connect(p);
    p.connect(master);
    src.start(t);
    src.stop(t + 1.2);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(out ? 120 : 420, t);
    o.frequency.exponentialRampToValueAtTime(out ? 520 : 70, t + 0.6);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.16, t + 0.04);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(og);
    og.connect(p);
    o.start(t);
    o.stop(t + 0.75);
  }

  return { setEnabled, setDucked, warp, get enabled() { return enabled; } };
}
