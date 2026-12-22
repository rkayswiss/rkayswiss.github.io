"""Makes the recorded sounds of the site: python tools/sounds.py [film] [void] [station]
Needs numpy, scipy and ffmpeg on PATH. Everything is synthesised here, no samples.
Writes to studio/sound: film.mp3 (follows the film clock in src/supernova.js, 0 to 45 s),
void.mp3 (the dark with the hologram), rewind.mp3 (the film running backwards),
station.mp3 (the calm bed behind the whole site, a seamless loop) and the ships:
warp-in-1..3.mp3, warp-out-1..3.mp3."""
import os
import subprocess
import sys
import numpy as np
from scipy import signal

SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'studio', 'sound')
STAR, BANG, RING, WORLD, BRIDGE, HOME, END = 7.6, 15.0, 21.4, 25.4, 29.4, 35.4, 45.0
BLOW = BRIDGE + 5.0
CRACKS = [BRIDGE + c for c in (2.1, 3.2, 4.1, 4.4, 4.6, 4.75, 4.85, 4.9)]
REWIND = 10.5
rng = np.random.default_rng(4)


def secs(s):
    return int(round(s * SR))


def ts(dur):
    return np.arange(secs(dur)) / SR


def curve(t, pts):
    """level through a few points [(second, value)], eased so nothing has a corner"""
    x, y = zip(*pts)
    x, y = np.array(x, float), np.array(y, float)
    i = np.clip(np.searchsorted(x, t, side='right') - 1, 0, len(x) - 2)
    k = np.clip((t - x[i]) / (x[i + 1] - x[i]), 0, 1)
    k = k * k * (3 - 2 * k)
    return y[i] + (y[i + 1] - y[i]) * k


def paint(x, gain, win=2048):
    """colour a sound over time: gain(t, f) is applied in the spectrum"""
    hop = win // 4
    out = []
    for ch in np.atleast_2d(x):
        f, t, z = signal.stft(ch, SR, nperseg=win, noverlap=win - hop)
        z *= gain(t[None, :], np.maximum(f, 8.0)[:, None])
        out.append(signal.istft(z, SR, nperseg=win, noverlap=win - hop)[1][:len(ch)])
    n = np.atleast_2d(x).shape[1]
    return np.stack([np.pad(o, (0, n - len(o))) for o in out])


def noise(dur, slope=1.0, ch=2):
    """noise that falls by 3 dB per octave for slope 1, 6 dB for slope 2"""
    n = secs(dur)
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 18)
    z = np.fft.rfft(rng.standard_normal((ch, n)), axis=1) * (f / 200) ** (-slope / 2)
    x = np.fft.irfft(z, n, axis=1)
    return x / np.sqrt(np.mean(x ** 2))


def low(fc, order=4):
    return lambda t, f: 1 / np.sqrt(1 + (f / fc(t)) ** (2 * order))


def band(fc, octaves):
    return lambda t, f: np.exp(-0.5 * (np.log2(f / fc(t)) / octaves) ** 2)


def wander(dur, rate, ch=1):
    """a slow random line around 0, about -1 to 1"""
    n = secs(dur)
    k = int(dur * rate) + 6
    x = np.arange(n) / SR * rate + 1
    out = []
    for _ in range(ch):
        p = rng.standard_normal(k)
        i = x.astype(int)
        u = x - i
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - 3 * c + d - a) * u ** 3))
    return np.stack(out) * 0.7


def turbulence(dur, depth=1.0):
    """how a big fire breathes: gusts on several scales at once"""
    g = sum(wander(dur, r, 2) * a for r, a in [(0.5, 0.5), (1.4, 0.35), (3.5, 0.15)])
    return np.exp(depth * g)


def pan(x, p):
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])


def sat(x, drive):
    # only a little warmth, never grit
    return np.tanh(x * drive * 0.4) / (drive * 0.4)


def hall(dur, bright, early=0.0):
    """a very large room whose highs die first"""
    x = noise(dur, 0.0)
    ir = paint(x, lambda t, f: np.exp(-6.9 * t / (dur * np.clip((bright / f) ** 0.45, 0.10, 1.0))) / np.sqrt(1 + (60 / f) ** 4))
    ir *= np.clip(ts(dur) / 0.03, 0, 1) ** 0.7
    for _ in range(int(early * 14)):
        i = secs(0.012 + rng.random() * 0.09)
        ir[rng.integers(2), i] += rng.choice([-1, 1]) * 3
    return ir / np.sqrt(np.sum(ir ** 2) / 2)


def wet(x, ir):
    return np.stack([signal.fftconvolve(x[c], ir[c]) for c in (0, 1)])


class Bus:
    def __init__(self, dur):
        self.x = np.zeros((2, secs(dur)))

    def add(self, at, x, g=1.0):
        x = np.atleast_2d(x)
        if x.shape[0] == 1:
            x = np.repeat(x, 2, 0)
        i = secs(at)
        if i < 0:
            x, i = x[:, -i:], 0
        n = min(x.shape[1], self.x.shape[1] - i)
        if n > 0:
            self.x[:, i:i + n] += x[:, :n] * g


