import { HOLO_LINES, NOVA_LINES, holoText } from './holo-lines.js';
import { EGGS } from './eggs.js';

// The hologram on the bridge says one of its lines when clicked: the recorded
// voice (studio/hologram/voice, made by tools/holo-voice.mjs) plus a caption.
// A click is the request to hear it, like accepting the welcome call, so the
// voice plays with sound; if the browser refuses, the caption still carries it.

export function createHoloTalk({ onSpeaking }) {
  const cap = document.getElementById('holo-caption');
  const capText = cap.querySelector('.holo-caption-text');
  let audio = null;
  let last = null;
  let bag = [];
  let hideTimer = 0;
  let speaking = false;

  function set(on) {
    if (speaking === on) return;
    speaking = on;
    onSpeaking(on);
  }

  function hideCaption(delay) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => cap.classList.remove('on'), delay);
  }

  function stop() {
    if (audio) { audio.pause(); audio = null; }
    set(false);
    hideCaption(0);
  }

  function speak() {
    stop();
    if (!bag.length) {
      bag = HOLO_LINES.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[k]] = [bag[k], bag[i]];
      }
      // a newcomer hears a tip first; later rounds only avoid saying the same line twice in a row
      const ok = last ? (l) => l !== last : (l) => l.tip;
      const first = bag.findIndex(ok);
      bag.unshift(bag.splice(first, 1)[0]);
    }
    last = bag.shift();
    say(last);
  }

  // The voice runs through an audio context of its own: once a click has woken it, it may
  // speak at any later moment, also a minute after the supernova button. If that does not
  // work here, a plain audio element takes over.
  const clip = (line) => `./studio/hologram/voice/${line.id}.mp3`;
  const clips = new Map();
  let ctx = null;
  let desk = null; // where a voice goes in
  let hall = null; // how much of the big empty room is heard
  function wake() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      // speak even when a phone is set to silent, like any video would
      if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch { /* not allowed here */ }
      ctx = new AC();
      desk = ctx.createGain();
      desk.gain.value = 1.0;
      const cut = ctx.createBiquadFilter();
      cut.type = 'highpass';
      cut.frequency.value = 90;
      const clear = ctx.createBiquadFilter();
      clear.type = 'peaking';
      clear.frequency.value = 3200;
      clear.Q.value = 0.8;
      clear.gain.value = 1.5;
      const even = ctx.createDynamicsCompressor();
      even.threshold.value = -16;
      even.ratio.value = 2.5;
      even.attack.value = 0.004;
      even.release.value = 0.16;
      // the compressor lifts what it holds back, this keeps the peaks below full scale
      const trim = ctx.createGain();
      trim.gain.value = 0.95;
      desk.connect(cut); cut.connect(clear); clear.connect(even); even.connect(trim); trim.connect(ctx.destination);
      const n = Math.floor(ctx.sampleRate * 2.6);
      const ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        let soft = 0;
        for (let i = 0; i < n; i++) {
          const k = i / n;
          soft += ((Math.random() * 2 - 1) - soft) * (0.6 - 0.5 * k);
          d[i] = soft * Math.pow(1 - k, 3) * Math.min(1, i / (ctx.sampleRate * 0.02));
        }
      }
      const room = ctx.createConvolver();
      room.buffer = ir;
      hall = ctx.createGain();
      hall.gain.value = 0;
      trim.connect(hall); hall.connect(room); room.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function load(line) {
    if (!clips.has(line.id)) {
      const p = fetch(clip(line)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((data) => new Promise((ok, no) => { ctx.decodeAudioData(data, ok, no); }));
      p.catch(() => clips.delete(line.id));
      clips.set(line.id, p);
    }
    return clips.get(line.id);
  }
  // called inside the click on the supernova button
  function prime() {
    wake();
    if (ctx) for (const line of NOVA_LINES) load(line).catch(() => {});
  }

  // onDone fires once the line is over, also when the sound was refused or missing
  function say(line, onDone) {
    stop();
    capText.textContent = holoText(line, EGGS.length);
    cap.classList.add('on');
    clearTimeout(hideTimer);
    const me = { pause() {} };
    audio = me;
    set(true);
    const done = () => {
      if (audio !== me) return;
      audio = null;
      set(false);
      hideCaption(onDone ? 500 : 1600);
      if (onDone) onDone();
    };
    const read = Math.max(3200, line.text.length * 58);
    const plain = () => {
      if (audio !== me) return;
      const a = new Audio(clip(line));
      me.pause = () => { a.onended = null; a.onerror = null; a.pause(); };
      a.onended = done;
      a.play().catch(() => setTimeout(done, read));
    };
    wake();
    if (!ctx) { plain(); return; }
    const late = new Promise((_, no) => { setTimeout(() => no(new Error('late')), 2500); });
    Promise.race([load(line), late]).then((buf) => {
      if (audio !== me) return;
      if (ctx.state !== 'running') { plain(); return; }
      hall.gain.value = onDone ? 0.22 : 0.05;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(desk);
      src.onended = done;
      me.pause = () => { src.onended = null; src.stop(); };
      src.start();
    }).catch(plain);
  }

  return { speak, say, prime, stop, get speaking() { return speaking; } };
}
