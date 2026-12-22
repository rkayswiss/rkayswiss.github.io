// Content for the Reat's Video Studio hangar. Images live in ./studio/img and load only when a room opens.
// Reels (vertical MP4 with sound plus a .webp poster of the same name) live in ./studio/reels.
// Facts come from the studio's README, CHANGELOG and commit history. No dashes as punctuation in the copy.

import RELEASES from './releases.json';

// Written by tools/sync-releases.mjs, newest first
const NOW = RELEASES[0];

// What each picture shows, for people who cannot see it. Captions say why it is there, this says what is in it.
export const IMG_ALT = {
  'audio-to-video': 'Audio to video form with the waveform of a song, one loop marked in orange, the button Detect loopable areas and a text field for the prompt',
  'four-takes': 'Compare view with four versions of the same sketched man in a leather jacket, each in a different dance pose',
  editor: 'Video editor with a preview of a sketched dancing man, clip settings on the right and a timeline with a title, three clips and their sound below',
  curves: 'Curve editor with a smooth orange volume curve running through five keyframes',
  'video-detail': 'Detail page of a generated video with a player, buttons to keep, reject or continue it and the upscaling sizes',
  pose: 'Cartoon man in a green hoodie waving with one raised arm on a rainy station platform between two trains',
  installer: 'Welcome page of the installer with eight setup steps on the left and a choice between guided and expert mode',
  'timeline-menu': 'Editor timeline with the context menu of a clip open, showing split, copy, curves and transition',
  library: 'Media library with filters at the top and three generated videos as cards, each with its prompt',
  loops: 'Video editor playing a marked range of the timeline as a loop, with a cartoon man under an umbrella in the preview',
};

export const WHAT_IS = {
  code: 'BAY 01 // BRIEFING',
  title: "What is Reat's Video Studio?",
  sub: 'A local studio for AI video and images, built on ComfyUI and LTX 2.3',
  lead:
    'Reat\'s Video Studio is a web app that runs entirely on your own computer: no account, no cloud, no upload. ' +
    'It should let anyone make truly custom videos for their own music, as flexible as possible, instead of relying on ' +
    'music video generators where everyone gets the same building blocks.',
  sections: [
    {
      h: 'Video Studio',
      p: 'Text to video, image to video, first and last frame, continuing a clip, audio to video and upscaling. ' +
        'In audio to video the studio finds loopable parts of a song on its beat grid, so a clip can be cut to the music before it is even generated.',
      img: 'audio-to-video', cap: 'Audio to video: pick a song, let the detector find loops on the beat grid, generate.',
    },
    {
      h: 'Takes and comparing',
      p: 'Every generation lands as a take. Takes can be kept or rejected, compared side by side in a grid and continued from their last frame.',
      img: 'four-takes', cap: 'Four takes of the same prompt in the compare view.',
    },
    {
      h: 'Editor',
      p: 'A timeline editor with video and audio tracks, titles, transitions, markers and a curve editor with bezier handles. ' +
        'A beat grid follows live recordings including tempo changes, so cuts snap to bars and beats. Finished edits export to MP4.',
      img: 'editor', cap: 'The editor with a title, three clips, transitions and the beat markers.',
      reels: [
        { id: 'editor-audio-sync', title: 'Generated to a song, zero manual syncing', dur: '0:14' },
        { id: 'editor-range-a2v', title: 'Mark a beat, generate the shot from its own sound', dur: '0:13' },
      ],
    },
    {
      h: 'Keyframes and curves',
      p: 'Opacity, scale and position can be animated per clip. The curve editor shapes the motion between keyframes.',
      img: 'curves', cap: 'The curve editor with bezier handles.',
      reels: [
        { id: 'editor-curves', title: 'Smooth bezier curves, right in the timeline', dur: '0:14' },
      ],
    },
    {
      h: 'Media library and origin',
      p: 'Every video, image and sound is kept with its origin: prompt, settings and the clips it was made from. ' +
        '"Made from" and "used in" cards link everything back, so any result can be traced and made again.',
      img: 'video-detail', cap: 'A video in the library with its settings, actions and SeedVR2 upscaling.',
    },
    {
      h: 'Pose control and Image Studio',
      p: 'A pose editor with presets, hands, several figures and keyframes. Videos can follow a pose or the motion of another video. ' +
        'The Image Studio makes and edits images with FLUX.2 Klein and adds face swap with face restoration.',
      img: 'pose', cap: 'An image made with pose control.',
      reels: [
        { id: 'pose-editor', title: 'One pose, two worlds: the pose editor', dur: '0:33' },
      ],
    },
    {
      h: 'Installer',
      p: 'A visual installer sets everything up in the browser: system check, Python environment, ComfyUI, models, output folder and ports. ' +
        'It finds models already on the disk, shows the source and license of every model and repairs broken environments. ' +
        'The studio runs on Windows and Linux, and in a Google Colab GPU runtime.',
      img: 'installer', cap: 'The installer welcome screen with the guided and the expert mode.',
    },
  ],
  specs: [
    ['STATUS', `Beta ${NOW.version}`],
    ['SYSTEM', 'Windows 10/11, Linux x86_64'],
    ['GPU', 'NVIDIA, 12 GB VRAM or more'],
    ['RAM', '32 GB, 64 GB recommended'],
    ['MODEL', 'LTX 2.3 via ComfyUI'],
    ['LIMIT', '1280x704 up to 16 s with 24 GB VRAM'],
    ['LICENSE', 'Apache 2.0'],
    ['SOURCE', 'Open on GitHub'],
  ],
};