# ---------------------------------------------------------------- instruments
def ensemble(freqs, dur, cutoff, voices=9, detune=0.006, vib=0.004, tilt=1.0):
    """many slightly different players on every note; cutoff(t) opens and closes the sound"""
    t = ts(dur)
    out = np.zeros((2, len(t)))
    for f0 in freqs:
        for v in range(voices):
            d = 1 + detune * rng.standard_normal()
            f = f0 * d * (1 + vib * 0.5 * wander(dur, 4.5)[0] + 0.0015 * wander(dur, 0.6)[0])
            ph = np.cumsum(f) / SR + rng.random()
            w = 2 * (ph % 1) - 1
            # soften the step of the saw, otherwise it aliases
            dt = f / SR
            p = ph % 1
            w -= np.where(p < dt, 2 * p / dt - (p / dt) ** 2 - 1, np.where(p > 1 - dt, ((p - 1) / dt) ** 2 + 2 * (p - 1) / dt + 1, 0))
            out += pan(w, rng.uniform(-0.85, 0.85)) / np.sqrt(voices * len(freqs))
    return paint(out, lambda tt, ff: low(cutoff, 1.4 * tilt)(tt, ff) / np.sqrt(1 + (28 / ff) ** 4))


def brass(freqs, dur, peak, bite=2200):
    """the big low brass of film trailers: it opens as it gets louder"""
    env = lambda t: curve(t, [(0, 0), (peak, 1), (peak + 0.5, 0.72), (dur * 0.6, 0.35), (dur, 0)])
    x = ensemble(freqs, dur, lambda t: 90 + 0.6 * bite * env(t) ** 2.2, voices=11, detune=0.0045)
    x = x * env(ts(dur)) * 1.1
    # the resonance of the bells
    return paint(x, lambda t, f: 1 + 0.8 * band(lambda _: 520, 0.5)(t, f) + 0.5 * band(lambda _: 1250, 0.4)(t, f))


def choir(freqs, dur, env):
    x = ensemble(freqs, dur, lambda t: 5200 + 0 * t, voices=14, detune=0.007, vib=0.011)
    form = [(640, 0.17, 1.0), (1080, 0.15, 0.55), (2650, 0.14, 0.20), (3400, 0.14, 0.12)]
    x = paint(x, lambda t, f: 0.05 * low(lambda _: 500, 2)(t, f) + sum(g * band(lambda _, c=c: c, w)(t, f) for c, w, g in form))
    air = paint(noise(dur, 0.3), lambda t, f: band(lambda _: 2900, 0.7)(t, f)) * 0.05
    x = x / np.sqrt(np.mean(x ** 2)) + air
    return x * curve(ts(dur), env)


def boom(size=1.0, dur=7.0, bright=9000):
    """a blast: a crack, a body that darkens as it spreads, and a drop you feel"""
    t = ts(dur)
    crack = paint(noise(dur, 0.8), low(lambda q: 3200 + 0 * q, 1)) * np.exp(-t / 0.05) * np.clip(t / 0.003, 0, 1)
    body = paint(noise(dur, 1.1), low(lambda q: 70 + 0.45 * bright * np.exp(-q / (0.16 * size)) + 900 * np.exp(-q / (0.9 * size)), 1.5))
    body *= turbulence(dur, 0.35) * (np.exp(-t / (0.35 * size)) * 1.6 + np.exp(-t / (1.5 * size)) * 0.8) * np.clip(t / 0.002, 0, 1)
    f = 27 + 80 * np.exp(-t / 0.10) + 26 * np.exp(-t / (0.55 * size))
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (1.25 * size)) * np.clip(t / 0.004, 0, 1)
    # harmonics carry the drop on small speakers
    sub = (sub + 0.35 * sub * np.abs(sub)) * 0.75
    thud = np.sin(2 * np.pi * np.cumsum(52 + 210 * np.exp(-t / 0.045)) / SR) * np.exp(-t / 0.22) * 1.1
    return (crack * 0.35 + body * 0.75 + sub + thud * 0.8) * 0.8


def thunder(dur, density=2.2):
    """the blast rolling on through whatever is left"""
    b = Bus(dur)
    at = 0.0
    while at < dur - 1.5:
        k = 1 - at / dur
        d = 1.2 + rng.random() * 1.6
        t = ts(d)
        x = paint(noise(d, 1.5, 1), low(lambda q: 120 + (300 + 700 * k * rng.random()) * np.exp(-q / 0.4), 1.6))[0]
        b.add(at, pan(x * np.clip(t / (0.03 + rng.random() * 0.12), 0, 1) * np.exp(-t / (0.3 * d)), rng.uniform(-0.8, 0.8)), 0.25 + 0.75 * k * rng.random())
        at += rng.exponential(1 / density)
    return b.x


