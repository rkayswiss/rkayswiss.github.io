import { HOLO_LINES, holoText } from './holo-lines.js';
import { EGGS } from './eggs.js';

// The hologram on the bridge says one of its lines when clicked: the recorded
// voice (studio/hologram/voice, made by tools/holo-voice.mjs) plus a caption.
// A click is the request to hear it, like accepting the welcome call, so the
// voice plays with sound; if the browser refuses, the caption still carries it.

export function createHoloTalk({ onSpeaking }) {
  const cap = document.getElementById('holo-caption');
  const capText = cap.querySelector('.holo-caption-text');
  let audio = null;
  let last = -1;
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
    if (audio) { audio.pause(); audio.onended = null; audio = null; }
    set(false);
    hideCaption(0);
  }

  function speak() {
    stop();
    let i = Math.floor(Math.random() * HOLO_LINES.length);
    if (i === last) i = (i + 1 + Math.floor(Math.random() * (HOLO_LINES.length - 1))) % HOLO_LINES.length;
    last = i;
    const line = HOLO_LINES[i];
    capText.textContent = holoText(line, EGGS.length);
    cap.classList.add('on');
    clearTimeout(hideTimer);
    const a = new Audio(`./studio/hologram/voice/${line.id}.mp3`);
    audio = a;
    set(true);
    const done = () => {
      if (audio !== a) return;
      audio = null;
      set(false);
      hideCaption(1600);
    };
    a.onended = done;
    a.onerror = () => setTimeout(done, 3200);
    a.play().catch(() => setTimeout(done, 3600));
  }

  return { speak, stop, get speaking() { return speaking; } };
}