// Bay 03: the repository and the current release. Plain links only, nothing is fetched in the browser.
const REPO_URL = 'https://github.com/trontronicent/reats-video-studio';
export const SOURCE = {
  repo: 'trontronicent/reats-video-studio',
  release: `v${NOW.version}`,
  url: REPO_URL,
  releaseUrl: `${REPO_URL}/releases/tag/v${NOW.version}`,
  latestUrl: `${REPO_URL}/releases/latest`,
  issueUrl: `${REPO_URL}/issues/new/choose`,
  downloads: [
    { os: 'Windows', file: `reats-video-studio-${NOW.version}.zip`, note: 'Unpack it and start install.bat.' },
    { os: 'Linux', file: `reats-video-studio-${NOW.version}.tar.gz`, note: 'Keeps the executable bit. Start ./install.sh.' },
  ],
  lead:
    'The studio is open source under the Apache 2.0 license. The code, the installer, the tests and the full history ' +
    'are on GitHub, and every release comes as a ZIP for Windows and a tar.gz for Linux.',
  sections: [
    {
      h: 'Install',
      p: 'Download the archive for your system, unpack it into a folder with enough space and start the installer. ' +
        'It opens a wizard in the browser that checks the system, sets up Python, ComfyUI and the models, and starts the studio. ' +
        'With Git, a clone works too and updates with git pull. The README has the requirements and a Google Colab notebook.',
    },
    {
      h: 'Report a bug',
      p: 'This is a beta, so things can still break. In the studio, Settings, Bug report & info, Save diagnostics writes a ZIP ' +
        'with logs, versions and system info, but no token, no prompts and no media. Open an issue with the bug report form and attach it.',
    },
  ],
  terminal: [
    '$ git clone github.com/trontronicent/',
    '      reats-video-studio',
    `# release v${NOW.version}, public beta`,
    `  reats-video-studio-${NOW.version}.zip`,
    `  reats-video-studio-${NOW.version}.tar.gz`,
    '$ install.bat        # Windows',
    '$ ./install.sh       # Linux',
    '# wizard opens in the browser',
    '  system check ........ ok',
    '  python venv ......... ok',
    '  comfyui + ltx 2.3 ... ok',
    '  studio on :8190 ..... ok',
    '$ git log --oneline --grep Release',
    ...[...RELEASES.map((r) => `  ${r.commit} Release ${r.version}`), '  8eb5ae0 Release 0.9.1', '  4535ae7 Release 0.9.0'].slice(0, 4),
    '# license: Apache 2.0',
    '',
  ],
};

