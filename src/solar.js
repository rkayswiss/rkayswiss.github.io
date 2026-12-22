import * as THREE from 'three';
import { GLSL_COMMON, GLSL_EXTRA } from './glsl.js';
import { SUN_DIR } from './space.js';
import { makeGlowSprite } from './station.js';
import { createSatelliteKit } from './satellite.js';

// Key light for the solar map: from the sun's side but swung toward the viewer,
// so the planets read three-quarter lit instead of as thin crescents
const KEY_DIR = new THREE.Vector3(0.53, 0.47, 0.73).normalize();

// type: 0 circuit world, 1 gas giant, 2 ringed ice giant pulsing at 124 BPM, 3 ocean world with lights
export const ABOUT_CHAPTERS = [
  {
    id: 'software',
    code: 'PLANET 01 // ORIGIN',
    title: 'Software Engineer',
    short: 'Software',
    subtitle: '.NET, Windows & Automation',
    body: 'Where it all started: years of building production software on the Microsoft stack. C# and .NET services, Windows systems and automation, MSSQL databases, Selenium driven automation, and the infrastructure behind big data platforms. Software that had to run every single day, quietly and reliably.',
    details: [
      'It started in upper secondary school with QBasic: numbered lines, GOTO jumps and the thrill of making a machine do exactly what I told it. From there I moved on to VBA under Windows, and at the same time I taught myself HTML in an internet café, one page at a time.',
      { h: 'FREELANCE, BY CHOICE' },
      'Most of my career I worked as a freelancer, usually under NDAs, so the details stay where they belong. Clients ranged from internet service providers to the adult entertainment industry, mostly on the Microsoft stack: C# and .NET services, Windows systems, MSSQL databases and a lot of automation.',
      { h: 'THE BIGGEST MACHINE I BUILT' },
      'The project I am proudest of was a distributed data collection infrastructure, controlled from one central point, with a database that grew to several hundred gigabytes. Browser automation that behaved like a real person, API queries, schedulers and workers spread across many machines, all of it built to run every single day, quietly and reliably.',
      { h: 'WHAT STAYED' },
      'If those years taught me one thing, it is this: the freedom to turn a project down is worth more than any salary.',
    ],
    tags: ['C# / .NET', 'Windows', 'Automation', 'MSSQL', 'Selenium', 'Big Data'],
    color: '#5ce1ff',
    pos: new THREE.Vector3(10.5, 11.5, -52.0),
    radius: 2.4,
    type: 0,
    palette: { a: [0.03, 0.10, 0.20], b: [0.20, 0.42, 0.58], atmo: [0.35, 0.85, 1.0], ring: true },
  },
  {
    id: 'ml',
    code: 'PLANET 02 // LEARNING',
    title: 'Machine Learning Engineer',
    short: 'Machine Learning',
    subtitle: 'Models, Data & Local AI',
    body: 'The next orbit: machine learning. Building the data pipelines models depend on, training them and getting them into real use, and running modern AI locally on my own hardware.',
    details: [
      'Machine learning found me through that same data infrastructure. To make sense of all the collected data I used k-means clustering for the first time, and around the same time I was fighting with how Spotify classified me as an artist. Wanting to understand what those systems actually see pulled me in.',
      'I taught myself the field, and around the age of forty I added the certifications on top.',
      { h: 'WHAT I TRAIN AND BUILD' },
      'Professionally I fine tuned earlier Gemma models. Privately I build my own Stable Diffusion checkpoints and merges, fine tune small language models, and keep a growing set of tools around them: Reat\'s Music Studio for generative music, Reat\'s Video Studio for music videos, a local wiki that indexes every project on my machine so agents get exactly the context they need, and a quantized KV cache port for llama.cpp so long contexts fit into 24 GB of VRAM.',
      { h: 'WHY LOCAL' },
      'Running AI on my own hardware means pushing it as far as it will go, with no one else\'s rules and no one else\'s limits. Every sampler setting, every cache format, every scheduler is mine to change until it works the way I want.',
      { h: 'HOW I WORK WITH AGENTS' },
      'I do not treat agents as an autopilot I blindly trust. I work with them like a conductor with an orchestra: they play, I decide what runs, when and on which hardware.',
      'No bloat: instead of heavy frameworks I build lean discovery layers, small llms.txt files and search indexes, so an agent gets precisely the context it needs and not a token more.',
      'Intuition first, then evidence: a pattern or a late night idea becomes a quick prototype, and then I chase it through my own benchmarks and stress tests until it is verified and stable.',
      'No hype, only substance. Models are raw tools, sometimes a sparring partner. The real finish comes from the architecture and the interfaces built around them.',
    ],
    tags: ['Machine Learning', 'Model Training', 'Data Pipelines', 'Local AI', 'Stable Diffusion', 'LLM Fine Tuning', 'Agentic Engineering'],
    color: '#ffb35c',
    pos: new THREE.Vector3(26.5, 6.2, -58.0),
    radius: 2.8,
    type: 1,
    palette: { a: [0.30, 0.14, 0.05], b: [0.92, 0.62, 0.30], atmo: [1.0, 0.68, 0.30], ring: false },
  },
  {
    id: 'music',
    code: 'PLANET 03 // SOUND',
    title: 'Former DJ & Producer',
    short: 'DJ & Producer',
    subtitle: 'A Previous Life in Music',
    body: 'For years I also lived a second life in music, as a DJ and producer of electronic tracks. Reading a room, building tension and letting it drop never really left me. It still shapes how I think about timing, rhythm and atmosphere in everything I make.',
    details: [
      'From 1999 to around 2004 I was behind the decks, playing trance and above all hard trance, and later moved on to tech house. Reading a room, building tension and letting it drop never really left me.',
      { h: 'IN THE STUDIO' },
      'My first releases came out in 2013, in house music, and over the years I produced tech house, techno, house, EDM and dance pop, as Reat Kay and on my own label, TronTronic Entertainment.',
      'There were moments I still treasure: a track on a Hotfingers Records compilation, and airplay from UMEK in his show Behind the Iron Curtain.',
      { h: 'WHY I STOPPED' },
      'There were also the other moments. A remix I made for a well known artist from Eastern Europe was signed for a worldwide release, then came out in only three countries with no promotion at all. The music business kept getting worse, my experiences with labels were bad with one single exception, and I no longer had the strength to keep my own label going.',
      { h: 'WHAT REMAINS' },
      'Today I no longer have a studio. But AI for music fascinates me, even if it is still far too imprecise. Reat\'s Music Studio is where that old life and this new one meet, and A Little Weight is one of the songs that came out of it.',
    ],
    tags: ['DJ', 'Hard Trance', 'Tech House', 'Techno', 'Music Production', 'TronTronic Entertainment'],
    color: '#c58cff',
    pos: new THREE.Vector3(12.5, -2.8, -50.0),
    radius: 3.0,
    type: 2,
    palette: { a: [0.10, 0.06, 0.26], b: [0.48, 0.34, 0.86], atmo: [0.72, 0.52, 1.0], ring: true },
  },
  {
    id: 'legacy',
    code: 'PLANET 04 // LEGACY',
    title: 'Why I Build',
    short: 'Why I Build',
    subtitle: 'Tools Worth Leaving Behind',
    body: 'I am seriously ill, and I honestly do not know what I am supposed to leave behind. So I started building the tools I always wished I had, in the hope that they will be useful to someone, and that through them, somebody will remember me.',
    details: [
      'I am seriously ill, and I honestly do not know what I am supposed to leave behind. So I started building the tools I always wished I had, in the hope that they will be useful to someone, and that through them, somebody will remember me.',
      { h: 'REAT\'S VIDEO STUDIO' },
      'The one closest to my heart is Reat\'s Video Studio. It should let anyone make truly custom, simple videos for their own music, as flexible as possible, without having to rely on music video generators where everyone gets the same building blocks.',
      { h: 'IF YOU FOUND SOMETHING HERE' },
      'I hope someone finds joy in something I built.',
    ],
    tags: ['Tools I Wished I Had', 'For Whoever Needs Them'],
    color: '#ffd27a',
    pos: new THREE.Vector3(27.0, -9.8, -56.0),
    radius: 2.3,
    type: 3,
    palette: { a: [0.02, 0.07, 0.12], b: [0.10, 0.20, 0.14], atmo: [0.55, 0.80, 1.0], ring: false },
  },
  {
    id: 'core',
    code: 'PLANET 05 // CORE',
    title: 'The Tinkerer Idealist',
    short: 'Personality',
    subtitle: 'My Operating System',
    body: 'At first glance I look like a walking contradiction. Depending on where you meet me, you meet a completely different person, and none of these versions is an act. They are all parts of the same engine.',
    details: [
      'At first glance I look like a walking contradiction. Depending on where you meet me, you meet a completely different person, and the interesting part is that none of these versions is an act. They are all parts of the same engine.',
      { h: 'MY CORE: THE INNER COMPASS (INFP)' },
      'Deep down I am an idealist looking for things that ring true. Before I start a project, write a track or touch a single line of code, it has to feel honest and right to me. Hype, trends and "that is just how it is done" leave me cold. The moment something goes against my own compass, whether it is soulless AI sameness or needlessly bloated software, I lose interest instantly.',
      'I recharge in silence: alone in front of the screen, in deep focus sprints in the middle of the night, while the world outside is asleep.',
      { h: 'MY SURFACE: THE IDEA FIREHOSE (ENFP)' },
      'Once a topic grabs me, my head shifts into overdrive. I build wild bridges between worlds that have nothing to do with each other: from an article about fractal engines to a new software feature, from beat synced pixel art to my own AI studios.',
      'With other people I am warm, easily excited and have a dry sense of humour. When a friend proudly shows me something, I see the person and their passion first, not the bug in the system. That is why many take me for a classic extrovert, even though I need my quiet again afterwards.',
      { h: 'MY TOOLBOX: THE RELENTLESS SYSTEMS ENGINEER (ENTP VIBE)' },
      'As soon as the creative vision stands, I switch modes completely. Where other idealists get stuck in daydreams, I reach for the wrench. I hate black boxes and bloated ballast. I want to understand how the engine really runs under the hood, whether that means memory management in C++, my own AI schedulers, audio engineering or tuning hardware.',
      'I do not rely on promises. I chase my own ideas through benchmarks and chaos tests until they are verified and stable. Control over my tools is not a need for control. It is creative freedom.',
      { h: 'WHAT IT ADDS UP TO' },
      'I am not an either or. I am the artist who carves the brushes before painting. Empathetic with people, uncompromising about the work, playful in thought and surgically precise in execution.',
      'Anyone who tries to put me in a single box usually misses exactly the half that makes the whole thing run. That is why this world has two faces, one quiet and dark, one restless and glowing, held together by the seam where they meet.',
    ],
    tags: ['INFP Core', 'ENFP Surface', 'ENTP Toolbox', 'Night Owl', 'Dry Humour'],
    color: '#ff7f8e',
    pos: new THREE.Vector3(50.0, -5.5, -62.0),
    radius: 2.5,
    type: 4,
    palette: { a: [0.02, 0.04, 0.10], b: [0.10, 0.16, 0.32], atmo: [0.70, 0.40, 0.50], ring: false },
  },
];