def rubble(dur, rate, size=(0.3, 1.0), fall=1.0):
    """pieces flying by and hitting each other: thousands of small knocks"""
    b = Bus(dur + 0.6)
    n = int(rate * dur)
    for _ in range(n):
        at = dur * rng.random() ** (1 + fall)
        s = rng.uniform(*size)
        d = 0.10 + 0.30 * s
        t = ts(d)
        x = np.zeros_like(t)
        for _m in range(4):
            x += np.sin(2 * np.pi * rng.uniform(150, 900) / (0.4 + s) * t + rng.random() * 6) * np.exp(-t / (d * rng.uniform(0.08, 0.25)))
        b.add(at, pan(x * np.clip(t / 0.004, 0, 1), rng.uniform(-1, 1)), rng.random() ** 3 * s)
    return b.x


def fire(dur, level, colour):
    """plasma: a deep roar that gusts, with a breath of air on top"""
    g = turbulence(dur, 0.55)
    t = ts(dur)
    base = paint(noise(dur, 1.6), low(colour, 1.6)) * g
    hiss = paint(noise(dur, 0.4), band(lambda q: colour(q) * 2.6, 0.9)) * g * 0.06
    return (base + hiss) * curve(t, level)


def whoosh(dur, peak, f0, f1, f2, width=0.9):
    t = ts(dur)
    x = paint(noise(dur, 0.8), band(lambda q: curve(q, [(0, f0), (peak, f1), (dur, f2)]), width))
    e = np.where(t < peak, (t / peak) ** 2.6, np.exp(-(t - peak) / ((dur - peak) * 0.28)))
    side = curve(t, [(0, -0.5), (dur, 0.5)])
    return x * e * np.stack([1 - side * 0.6, 1 + side * 0.6]) * np.clip((dur - t) / 0.05, 0, 1)


def steel(dur, f0, bend=0.12, p=0.0):
    """a girder under load: it sticks and slips, and the whole frame rings along"""
    t = ts(dur)
    pull = curve(t, [(0, 0), (dur * 0.35, 1), (dur * 0.6, 0.6), (dur * 0.8, 0.85), (dur, 0)])
    f = f0 * (1 + bend * np.sin(2 * np.pi * t / dur * 0.8) + 0.02 * wander(dur, 6)[0])
    slip = (np.cumsum(f) / SR) % 1
    rough = 0.55 + 0.45 * np.clip(wander(dur, 5)[0] + 0.4, 0, 2)
    drive = (0.5 + 0.5 * np.cos(2 * np.pi * slip)) ** 3 * (0.8 + 0.2 * rough)
    out = np.zeros(len(t))
    for r, q, g in [(1, 60, 1), (1.83, 90, 0.8), (2.71, 110, 0.7), (4.16, 140, 0.5), (5.9, 160, 0.2)]:
        b, a = signal.iirpeak(min(f0 * 2.4 * r, 9000), q / 5, fs=SR)
        out += g * signal.lfilter(b, a, drive * pull)
    return pan(out / (np.max(np.abs(out)) + 1e-9), p)


def shards(n, spread, lo=1300, hi=5200):
    """glass: every piece is a small bell of its own"""
    b = Bus(spread + 1.6)
    for i in range(n):
        at = spread * rng.random() ** 2.4
        d = rng.uniform(0.05, 0.6) * (0.5 if i < n * 0.6 else 1)
        t = ts(d * 2)
        f0 = np.exp(rng.uniform(np.log(lo), np.log(hi)))
        x = sum(g * np.sin(2 * np.pi * f0 * r * t + rng.random() * 6) * np.exp(-t / (d * q)) for r, g, q in [(1, 1, 0.30), (1.51, 0.6, 0.2), (2.27, 0.45, 0.14), (2.9, 0.25, 0.1)] if f0 * r < 19000)
        b.add(at, pan(x * np.clip(t / 0.0015, 0, 1), rng.uniform(-1, 1)), rng.random() ** 2 * (1 - 0.6 * at / (spread + 0.01)))
    return b.x


def fracture(p):
    """a pane gives: one dry snap, the crack running, then small ticks as it creeps on"""
    b = Bus(1.9)
    t = ts(0.25)
    snap = np.sin(2 * np.pi * np.cumsum(190 + 900 * np.exp(-t / 0.012)) / SR) * np.exp(-t / 0.04) * 1.3
    b.add(0, pan(snap, p), 1)
    b.add(0.0, shards(26, 0.16, 1600, 4800), 0.5)
    for _ in range(14):
        at = 0.5 + rng.random() * 1.0
        k = ts(0.03)
        b.add(at, pan(np.sin(2 * np.pi * rng.uniform(1100, 3400) * k) * np.exp(-k / 0.006) * np.clip(k / 0.001, 0, 1), p + rng.uniform(-0.3, 0.3)), rng.random() ** 2 * 0.5)
    return b.x


