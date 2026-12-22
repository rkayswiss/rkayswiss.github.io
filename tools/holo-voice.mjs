// Records the hologram's lines in the welcome voice: node tools/holo-voice.mjs [id ...]
// Needs uv (uvx runs edge-tts in its own throwaway environment) and ffmpeg on PATH.
// Writes studio/hologram/voice/<id>.mp3 and voice.json, which remembers the easter egg
// count each clip was spoken with, so the build can warn when it is out of date.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'studio', 'hologram', 'voice');
const VOICE = 'en-US-AndrewNeural';
const RATE = '-6%';

const r = await esbuild.build({
  stdin: { contents: "export { HOLO_LINES, NOVA_LINES, holoText } from './src/holo-lines.js'; export { EGGS } from './src/eggs.js';", resolveDir: root },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
});
const { HOLO_LINES, NOVA_LINES, holoText, EGGS } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));

const only = process.argv.slice(2);
const manifestPath = path.join(outDir, 'voice.json');
fs.mkdirSync(outDir, { recursive: true });
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'holo-voice-'));

for (const line of [...HOLO_LINES, ...NOVA_LINES]) {
  if (only.length && !only.includes(line.id)) continue;
  const spoken = holoText(line, EGGS.length, true);
  const raw = path.join(tmp, line.id + '.mp3');
  // the speech service drops a request now and then, so try a few times
  for (let tries = 1; ; tries++) {
    try {
      execFileSync('uvx', ['--from', 'edge-tts', 'edge-tts', '--voice', VOICE, `--rate=${RATE}`, '--text', spoken, '--write-media', raw], { stdio: 'pipe' });
      break;
    } catch (e) {
      if (tries >= 4) throw e;
      await new Promise((res) => setTimeout(res, 3000));
    }
  }
  // trim the silence at both ends, then a short lead in and tail so the hologram can flicker on and off
  const out = path.join(outDir, line.id + '.mp3');
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse';
  const wav = raw.replace(/\.mp3$/, '.wav');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw,
    '-af', `aresample=48000,aformat=channel_layouts=mono,${trim},adelay=250,apad=pad_dur=0.4`, wav]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '96k', out]);
  const secs = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim());
  manifest[line.id] = { text: line.text, spoken, seconds: Math.round(secs * 100) / 100,
    ...(line.text.includes('{eggs}') ? { eggs: EGGS.length } : {}) };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${line.id}: ${secs.toFixed(2)} s  "${spoken}"`);
}
fs.rmSync(tmp, { recursive: true, force: true });