const BPM = 124;

const VERT = /* glsl */`
  varying vec3 vWorldPos;
  varying vec3 vWorldNorm;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNorm = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export function makeSubPlanetMaterial(ch, idx) {
  const pal = ch.palette;
  return new THREE.ShaderMaterial({
    // Fades in and out with the map instead of popping into view
    transparent: true,
    uniforms: {
      uVis:    { value: 1 },
      uTime:   { value: 0 },
      uSunDir: { value: KEY_DIR.clone() },
      uColA:   { value: new THREE.Color(...pal.a) },
      uColB:   { value: new THREE.Color(...pal.b) },
      uAtmo:   { value: new THREE.Color(...pal.atmo) },
      uHover:  { value: 0 },
      uType:   { value: ch.type },
      uSeed:   { value: idx * 17.31 },
      uBeat:   { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uColA;
      uniform vec3 uColB;
      uniform vec3 uAtmo;
      uniform float uHover;
      uniform float uType;
      uniform float uSeed;
      uniform float uBeat;
      uniform float uVis;
      ${GLSL_COMMON}
      ${GLSL_EXTRA}

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float ndl = dot(N, L);
        float ndv = max(dot(N, V), 0.0);
        float fres = pow(1.0 - ndv, 3.0);
        float day = smoothstep(-0.12, 0.30, ndl);
        float night = 1.0 - smoothstep(-0.10, 0.12, ndl);

        float rot = uTime * (uType == 1.0 ? 0.035 : 0.05);
        mat2 rM = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec3 p = vLocalPos;
        p.xz = rM * p.xz;
        vec3 ps = p + uSeed;

        vec3 albedo;
        vec3 emit = vec3(0.0);
        float specMask = 0.0;

        if (uType < 0.5) {
          // Circuit world: frozen cyan crust, glowing data traces on the night side
          float terr = fbm3(ps * 3.0);
          float rid = ridged3(ps * 6.0);
          albedo = mix(uColA, uColB, smoothstep(0.35, 0.75, terr));
          albedo = mix(albedo, vec3(0.70, 0.82, 0.90), smoothstep(0.55, 0.8, rid) * 0.5);
          vec3 g = ps * 26.0;
          vec3 gf = abs(fract(g) - 0.5);
          float px = length(fwidth(g));
          float lineX = smoothstep(px * 1.2, 0.0, gf.x);
          float lineZ = smoothstep(px * 1.2, 0.0, gf.z);
          float lineY = smoothstep(px * 1.2, 0.0, gf.y);
          vec3 cell = floor(g);
          float onA = step(0.62, hash13(cell));
          float onB = step(0.62, hash13(cell + 3.1));
          float traces = max(lineX * onA, lineZ * onB) + lineY * step(0.85, hash13(cell + 7.7));
          float nodes = lightDots(ps, 26.0, 0.35, 2.0);
          float pulse = 0.6 + 0.4 * sin(uTime * 1.5 + hash13(cell) * 6.28);
          float region = smoothstep(0.45, 0.65, terr);
          emit = vec3(0.30, 0.85, 1.0) * (traces * 0.45 + nodes * 2.5) * pulse * region * (0.15 + 0.85 * night);
          specMask = 0.6;
        } else if (uType < 1.5) {
          // Gas giant: warped latitude bands and a long-lived storm
          float lat = p.y;
          float warp = fbm3(vec3(p.x * 2.0, lat * 8.0, p.z * 2.0) + uTime * 0.01);
          float bands = sin(lat * 22.0 + warp * 4.0) * 0.5 + 0.5;
          float fine = fbm3lo(vec3(p.x * 6.0, lat * 40.0, p.z * 6.0) + warp);
          albedo = mix(uColA, uColB, smoothstep(0.15, 0.85, bands * 0.75 + fine * 0.35));
          albedo = mix(albedo, vec3(0.95, 0.88, 0.76), smoothstep(0.80, 0.95, bands) * 0.45);
          // storm
          vec3 sc = normalize(vec3(0.75, -0.32, 0.58));
          float sd = length(p - sc);
          float ang = atan(p.y - sc.y, p.x - sc.x) + sd * 26.0;
          float swirl = smoothstep(0.24, 0.0, sd) * (0.6 + 0.4 * sin(ang * 3.0 + fine * 4.0));
          albedo = mix(albedo, vec3(0.80, 0.30, 0.12), swirl * 0.85);
          albedo = mix(albedo, vec3(1.0, 0.92, 0.80), smoothstep(0.05, 0.0, sd) * 0.6);
        } else if (uType < 2.5) {
          // Ice giant: soft violet layers with a faint pulse on the beat
          float lat = p.y;
          float w = fbm3(ps * 2.5);
          float layers = sin(lat * 10.0 + w * 2.5) * 0.5 + 0.5;
          albedo = mix(uColA, uColB, smoothstep(0.2, 0.9, layers * 0.6 + w * 0.5));
          albedo = mix(albedo, vec3(0.85, 0.80, 1.0), smoothstep(0.75, 0.95, w) * 0.35);
          float eq = exp(-lat * lat * 60.0);
          emit = vec3(0.85, 0.45, 1.0) * eq * uBeat * 0.35 * (0.3 + 0.7 * night);
        } else if (uType < 3.5) {
          // Ocean world: small continents and warm lights left on in the dark
          float cont = fbm3(ps * 2.4 + fbm3lo(ps * 3.0) * 1.2);
          float land = smoothstep(0.52, 0.56, cont);
          float lat = abs(p.y);
          vec3 ocean = mix(vec3(0.010, 0.040, 0.090), vec3(0.03, 0.12, 0.18), smoothstep(0.40, 0.52, cont));
          vec3 ground = mix(vec3(0.06, 0.10, 0.05), vec3(0.20, 0.16, 0.10), smoothstep(0.56, 0.75, cont));
          albedo = mix(ocean, ground, land);
          albedo = mix(albedo, vec3(0.75, 0.80, 0.85), smoothstep(0.78, 0.86, lat));
          float clouds = smoothstep(0.52, 0.78, fbm3(ps * 5.0 + vec3(uTime * 0.01, 0.0, 0.0)));
          albedo = mix(albedo, vec3(0.85, 0.88, 0.92), clouds * 0.75);
          float pop = land * smoothstep(0.45, 0.7, fbm3lo(ps * 8.0));
          float lights = lightDots(ps, 120.0, pop * 0.8, 4.0) * 2.0 + lightDots(ps, 300.0, pop * 0.6, 8.0);
          emit = vec3(1.0, 0.74, 0.40) * lights * 6.0 * night * (1.0 - clouds * 0.7);
          specMask = (1.0 - land) * (1.0 - clouds);
        }

        if (uType > 3.5) {
          // Two faced world: a quiet night hemisphere and a restless machined one,
          // joined by a glowing seam where the engine shows through
          vec3 axis = normalize(vec3(0.82, 0.22, 0.52));
          float side = dot(p, axis) + (fbm3(ps * 3.2) - 0.5) * 0.38;
          float restless = smoothstep(-0.035, 0.035, side);
          float w = fbm3(ps * 2.2);
          vec3 quiet = mix(uColA, uColB, smoothstep(0.30, 0.80, w));
          quiet = mix(quiet, vec3(0.30, 0.36, 0.55), smoothstep(0.72, 0.90, fbm3lo(ps * 7.0)) * 0.35);
          float pop = smoothstep(0.45, 0.72, fbm3lo(ps * 6.0));
          float qLights = lightDots(ps, 160.0, pop * 0.55, 6.0);
          float rid = ridged3(ps * 4.2);
          vec3 forge = mix(vec3(0.030, 0.026, 0.030), vec3(0.16, 0.12, 0.11), fbm3(ps * 7.0));
          vec3 g = ps * 15.0;
          vec3 gf = abs(fract(g) - 0.5);
          float px = length(fwidth(g));
          float plates = max(max(smoothstep(px * 1.4, 0.0, gf.x), smoothstep(px * 1.4, 0.0, gf.y)), smoothstep(px * 1.4, 0.0, gf.z));
          forge *= 1.0 - plates * 0.22;
          albedo = mix(quiet, forge, restless);
          vec3 hot = vec3(1.0, 0.40, 0.42);
          float fiss = smoothstep(0.66, 0.92, rid);
          float flick = 0.75 + 0.25 * sin(uTime * 1.3 + rid * 9.0);
          emit = hot * fiss * restless * (1.1 + 2.4 * night) * flick;
          emit += vec3(0.45, 0.75, 1.0) * qLights * 3.5 * night * (1.0 - restless);
          float seam = exp(-side * side * 1400.0);
          float seamCore = exp(-side * side * 6000.0);
          emit += (hot * seam * 1.6 + vec3(1.0, 0.85, 0.80) * seamCore * 1.4) * (1.0 + 0.8 * night) * (0.85 + 0.15 * sin(uTime * 2.0));
          specMask = (1.0 - restless) * 0.45;
        }

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 60.0) * 1.6 * specMask * day;
        spec = spec / (1.0 + spec / 2.0);

        vec3 col = albedo * (day * 1.55 + 0.015) + vec3(1.0, 0.85, 0.65) * spec + emit;
        // terminator warmth and atmospheric rim
        float tb = (ndl - 0.02) * 5.0;
        col += uAtmo * 0.10 * exp(-tb * tb) * (1.0 - fres);
        float limb = smoothstep(-0.35, 0.35, ndl);
        col += uAtmo * fres * (0.25 + 1.2 * limb + uHover * 0.9);

        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        if (lum > 14.0) col *= 14.0 / lum;
        gl_FragColor = vec4(col, uVis);
      }
    `,
  });
}