def heart(f=46):
    t = ts(0.9)
    x = np.sin(2 * np.pi * np.cumsum(f + 60 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.16)
    return sat(x, 2.2) * np.clip(t / 0.003, 0, 1)


def level(x, r):
    return x * r / (np.sqrt(np.mean(np.asarray(x) ** 2)) + 1e-12)


D1, A1, Bb1, D2, F2, G2, A2, Bb2, C3, D3, E3, F3, G3, A3, Bb3, D4, E4, F4, A4 = [
    440 * 2 ** ((m - 69) / 12) for m in (26, 33, 34, 38, 41, 43, 45, 46, 48, 50, 52, 53, 55, 57, 58, 62, 64, 65, 69)]


# ---------------------------------------------------------------- the film
def film():
    dur = END + 1.5
    fx, music, room = Bus(dur), Bus(dur), Bus(dur)   # room: only heard through the hall
    both = lambda at, x, g, w=0.5: (fx.add(at, x, g), room.add(at, x, g * w))

    # 1. the bridge starts to tremble
    d = STAR + 0.1
    fx.add(0, paint(noise(d, 2.0), low(lambda t: 55 + 12 * t, 2)) * curve(ts(d), [(0, 0), (3, 0.05), (7.2, 0.20), (d, 0.05)]))
    music.add(0, ensemble([D1, A1, D2], d + 0.6, lambda t: 110 + 55 * t, voices=7) * curve(ts(d + 0.6), [(0, 0), (3, 0.16), (7.3, 0.34), (d + 0.6, 0)]))
    x = ensemble([D4, E4, F4, A4], d, lambda t: 500 + 420 * t, voices=8, vib=0.010)
    trem = 0.62 + 0.38 * np.sin(2 * np.pi * np.cumsum(6 + ts(d) * 0.75) / SR)
    music.add(0, x * trem * curve(ts(d), [(0, 0), (2.2, 0.0), (5, 0.035), (7.5, 0.12), (d, 0.0)]))
    at, gap = 0.7, 1.35
    while at < STAR - 0.35:
        g = 0.30 + 0.50 * at / STAR
        both(at, heart(), g, 0.3)
        both(at + 0.20, heart(41), g * 0.65, 0.3)
        at += gap
        gap = max(0.62, gap * 0.86)
    for at, f, p in [(2.5, 62, -0.6), (5.0, 47, 0.5), (6.3, 78, -0.1)]:
        both(at, steel(2.3, f, 0.14, p), 0.16, 1.4)

    # 2. the star swells, and falls into itself
    both(STAR, boom(0.9, 4.5, 2600), 0.42, 0.7)
    music.add(STAR - 0.02, brass([D1, D2, A2, D3], 5.2, 0.10, 3000), 0.62)
    fx.add(STAR, fire(6.1, [(0, 0.05), (2.5, 0.20), (4.7, 0.34), (5.5, 0.10), (6.1, 0)], lambda t: 130 + 95 * t))
    music.add(STAR + 0.6, choir([D3, F3, A3, E4], 5.2, [(0, 0), (3.6, 0.17), (4.6, 0.22), (5.2, 0)]))
    r = 5.7
    t = ts(r)
    # a climb that never seems to end, faster and faster
    climb = np.zeros((2, len(t)))
    for k in range(7):
        pos = (k / 7 + 0.5 * (t / r) ** 1.7) % 1
        f = 55 * 2 ** (pos * 6)
        climb += pan(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-0.5 * ((pos - 0.5) / 0.17) ** 2), rng.uniform(-0.6, 0.6))
    music.add(STAR + 0.35, sat(climb, 1.4) * curve(t, [(0, 0), (4.4, 0.13), (5.5, 0.20), (r, 0)]))
    both(STAR + 4.2, whoosh(1.85, 1.66, 160, 4200, 9000, 1.0) * 1.0, 0.42, 0.3)
    t = ts(1.75)
    both(STAR + 4.2, sat(np.sin(2 * np.pi * np.cumsum(48 + 420 * (t / 1.75) ** 3.4) / SR) * (t / 1.75) ** 2 * np.clip((1.75 - t) / 0.02, 0, 1), 2), 0.16, 0.2)
    # the breath before the blow: next to nothing, then the blast heard backwards
    t = ts(1.5)
    fx.add(STAR + 5.9, np.sin(2 * np.pi * 1174.7 * t) * curve(t, [(0, 0), (0.3, 0.012), (1.2, 0.02), (1.5, 0)]))
    back = wet(boom(0.6, 2.2, 5000), hall(1.6, 1500))[:, :secs(1.25)][:, ::-1]
    fx.add(BANG - 1.25, level(back, 0.10) * np.linspace(0, 1, back.shape[1]) ** 2.0)

    # 3. the bang
    both(BANG, boom(1.7, 9, 15000), 1.05, 0.9)
    both(BANG + 0.02, boom(0.8, 4, 6000)[::-1], 0.45, 0.6)
    fx.add(BANG + 0.5, level(thunder(6.4, 3.0), 0.16))
    fx.add(BANG + 0.15, level(rubble(4.5, 90, (0.3, 1.0), 0.8), 0.030))
    fx.add(BANG + 0.3, fire(6.4, [(0, 0.05), (1.2, 0.20), (4.5, 0.13), (6.4, 0)], lambda t: 900 * np.exp(-t / 2.2) + 170))
    music.add(BANG + 0.95, brass([D1, D2, F2, A2, D3, F3], 5.8, 0.55, 2600), 0.62)
    music.add(BANG + 1.1, choir([D3, A3, D4, F4, A4], 5.6, [(0, 0), (1.6, 0.19), (3.6, 0.17), (5.6, 0)]))

    # 4. the shell reaches the ringed giant
    fx.add(RING - 0.1, fire(4.3, [(0, 0.04), (1.1, 0.12), (2.3, 0.24), (4.0, 0.16), (4.3, 0)], lambda t: 180 + 130 * t))
    both(RING - 0.15, whoosh(2.4, 1.2, 130, 1500, 260), 0.44, 0.5)
    both(RING + 1.05, boom(1.0, 5, 5200), 0.72, 0.8)
    fx.add(RING + 1.1, level(rubble(2.9, 210, (0.1, 0.6), 0.5), 0.042))
    both(RING + 2.35, boom(1.2, 5, 3800), 0.66, 0.8)
    music.add(RING + 0.98, brass([Bb1, F2, Bb2, D3], 3.7, 0.12, 2600), 0.55)
    music.add(RING + 0.2, choir([Bb2, D3, F3, Bb3, D4], 4.3, [(0, 0), (1.2, 0.13), (3.4, 0.14), (4.3, 0)]))

    # 5. a world bursts
    fx.add(WORLD - 0.1, fire(4.3, [(0, 0.10), (0.9, 0.24), (4.0, 0.14), (4.3, 0)], lambda t: 300 + 260 * np.exp(-t)))
    both(WORLD - 0.35, whoosh(1.7, 0.86, 200, 2300, 300), 0.42, 0.5)
    both(WORLD + 0.52, boom(1.5, 6, 9000), 0.92, 0.9)
    fx.add(WORLD + 0.6, level(rubble(3.3, 260, (0.4, 1.4), 0.6), 0.055))
    fx.add(WORLD + 1.0, level(thunder(3.2, 3.4), 0.13))
    music.add(WORLD + 0.5, brass([G2 / 2, G2, Bb2, D3, G3], 4.0, 0.12, 3200), 0.58)
    music.add(WORLD + 0.7, choir([G3, Bb3, D4, F4], 3.6, [(0, 0), (0.9, 0.14), (2.6, 0.14), (3.6, 0)]))

    # 6. back on the bridge: the same fire, but behind glass and getting through
    fx.add(BRIDGE - 0.02, fire(5.1, [(0, 0.07), (2.5, 0.17), (4.7, 0.40), (5.1, 0.30)], lambda t: 85 + 11 * t ** 2.4))
    t = ts(5.0)
    shake = np.clip(np.sin(2 * np.pi * np.cumsum(9 + t * 1.5) / SR), 0, 1)
    rattle = paint(noise(5.0, 0.4), lambda q, f: band(lambda _: 640, 0.25)(q, f) + 0.7 * band(lambda _: 1900, 0.2)(q, f) + 0.4 * band(lambda _: 3300, 0.15)(q, f))
    both(BRIDGE, rattle * shake * curve(t, [(0, 0.0), (3, 0.015), (5, 0.03)]), 1.0, 0.7)
    for at, f, p, g in [(0.35, 52, -0.5, 0.17), (1.7, 71, 0.6, 0.18), (2.9, 44, 0.0, 0.24), (3.7, 95, -0.7, 0.17)]:
        both(BRIDGE + at, steel(2.0, f, 0.2, p), g, 1.3)
    for at, p, g in zip(CRACKS, (-0.35, 0.3, 0.0, 0.5, -0.5, 0.7, -0.7, 0.1), (0.42, 0.50, 0.62, 0.40, 0.44, 0.48, 0.52, 0.55)):
        both(at, fracture(p), g, 0.55)
    x = ensemble([D3, E3, F3, A3, Bb3, E4], 5.1, lambda t: 500 + 700 * t, voices=7, vib=0.012)
    music.add(BRIDGE, x * curve(ts(5.1), [(0, 0.03), (2.5, 0.09), (4.95, 0.24), (5.1, 0)]))
    both(BLOW, boom(1.1, 5, 12000), 0.92, 0.8)
    both(BLOW, level(shards(300, 1.6), 0.055), 1.0, 0.5)
    both(BLOW + 0.02, whoosh(1.6, 0.25, 900, 5200, 400, 1.3), 0.55, 0.4)

    # 7. from far outside: the station and the last planet go, almost gently
    fx.add(HOME - 0.3, fire(9.4, [(0, 0.14), (1.3, 0.12), (4.6, 0.20), (6.6, 0.12), (9.4, 0)], lambda t: 260 * np.exp(-t / 5) + 60))
    both(HOME + 1.25, boom(1.0, 5, 3400), 0.62, 1.1)
    both(HOME + 1.35, steel(2.6, 58, 0.25, 0.3), 0.22, 1.5)
    fx.add(HOME + 1.3, level(rubble(2.8, 150, (0.2, 0.9), 0.7), 0.030))
    both(HOME + 4.3, boom(2.0, 6, 5200), 0.90, 1.2)
    fx.add(HOME + 4.6, level(thunder(4.6, 2.4), 0.10))
    music.add(HOME + 0.1, ensemble([D2, A2, D3, F3, A3], 6.0, lambda t: 420 + 200 * np.sin(np.pi * t / 6.0), voices=9, vib=0.009) * curve(ts(6.0), [(0, 0), (1.5, 0.10), (4.2, 0.15), (6.0, 0)]))
    music.add(HOME + 0.6, choir([A3, D4, F4], 5.6, [(0, 0), (2.4, 0.09), (4.0, 0.12), (5.6, 0)]))
    music.add(HOME + 4.35, brass([D1, A1, D2, A2], 4.6, 0.10, 1700), 0.50)
    # the last light goes out over one long, hollow fifth
    music.add(HOME + 5.4, ensemble([D2, A2, D3], 5.2, lambda t: 520 * np.exp(-t / 2.5) + 70, voices=9) * curve(ts(5.2), [(0, 0), (1.3, 0.12), (3.4, 0.05), (5.2, 0)]))

    big = hall(5.5, 900, 0.6)
    mus = music.x + 0.42 * wet(music.x, big)[:, :music.x.shape[1]]
    verb = wet(room.x, big)[:, :music.x.shape[1]] * 0.40
    # the music steps back for every blow
    lev = np.sqrt(signal.sosfiltfilt(signal.butter(1, 3.0, fs=SR, output='sos'), np.mean(fx.x ** 2, 0)).clip(0))
    mus *= 1 / (1 + (lev / 0.42) ** 1.5)
    mix = fx.x + verb * 0.9 + mus * 1.15
    # silence is part of it: the room is sucked empty right before the bang
    t = np.arange(mix.shape[1]) / SR
    gate = np.where((t > STAR + 5.85) & (t < BANG - 1.25), 0.10, 1.0)
    gate = signal.sosfiltfilt(signal.butter(1, 6, fs=SR, output='sos'), gate)
    gate = np.where(t >= BANG, 1.0, gate)
    return mix * gate * curve(t, [(0, 1), (END - 2.2, 1), (END + 0.6, 0.0), (dur, 0.0)])


