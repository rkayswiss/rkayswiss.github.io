// The sound of the station: a calm bed that loops without a seam, and the ships
// that drop out of warp or jump away. The recordings come from tools/sounds.py and
// are only fetched once a visitor turns the sound on.
const STATION = { margin: 0.25, length: 72 }; // MARGIN and BED in tools/sounds.py
const TAKES = 3;

export function createAmbience() {
  let ctx = null;
  let master = null;
  let bed = null;
  let enabled = false;
  let ducked = false;
  let lastTake = 0;
  let lastWarp = -99;
  const clips = {};

  async function clip(name) {
    if (clips[name]) return clips[name];
    const res = await fetch(`./studio/sound/${name}.mp3`);
    if (!res.ok) throw new Error(res.status);
    const data = await res.arrayBuffer();
    clips[name] = await new Promise((ok, no) => { ctx.decodeAudioData(data, ok, no); });
    return clips[name];
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    bed = ctx.createGain();
    bed.gain.value = 1;
    bed.connect(master);
  }

  let loading = null;
  function load() {
    if (loading) return;
    loading = clip('station').then((buf) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = STATION.margin / 2;
      src.loopEnd = STATION.margin / 2 + STATION.length;
      const rise = ctx.createGain();
      rise.gain.setValueAtTime(0, ctx.currentTime);
      rise.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);
      src.connect(rise);
      rise.connect(bed);
      src.start(0, STATION.margin / 2);
    }).catch(() => { loading = null; }); // the next click on the sound button tries again
    for (let i = 1; i <= TAKES; i++) for (const way of ['in', 'out']) clip(`warp-${way}-${i}`).catch(() => {});
  }

  function applyLevel() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(enabled ? 0.6 : 0, t, enabled ? 0.8 : 0.25);
    bed.gain.cancelScheduledValues(t);
    bed.gain.setTargetAtTime(ducked ? 0 : 1, t, 0.4);
  }

  async function setEnabled(on) {
    enabled = on;
    if (on && !ctx) build();
    if (on) load();
    if (ctx && on) await ctx.resume().catch(() => {});
    applyLevel();
  }

  // Duck the bed while the music player is open
  function setDucked(on) {
    ducked = on;
    applyLevel();
  }

  // A ship arrives or leaves, heard from where it is on the screen. There is a lot of
  // traffic out there: only one every few seconds is heard, unless it is our own jump
  function warp(pan = 0, out = false, own = false) {
    if (!ctx || !enabled || ducked) return;
    if (!own && ctx.currentTime - lastWarp < 6) return;
    lastTake = (lastTake + 1 + Math.floor(Math.random() * (TAKES - 1))) % TAKES;
    const buf = clips[`warp-${out ? 'out' : 'in'}-${lastTake + 1}`];
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.94 + Math.random() * 0.12;
    const g = ctx.createGain();
    g.gain.value = 0.5 + Math.random() * 0.15;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan)) * 0.7;
    src.connect(g);
    g.connect(p);
    p.connect(master);
    src.start();
    lastWarp = ctx.currentTime;
  }

  return { setEnabled, setDucked, warp, get enabled() { return enabled; } };
}