// Newest first. A release without an entry here gets one from its release notes; write an entry with the version in
// its title to replace that one.
const WRITTEN = [
  {
    date: '2026-12-22', tag: 'BETA', title: 'The source bay opens: public beta 0.9.2',
    body: [
      'The repository is public now, and 0.9.2 is its first release: a ZIP for Windows and a tar.gz for Linux, built from the tagged commit without tests and tools, so unpacking it over an install never replaces your own files. Bay 03 in this hangar is open and links to both.',
      'Bug reports get a form of their own. It asks for the version, the system, GPU and RAM, the steps and the diagnostics ZIP from the settings page, which leaves out the token, prompts and media. Anything that breaks in the beta is welcome there.',
    ],
  },
  {
    date: '2026-12-17', tag: 'HOTFIX', title: '0.9.2: picture and sound in step',
    body: [
      'Continue with audio started its sound one frame after the start image and picked up at the end of the untrimmed library video, which left a gap on the timeline. Now it starts from the last frame the clip really shows, its sound starts at exactly that picture, and the result lands right after the clip without a repeated frame.',
      'Every take of a range or continuation now goes onto the timeline, further takes on tracks of their own, so they can be compared in place. The player follows the sound you actually hear, output latency included, and steers the video by the frames really shown, so the picture stays within about a frame of the music. The beat grid metronome follows along.',
    ],
  },
  {
    date: '2026-12-15', tag: 'RELEASE', title: '0.9.1: Colab, headless profiles and UI fixes',
    body: [
      'The installer now exports a profile token on its completion screen. The token holds no secrets and repeats the same setup headlessly, which made a Google Colab notebook possible: install and run the studio in a Colab GPU runtime, with an L4, A100 or G4 and high RAM for LTX 2.3.',
      'Smaller things: queue badges show what a job is made from (for example video from image plus pose), the lineage strip opens saved poses straight in the pose editor, and out of memory hints now tell video and image jobs apart.',
    ],
  },
  {
    date: '2026-12-14', tag: 'PLATFORM', title: 'The studio runs on Linux',
    body: [
      'A small platform module keeps the Windows behaviour as it was and covers venv layout, process groups, signals, mount points and the GPU query under WSL. install.sh does what install.bat does: it fetches its own Python when needed and never uses sudo.',
      'Tested on Ubuntu 24.04 under WSL2, first without a GPU and then on a GPU with 24 GB VRAM: fresh install, venv repair to CUDA PyTorch, LTX 2.3 videos with sound, the editor export and the full test suite. A few fixes found on the way help on Windows too, for example large packages no longer restart from zero on a slow line.',
    ],
  },
  {
    date: '2026-12-13', tag: 'BETA', title: '0.8.5: manual, diagnostics and browser tests',
    body: [
      'An in app manual in German and English (F1), a diagnostics export and a UI state that survives a browser change. The Limit Tester feeds its measured failures into the size advisor, which only ever gets more cautious.',
      'A new browser suite starts its own throwaway copy of the studio with tiny test media, opens every tab in both languages at three window sizes and looks for raw translation keys, controls that stick out of the window and icon buttons without a label.',
    ],
  },
  {
    date: '2026-12-06', tag: 'HARDENING', title: 'Settings page, studio trash and a safer server',
    body: [
      'A settings page with cleanup rules for unused uploads, history, editor proxies and a new studio trash. A rule change that would delete files lists them first and moves them into the trash, where they can be restored.',
      'The server only answers its own pages, .env changes are shown with their consequences before anything is written, and the HuggingFace token never reaches the page.',
    ],
  },
  {
    date: '2026-12-05', tag: 'EDITOR', title: 'Beat grid, tiles and origin links',
    img: 'timeline-menu',
    body: [
      'The beat grid follows live recordings, tempo changes and drift included. The ruler counts bars and beats, snapping goes from whole bars down to sixteenths and triplets, and the grid editor offers tap tempo, meter, downbeat and a metronome.',
      'Several clips can share one picture as tiles with animated crop and rotation. Video details list every keyframe, image, pose and sound, and link everything back to its origin.',
    ],
  },
  {
    date: '2026-12-04', tag: 'FEATURE', title: 'Pose control for videos and images',
    img: 'pose',
    body: [
      'A pose editor with presets, hands, several figures, keyframes and tracing. It reads pose pictures and OpenPose JSON and finds poses in photos.',
      'Videos follow a pose, a pose picture or the motion of another video through the LTX 2.3 union control LoRA. With the Head switch in audio to video, face and lips follow the sound while the arms follow the pose. For images the skeleton goes to FLUX.2 Klein as an extra reference.',
    ],
  },
  {
    date: '2026-12-03', tag: 'FEATURE', title: 'A video editor and a visual installer',
    img: 'editor',
    body: [
      'The editor arrived with video and audio tracks, titles, transitions, markers, gapless loop playback and a curve editor. Pick a range on the timeline and the studio generates a clip from its own sound, then puts it back in place.',
      'On the same day install.bat learned to set up its own small Python and open a wizard in the browser. It only ever replaces real venvs and restores the old one if something fails.',
    ],
  },
  {
    date: '2026-12-01', tag: 'LIBRARY', title: 'Audio joins the media library',
    img: 'library',
    body: [
      'Audio gets its own store next to videos and images, so cleaning up drafts never touches it. Files are deduplicated, waveforms are cached, sound can be pulled out of a video, loops can be saved and the BPM is analysed.',
    ],
  },
  {
    date: '2026-11-30', tag: 'START', title: 'Starting point: loops for audio to video',
    img: 'loops',
    body: [
      'The first day. Besides the base of the studio, a detector that looks for loopable parts of a song on its beat grid and lists them. Click one to use it, and set how long a loop may be at most.',
    ],
  },
];
const written = (v) => WRITTEN.some((e) => e.title.split(/[^\d.]+/).some((w) => w.replace(/\.$/, '') === v));
export const DEVLOG = [
  ...RELEASES.filter((r) => !written(r.version)).map((r) => ({ date: r.date, tag: 'RELEASE', title: r.title, body: r.body })),
  ...WRITTEN,
].sort((a, b) => b.date.localeCompare(a.date));       // the same day keeps this order

// What the two holo screens in Bay 01 cycle through: every screenshot once, then every reel
export const HOLO_SHOTS = (() => {
  const seen = new Set();
  const out = [];
  const add = (img, cap) => { if (img && !seen.has(img)) { seen.add(img); out.push({ img, cap }); } };
  for (const s of WHAT_IS.sections) add(s.img, s.cap);
  for (const e of DEVLOG) add(e.img, e.title);
  return out;
})();
export const HOLO_REELS = WHAT_IS.sections.flatMap((s) => s.reels || []);