# ---------------------------------------------------------------- the dark, the hologram
def void():
    dur = 30.0
    b = Bus(dur)
    t = ts(dur)
    pad = ensemble([D2, A2, D3, E3], dur, lambda q: 260 + 60 * np.sin(q * 0.5), voices=7, vib=0.004)
    b.add(0, pad * curve(t, [(0, 0), (5, 0.05), (20, 0.06), (dur, 0)]))
    b.add(0, paint(noise(dur, 1.8), low(lambda q: 120 + 0 * q, 2)) * curve(t, [(0, 0), (4, 0.03), (24, 0.03), (dur, 0)]))
    # it builds itself from the feet up, between 2.0 and 3.9 s
    d = 2.6
    q = ts(d)
    scan = paint(noise(d, 0.2), band(lambda s: 500 * 2 ** (np.minimum(s, 1.9) * 1.8), 0.22)) * curve(q, [(0, 0), (0.2, 0.06), (1.8, 0.07), (2.2, 0)])
    buzz = np.where(np.sin(2 * np.pi * 27 * q + 3 * np.sin(q * 11)) > -0.2, 1.0, 0.45)
    b.add(2.0, scan * buzz)
    for i, f in enumerate([D3, A3, D4, E4, A4]):
        s = ts(3.4)
        tone = (np.sin(2 * np.pi * f * 2 * s) + 0.35 * np.sin(2 * np.pi * f * 4.01 * s)) * np.exp(-s / 0.9) * np.clip(s / 0.02, 0, 1)
        b.add(2.05 + i * 0.36, pan(tone, (i - 2) * 0.3), 0.030)
    return b.x + 0.5 * wet(b.x, hall(5.0, 2200))[:, :b.x.shape[1]]