export function makeHaloMaterial(atmo) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: KEY_DIR.clone() },
      uAtmo:   { value: new THREE.Color(...atmo) },
      uBoost:  { value: 0 },
      uFade:   { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      uniform vec3 uSunDir;
      uniform vec3 uAtmo;
      uniform float uBoost;
      uniform float uFade;
      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float edge = clamp(-dot(N, V), 0.0, 1.0);
        float rim = pow(edge, 5.0);
        float sunSide = smoothstep(-0.4, 0.5, dot(-N, L));
        float fwd = pow(max(dot(-V, L), 0.0), 8.0);
        vec3 col = uAtmo * (0.25 + sunSide * 1.1 + uBoost * 0.8) + vec3(1.0, 0.75, 0.45) * fwd * 1.5;
        float a = rim * uFade;
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
}

export function makeRingMaterial(ch, idx) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSunDir:  { value: KEY_DIR.clone() },
      uCenter:  { value: new THREE.Vector3() },
      uRadius:  { value: ch.radius },
      uInner:   { value: 1.35 },
      uOuter:   { value: 2.25 },
      uColor:   { value: new THREE.Color(ch.color) },
      uSeed:    { value: idx * 3.7 + 1.0 },
      uBeat:    { value: 0 },
      uBeatAmt: { value: ch.type === 2 ? 1 : 0 },
      uFade:    { value: 1 },
      uPhase:   { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      uniform vec3 uSunDir;
      uniform vec3 uCenter;
      uniform float uRadius;
      uniform float uInner;
      uniform float uOuter;
      uniform vec3 uColor;
      uniform float uSeed;
      uniform float uBeat;
      uniform float uBeatAmt;
      uniform float uFade;
      uniform float uPhase;
      ${GLSL_COMMON}

      void main() {
        vec3 rel = vWorldPos - uCenter;
        float r = length(rel) / uRadius;
        float u = clamp((r - uInner) / (uOuter - uInner), 0.0, 1.0);
        // Ring structure: many thin ringlets plus a couple of clear gaps
        float ringlets = vnoise2(vec2(u * 90.0, uSeed)) * 0.6 + vnoise2(vec2(u * 23.0, uSeed + 4.0)) * 0.4;
        float dens = smoothstep(0.2, 0.75, ringlets);
        dens *= smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.85, u);
        float g1 = (u - 0.62) * 38.0;
        dens *= 1.0 - exp(-g1 * g1) * 0.95;
        float g2 = (u - 0.28) * 60.0;
        dens *= 1.0 - exp(-g2 * g2) * 0.7;

        // Planet shadow on the ring
        vec3 L = normalize(uSunDir);
        float b = dot(rel, L);
        float c = dot(rel, rel) - uRadius * uRadius;
        float disc = b * b - c;
        float shadow = (disc > 0.0 && b < 0.0) ? 0.12 : 1.0;

        vec3 V = normalize(cameraPosition - vWorldPos);
        float back = pow(max(dot(-V, L), 0.0), 4.0); // forward scattering through the ring
        vec3 base = mix(vec3(0.78, 0.74, 0.70), uColor, 0.55);
        vec3 col = base * (0.55 + 0.9 * abs(dot(vNormalW, L)) + back * 1.8) * shadow;

        // Beat wave travelling outward on the music planet
        float wv = (u - fract(uPhase)) * 9.0;
        float wave = exp(-wv * wv) * uBeatAmt;
        col += uColor * wave * (0.6 + uBeat * 1.4) * 1.6;

        float a = dens * 0.85 * uFade;
        gl_FragColor = vec4(col * 1.2, a);
      }
    `,
  });
}

export function createSolarSystem() {
  const root = new THREE.Group();
  root.visible = false;

  // Distant solar-system center along SUN_DIR (sun glow comes from backdrop shader)
  const sunCenter = SUN_DIR.clone().multiplyScalar(115);

  const planetMeshes = [];
  const planetItems = ABOUT_CHAPTERS.map((ch, idx) => {
    const pGroup = new THREE.Group();
    pGroup.position.copy(ch.pos);

    const mat = makeSubPlanetMaterial(ch, idx);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(ch.radius, 96, 64), mat);
    mesh.userData.chapterIndex = idx;
    mesh.rotation.z = 0.25 * (idx % 2 === 0 ? 1 : -1);
    pGroup.add(mesh);
    planetMeshes.push(mesh);

    const haloMat = makeHaloMaterial(ch.palette.atmo);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(ch.radius * 1.12, 64, 32), haloMat);
    pGroup.add(halo);

    let ringMat = null;
    if (ch.palette.ring) {
      ringMat = makeRingMaterial(ch, idx);
      ringMat.uniforms.uInner.value = ch.type === 2 ? 1.30 : 1.40;
      ringMat.uniforms.uOuter.value = ch.type === 2 ? 2.40 : 2.05;
      const rGeo = new THREE.RingGeometry(
        ch.radius * ringMat.uniforms.uInner.value,
        ch.radius * ringMat.uniforms.uOuter.value,
        160, 4
      );
      const ring = new THREE.Mesh(rGeo, ringMat);
      ring.rotation.set(1.22, 0.25 * (idx % 2 === 0 ? 1 : -1), 0.18);
      pGroup.add(ring);
    }

    // Selection reticle around each planet
    const selMat = new THREE.MeshBasicMaterial({
      color: ch.color,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(ch.radius * 1.24, ch.radius * 1.28, 96),
      selMat
    );
    pGroup.add(selRing);

    root.add(pGroup);

    // Tilted orbital ring passing exactly through this planet's position around sunCenter
    const vRad = new THREE.Vector3().subVectors(ch.pos, sunCenter);
    const distFromSun = vRad.length();
    const uAxis = vRad.clone().normalize();
    const eclipticNorm = new THREE.Vector3(-0.18, 0.94, 0.26).normalize();
    const wAxis = new THREE.Vector3().crossVectors(eclipticNorm, uAxis).normalize();
    const pts = [];
    const segs = 160;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      pts.push(
        new THREE.Vector3()
          .copy(sunCenter)
          .addScaledVector(uAxis, Math.cos(a) * distFromSun)
          .addScaledVector(wAxis, Math.sin(a) * distFromSun)
      );
    }
    const orbitCurve = new THREE.CatmullRomCurve3(pts, true);
    const orbitTube = new THREE.Mesh(
      new THREE.TubeGeometry(orbitCurve, 240, 0.035, 5, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(ch.color).lerp(new THREE.Color(0x5ce1ff), 0.6),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    root.add(orbitTube);

    return { ch, pGroup, mesh, mat, haloMat, ringMat, selRing, selMat, orbitTube };
  });

  // ---- Tool satellites orbiting the legacy planet ----
  const legacyItem = planetItems.find((it) => it.ch.id === 'legacy');
  const satRoot = new THREE.Group();
  legacyItem.pGroup.add(satRoot);
  const satKit = createSatelliteKit();
  // The scene's sun sits behind the map; this key light matches the planets' shading
  // so the satellite hardware reads three quarter lit instead of as silhouettes
  const satKey = new THREE.DirectionalLight(0xfff0dc, 0);
  satKey.position.copy(KEY_DIR).multiplyScalar(100);
  root.add(satKey);
  root.add(satKey.target);
  const satHitGeo = new THREE.SphereGeometry(0.75, 8, 6);
  const satHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const satellites = [];
  const toolHits = [];

  function addTool(tool) {
    const i = satellites.length;
    const R = legacyItem.ch.radius;
    const orbit = new THREE.Group();
    orbit.rotation.set(0.35 + ((i * 0.83) % 1.1), (i * 1.91) % (Math.PI * 2), (i * 0.47) % 0.6 - 0.3);
    const arm = new THREE.Group();
    orbit.add(arm);
    const sat = new THREE.Group();
    const orbitR = R * (1.7 + i * 0.32);
    sat.position.x = orbitR;
    // The dish faces the planet, the wings run along the orbit
    sat.rotation.y = -Math.PI / 2;
    arm.add(sat);
    // Faint gold orbit line
    const ringPts = [];
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR));
    }
    const orbitLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    orbit.add(orbitLine);
    const built = satKit.build(i);
    built.model.scale.setScalar(0.33);
    built.model.rotation.z = ((i * 0.61) % 0.5) - 0.25;
    sat.add(built.model);
    const glow = makeGlowSprite(new THREE.Color(0xffd27a).multiplyScalar(1.6), 0.55);
    sat.add(glow);
    const hit = new THREE.Mesh(satHitGeo, satHitMat);
    hit.userData.toolIndex = i;
    sat.add(hit);
    toolHits.push(hit);
    satRoot.add(orbit);
    satellites.push({
      tool, orbit, arm, sat, glow, orbitLine, built,
      speed: 0.22 / (1 + i * 0.35),
      phase: i * 2.399,
    });
  }

  function setTools(list) {
    const known = new Set(satellites.map((s) => s.tool.url));
    for (const tool of list) if (!known.has(tool.url)) addTool(tool);
  }

  const tmpW = new THREE.Vector3();

  function update(t, solarBlend, activeIndex, hoverIndex, camera, hoverTool = -1, orbitBlend = 0) {
    root.visible = solarBlend > 0.01;
    if (!root.visible) return;

    const beatPhase = (t * BPM) / 60;
    const beat = Math.pow(1 - (beatPhase % 1), 3);

    for (let i = 0; i < planetItems.length; i++) {
      const item = planetItems[i];
      item.mat.uniforms.uTime.value = t;
      item.mat.uniforms.uBeat.value = beat;
      // blended only while fading, solid (and correctly sorted) once fully there
      const vis = solarBlend * solarBlend;
      item.mat.uniforms.uVis.value = vis;
      item.mat.transparent = vis < 0.999;
      const isActive = i === activeIndex;
      const isHover = i === hoverIndex;
      const hl = isActive ? 1.0 : isHover ? 0.65 : 0.0;
      item.mat.uniforms.uHover.value = hl;
      item.haloMat.uniforms.uBoost.value = hl;
      item.haloMat.uniforms.uFade.value = solarBlend;
      item.orbitTube.material.opacity = (isActive ? 0.5 : 0.14) * solarBlend * (1 - orbitBlend * 0.75);

      // Gentle orbital bob
      item.pGroup.position.y = item.ch.pos.y + Math.sin(t * 0.45 + i * 1.7) * 0.16;
      item.focus = (item.focus || 0) + ((isActive ? 1 : 0) - (item.focus || 0)) * 0.08;
      const sc = (0.4 + 0.6 * solarBlend) * (1 + 0.15 * item.focus);
      item.pGroup.scale.setScalar(sc);

      if (item.ringMat) {
        item.pGroup.getWorldPosition(tmpW);
        item.ringMat.uniforms.uCenter.value.copy(tmpW);
        item.ringMat.uniforms.uRadius.value = item.ch.radius * sc;
        item.ringMat.uniforms.uBeat.value = beat;
        item.ringMat.uniforms.uPhase.value = beatPhase * 0.25;
        item.ringMat.uniforms.uFade.value = solarBlend;
      }

      // Billboard selection ring toward camera (kept below)
      item.selRing.quaternion.copy(camera.quaternion);
      item.selMat.opacity = (isActive ? 0.85 : isHover ? 0.45 : 0.0) * solarBlend * (1 - orbitBlend);
    }

    satKey.intensity = 2.6 * solarBlend;
    satKit.setOpacity(solarBlend * solarBlend);
    const legacyActive = planetItems[activeIndex] === legacyItem;
    for (let k = 0; k < satellites.length; k++) {
      const s = satellites[k];
      s.arm.rotation.y = t * s.speed + s.phase;
      const hot = k === hoverTool;
      const pulse = 0.75 + 0.25 * Math.sin(t * 2.2 + k * 1.3);
      // Up close the model carries itself, from afar the beacon keeps it readable
      s.glow.material.opacity = solarBlend * (hot ? 0.95 : (0.55 - orbitBlend * 0.35) * pulse);
      s.glow.scale.setScalar(hot ? 1.3 : 0.7);
      const b = s.built;
      for (const w of b.wings) w.rotation.x = b.wingTilt + Math.sin(t * 0.18 + k) * 0.06;
      const blink = (t * 0.9 + k * 0.37) % 1 < 0.08 ? 1 : 0.12;
      for (const n of b.navs) n.material.opacity = solarBlend * blink;
      s.orbitLine.material.opacity = solarBlend * (hot ? 0.55 : legacyActive ? 0.28 : 0.12);
    }
  }

  return { root, planetItems, planetMeshes, update, setTools, satellites, toolHits };
}