# ---------------------------------------------------------------- the film backwards
def rewind_at(p):
    # the same curve as rewindAt in src/supernova.js
    e = np.where(p < 0.5, 2.2 * p * p, 1 - np.maximum(0, 1 - p) ** 2.15 * 2.0)
    return END * (1 - np.clip(e, 0, 1))


def rewind(x):
    tail = 4.5
    n = secs(REWIND)
    t = ts(REWIND)
    where = rewind_at(t / REWIND)
    speed = np.abs(np.gradient(where, 1 / SR))
    # the tape itself: played at the speed of the picture, filtered first so it does not alias
    pos = np.clip(where * SR, 0, x.shape[1] - 2)
    i = pos.astype(int)
    u = pos - i
    lv = np.clip(np.log2(np.maximum(speed, 1)), 0, 3.99)
    tape = np.zeros((2, n))
    for k in range(5):
        y = x if not k else signal.sosfiltfilt(signal.butter(4, 0.42 / 2 ** k, output='sos'), x, axis=1)
        w = np.clip(1 - np.abs(lv - k), 0, 1)
        tape += (y[:, i] * (1 - u) + y[:, i + 1] * u) * w
    # and the same picture without the change of pitch, so the blows stay heavy
    win, hop = 16384, 4096
    slow = np.zeros((2, n + win))
    wnd = np.hanning(win)
    for a in range(0, n, hop):
        c = int(where[min(a, n - 1)] * SR)
        j = np.clip(np.arange(c + win // 2, c - win // 2, -1), 0, x.shape[1] - 1)
        slow[:, a:a + win] += x[:, j] * wnd * 0.5
    slow = slow[:, :n]
    b = Bus(REWIND + tail)
    b.add(0, (paint(tape, low(lambda q: 2600 + 0 * q, 1.5)) * 0.22 + slow * 0.85) * curve(t, [(0, 0.5), (1, 1), (9.4, 0.9), (REWIND, 0)]))
    race = np.sin(np.pi * (t / REWIND) ** 0.8).clip(0)
    b.add(0, paint(noise(REWIND, 0.9), band(lambda q: 260 + 2300 * np.sin(np.pi * np.clip(q / REWIND, 0, 1) ** 0.8).clip(0) ** 2, 0.8)) * race ** 1.5 * 0.06)
    b.add(0, ensemble([D2, A2, D3, F3 * 2 ** (1 / 12), A3], REWIND, lambda q: 200 + 260 * q, voices=8) * curve(t, [(0, 0), (6, 0.10), (REWIND, 0.18)]))
    # home again: the minor chord has turned into major
    b.add(REWIND - 0.05, heart(40), 0.40)
    home = ensemble([D2, A2, D3, F3 * 2 ** (1 / 12), A3, D4], tail, lambda q: 1700 * np.exp(-q / 1.2) + 180, voices=9, vib=0.006)
    b.add(REWIND - 0.05, home * curve(ts(tail), [(0, 0.16), (0.3, 0.19), (2, 0.09), (tail - 0.2, 0), (tail, 0)]))
    y = b.x + 0.30 * wet(b.x, hall(3.0, 1500))[:, :b.x.shape[1]]
    return y * curve(np.arange(y.shape[1]) / SR, [(0, 1), (REWIND + tail - 1.5, 1), (REWIND + tail, 0)])


# ---------------------------------------------------------------- the station: background and ships
BED = 72.0      # length of the loop, STATION in src/ambience.js
MARGIN = 0.25   # the loop carries on a little at both ends, mp3 needs the room


def ring_add(x, at, y, g=1.0):
    """adds a sound to a loop: what runs over the end comes in again at the start"""
    n = x.shape[1]
    i = (secs(at) + np.arange(y.shape[1])) % n
    for c in (0, 1):
        np.add.at(x[c], i, y[c] * g)


def soft_note(f, dur, bright=0.30):
    """a glassy, breathing tone made of a few pure partials, slightly apart left and right"""
    t = ts(dur)
    out = np.zeros((2, len(t)))
    for h, g in [(1, 1), (2, bright), (3, bright * 0.35), (4, bright * 0.12)]:
        for side in (-1, 1):
            for _ in range(2):
                breath = 0.75 + 0.25 * np.sin(2 * np.pi * t * rng.uniform(0.05, 0.13) + rng.random() * 6)
                w = np.sin(2 * np.pi * f * h * (1 + side * rng.uniform(0.0004, 0.0016)) * t + rng.random() * 6)
                out += pan(w * breath, side * rng.uniform(0.2, 0.8)) * g / 2
    return out


def station():
    n = secs(BED)
    x = np.zeros((2, n))
    # four open chords, each melting into the next
    m = lambda k: 440 * 2 ** ((k - 69) / 12)
    chords = [(38, 45, 52, 57, 64), (34, 41, 53, 57, 62), (41, 48, 55, 57, 64), (36, 43, 50, 57, 62)]
    step = BED / len(chords)
    for c, keys in enumerate(chords):
        d = step * 1.8
        env = np.sin(np.pi * ts(d) / d) ** 2
        for i, k in enumerate(keys):
            ring_add(x, c * step, soft_note(m(k), d, 0.34 if k < 50 else 0.16) * env, (0.050, 0.046, 0.034, 0.026, 0.015)[i])
    # far away, now and then, a single soft bell
    bells = np.zeros((2, n))
    for at, k, p in [(5, 76, -0.5), (15.5, 81, 0.6), (24, 77, 0.3), (37, 79, -0.7), (44.5, 72, 0.5), (57, 74, -0.3), (66, 81, 0.1)]:
        t = ts(7)
        y = sum(g * np.sin(2 * np.pi * m(k) * h * t) * np.exp(-t / q) for h, g, q in [(1, 1, 1.9), (2.0, 0.22, 1.0), (3.01, 0.06, 0.5)])
        ring_add(bells, at, pan(y * np.clip(t / 0.06, 0, 1), p), 0.018)
    hallway = hall(6.0, 1800)
    loop_wet = lambda y: np.stack([np.fft.irfft(np.fft.rfft(y[c]) * np.fft.rfft(hallway[c], n), n) for c in (0, 1)])
    x = x * 0.85 + loop_wet(x) * 0.45 + bells * 0.35 + loop_wet(bells) * 1.1
    # the air of the station: barely there, no hiss
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1)
    z = np.fft.rfft(rng.standard_normal((2, n)), axis=1) * (f / 200) ** -1.0 / np.sqrt(1 + (f / 420) ** 4) / np.sqrt(1 + (70 / f) ** 6)
    air = np.fft.irfft(z, n, axis=1)
    x += air / np.sqrt(np.mean(air ** 2)) * 0.0045
    x *= 0.40 / np.max(np.abs(x))
    e = secs(MARGIN)
    return np.concatenate([x[:, -e:], x, x[:, :e]], axis=1)


def ship(out, v):
    """a ship drops out of warp (it is there at 0.27 s) or jumps away (gone at 0.55 s)"""
    dur = 3.6
    hit = 0.55 if out else 0.27
    t = ts(dur)
    root = [D2, F2, C3][v]
    after = np.maximum(t - hit, 0)
    swell = np.where(t < hit, (t / hit) ** 3, np.exp(-after / (0.55 if out else 0.75)))
    swell *= np.clip((dur - t) / 0.5, 0, 1)
    # the air it pushes aside: dark, wide, moving through the pitch once
    path = (lambda q: 170 + 1100 * np.clip(q / hit, 0, 1) ** 2 * np.exp(-np.maximum(q - hit, 0) / 0.5)) if out else \
           (lambda q: 160 + 1500 * np.exp(-np.maximum(q - hit * 0.5, 0) / 0.42))
    x = paint(noise(dur, 1.2), lambda q, f: band(path, 0.75)(q, f) / np.sqrt(1 + (f / 3000) ** 4)) * swell * 0.30
    # the drive: a chord that slides, up and away or down to rest
    bend = 2 ** ((0.55 * np.clip(t / hit, 0, 1) ** 2 + 0.45 * (1 - np.exp(-after / 0.5))) if out else (0.75 * np.exp(-t / 0.26)))
    for k, g in [(1, 0.34), (1.5, 0.22), (2, 0.20), (3, 0.08), (4, 0.04)]:
        for side in (-1, 1):
            f = root * k * bend * (1 + side * 0.0025)
            x += pan(np.sin(2 * np.pi * np.cumsum(f) / SR) * swell, side * 0.6) * g * 0.42
    # and a soft push you feel more than hear
    s = np.sin(2 * np.pi * np.cumsum(44 + 46 * np.exp(-after / 0.10)) / SR) * np.where(t < hit, 0, 1) * np.clip(after / 0.02, 0, 1) * np.exp(-after / 0.32)
    x += s * 0.42
    y = x * 0.8 + wet(x, hall(2.8, 1500))[:, :len(t)] * 0.55
    y *= curve(t, [(0, 1), (dur - 1.0, 1), (dur, 0)]) * np.clip(t / 0.01, 0, 1)
    return y * 0.55 / np.max(np.abs(y))


# ---------------------------------------------------------------- finishing
def master(x, drive, ceiling=0.74):
    # the weight stays, but the picture is told by what lies above it
    x = paint(x, lambda t, f: (1 - 0.62 / (1 + (f / 72) ** 3)) * (1 + 0.25 * (f / 1300) ** 2 / (1 + (f / 1300) ** 2)) + 0 * t)
    x = signal.sosfilt(signal.butter(2, 26, 'high', fs=SR, output='sos'), x, axis=1) * drive
    # a slow hand on the fader brings the quiet scenes a little closer
    hand = np.sqrt(signal.sosfiltfilt(signal.butter(1, 0.35, fs=SR, output='sos'), np.mean(x ** 2, 0)).clip(1e-5))
    x = x * (hand + 0.02) ** -0.35
    # no clipping anywhere: the level is set for the peaks, a slow limiter that looks ahead
    # only leans on the biggest blows
    pk = np.max(np.abs(x), 0)
    x, pk = (v * ceiling * 1.6 / max(pk.max(), ceiling * 1.6) for v in (x, pk))
    look = secs(0.030)
    need = np.minimum(1, ceiling / np.maximum(pk, 1e-9))
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(need, 2 * look + 1)
    rel = np.exp(-1 / (0.60 * SR / 48))
    s = g[::48].copy()
    for i in range(1, len(s)):
        s[i] = min(s[i], 1 - (1 - s[i - 1]) * rel)
    slow = np.interp(np.arange(len(g)), np.arange(len(s)) * 48, s)
    g = uniform_filter1d(np.minimum(g, slow), look)
    print(f'limiter: at most {-20 * np.log10(g.min()):.1f} dB, busy {100 * np.mean(g < 0.89):.0f} % of the time', file=sys.stderr)
    return x * g


def write(name, x, rate):
    path = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', rate, path], input=x.T.astype('<f4').tobytes(), check=True)
    print(f'{name}: {x.shape[1] / SR:.1f} s, peak {np.max(np.abs(x)):.2f}, {os.path.getsize(path) // 1024} KB', file=sys.stderr)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if 'station' in sys.argv[1:] or len(sys.argv) < 2:
        write('station', station(), '128k')
        for v in range(3):
            write(f'warp-in-{v + 1}', ship(False, v), '112k')
            write(f'warp-out-{v + 1}', ship(True, v), '112k')
    if 'void' in sys.argv[1:] or len(sys.argv) < 2:
        write('void', master(void(), 1.6), '112k')
    if 'film' in sys.argv[1:] or len(sys.argv) < 2:
        raw = film()
        write('film', master(raw, 1.0), '192k')
        write('rewind', master(rewind(raw * 0.8), 1.0), '160k')
