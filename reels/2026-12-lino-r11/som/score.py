"""score.py <tag> <a|b|c> <new out.wav>: a quiet soundtrack for R11, made in code (numpy, scipy, soundfile; seeded; no sample, no download, no third party). 48 kHz stereo, exactly as long as the Reel.
a: the little music of the 13o Reel (reels/2026-11-13o-r2/src/music.py, which the OP liked), its instruments on the cuts of R11.   b: nylon guitar, picked.   c: soft piano.
The beat comes from the cues: a whole number of bars from the first shot of Seu Lino to the end card, so the end card starts on the last chord. The dark home is in D minor, thin; from Seu Lino on it is D major.
The level and the way it steps back under the voice are not here: mix_r11.py --music does both."""
import json, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
SR = 48000
RR = Path('/Users/valmirjunior/dev/vision/scratch/lino-r11')
hz = lambda m: 440.0 * 2.0 ** ((m - 69) / 12)

# ---- harmony. Notes as MIDI numbers, lowest first; guitar shapes that a hand can hold
CH = {'D': [50, 57, 62, 66], 'G': [43, 50, 55, 59, 67], 'A': [45, 52, 57, 61, 64], 'Asus': [45, 52, 55, 62, 64], 'Bm7': [47, 54, 57, 62, 66], 'D/F#': [42, 50, 57, 62, 66], 'Em7': [40, 52, 55, 62, 67],
      'Dm': [50, 57, 62, 65], 'Bb': [46, 53, 58, 62, 65], 'Dadd9': [50, 57, 62, 66, 69, 76]}


class Song:
    def __init__(s, tag, bars, seed):
        q = json.loads((RR / f'cues/{tag}.json').read_text('utf-8')); s.q = q; s.n = round(q['total'] / q['fps'] * SR); s.dur = s.n / SR
        cut = {k: v['start'] / q['fps'] for k, v in q['shots'].items()}; s.cut = cut; s.t0 = cut['L1']; s.beat = (cut['END'] - cut['L1']) / (4 * bars); s.bars = bars; s.end = 4 * bars
        s.rng = np.random.default_rng(seed); s.bus = np.zeros((2, s.n)); s.send = np.zeros((2, s.n)); s.notes = []; s.light = 0
        li = json.loads((RR / f'cues/{tag}-light.json').read_text('utf-8')); s.fall, s.rise = li['fall'], li['rise']
        w = {(x[3], x[0].strip(',.!?:').lower()): v['start'] / q['fps'] + x[1] for v in q['shots'].values() for x in v.get('words', [])}
        s.steps = [w['l3', 'reclame'], w['l3', 'junte'], w['l3', 'guarde']]

    at = lambda s, k: s.t0 + k * s.beat          # beat number -> seconds
    k = lambda s, t: (t - s.t0) / s.beat         # seconds -> beat number

    def add(s, t, y, gain, pan=0., wet=0., name='', midi=None):
        i = round(t * SR)
        if i < 0: y = y[-i:]; i = 0
        y = y[:max(0, s.n - i)]
        if not len(y): return
        th = (pan + 1) * np.pi / 4
        for c, g in enumerate((np.cos(th), np.sin(th))):
            s.bus[c, i:i + len(y)] += gain * g * 1.414 * y; s.send[c, i:i + len(y)] += wet * gain * g * 1.414 * y
        if midi is not None: s.notes.append((round(t, 4), midi, name))

    def room(s, seconds=1.15, low=180, seed=5):
        """a small warm room: decaying noise in three bands, 12 ms after the note"""
        r = np.random.default_rng(seed); m = round(1.25 * seconds * SR); t = np.arange(m) / SR; pre = round(.012 * SR)
        for c in range(2):
            w = r.normal(size=m); ir = sum(signal.sosfilt(signal.butter(2, [a, b], 'band', fs=SR, output='sos'), w) * 10 ** (-3 * t / (seconds * f)) for a, b, f in ((low, 700, 1.), (700, 2500, .85), (2500, 7500, .5)))
            ir = np.concatenate([np.zeros(pre), ir]); ir /= np.sqrt((ir ** 2).sum()); s.bus[c] += signal.fftconvolve(s.send[c], ir)[:s.n]

    def master(s, out, low=85):
        y = signal.sosfilt(signal.butter(2, low, 'high', fs=SR, output='sos'), s.bus)
        if s.light: y = y - (1 - 10 ** (-s.light / 20)) * signal.sosfilt(signal.butter(1, 300, 'low', fs=SR, output='sos'), y)      # the low part steps down by s.light dB
        A, w0, q = 10 ** (-2.5 / 40), 2 * np.pi * 2200 / SR, .8; al = np.sin(w0) / (2 * q)          # a shallow, wide dip at 2.2 kHz: room for the consonants of the voice
        y = signal.lfilter(np.array([1 + al * A, -2 * np.cos(w0), 1 - al * A]) / (1 + al / A), np.array([1 + al / A, -2 * np.cos(w0), 1 - al / A]) / (1 + al / A), y)
        t = np.arange(s.n) / SR; y *= np.clip(t / .05, 0, 1) * np.sin(np.clip((s.dur - .04 - t) / 1.1, 0, 1) * np.pi / 2) ** 2
        y *= 10 ** (-6 / 20) / np.abs(y).max()
        with open(out, 'xb') as h: sf.write(h, y.T, SR, format='WAV', subtype='PCM_24')
        print(f'{out}: {s.n / SR:.4f} s, {60 / s.beat:.2f} beats a minute, {s.bars} bars from {s.t0:.3f} to {s.at(s.end):.3f} s, {len(s.notes)} notes')


def ends(y, attack=.004, release=.05):
    a, r = min(len(y), round(attack * SR)), min(len(y), round(release * SR)); y = y.copy()
    if a: y[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r: y[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return y


def pad(notes, seconds, rng, cutoff=1100, attack=.6, release=.5):
    t = np.arange(round(seconds * SR)) / SR; y = np.zeros(len(t))
    for m in notes:
        for c in (-3.8, 3.8): y += signal.sawtooth(2 * np.pi * hz(m) * 2 ** (c / 1200) * t + rng.uniform(0, 2 * np.pi), .5)      # width .5: a triangle
    return ends(signal.sosfilt(signal.butter(2, cutoff, fs=SR, output='sos'), y / (2 * len(notes))), min(attack, seconds / 3), min(release, seconds / 3))


def nylon(m, seconds, vel, rng):
    """one plucked nylon string as a sum of its partials: plucked at 1/6 of its length by a soft fingertip, two planes of swing, the wood of the body in the gains, higher partials die sooner"""
    f = hz(m); t = np.arange(round(seconds * SR)) / SR; h = np.arange(1, max(2, min(34, int(8500 / f))) + 1); fh = f * h * np.sqrt(1 + 5e-5 * h * h); p = .165 + rng.uniform(-.012, .012)
    body = .42 + sum(g / np.sqrt(1 + (q * (fh / c - c / fh)) ** 2) for c, q, g in ((102, 5, .7), (205, 6, .8), (410, 4, .45), (2300, 1.6, .25)))
    a = np.sin(np.pi * h * p) / h * body / (1 + (fh / (1500 + 1500 * vel)) ** 2); d = (.5 + .0058 * f) * (1 + .34 * (h - 1) ** 1.08); y = np.zeros(len(t))
    for i in range(len(h)):
        w = 2 * np.pi * fh[i] * t; y += a[i] * (np.exp(-d[i] * t) * np.cos(w) + .45 * np.exp(-2.6 * d[i] * t) * np.cos(w * 1.0004 + .5))
    y /= np.sqrt((a ** 2).sum()); n = min(len(t), round(.12 * SR)); u = t[:n]
    y[:n] += .10 * np.exp(-u / .035) * np.sin(2 * np.pi * 102 * u) + .08 * np.exp(-u / .022) * np.sin(2 * np.pi * 205 * u)          # the box answers the pluck
    y[:n] += .05 * signal.sosfilt(signal.butter(2, [900, 3800], 'band', fs=SR, output='sos'), rng.normal(size=n)) * np.exp(-u / .006)   # skin on the string
    return vel * ends(y, .0022, .07)


def felt(m, seconds, vel, rng):
    """one key of a soft piano: three strings a hair apart, a felt hammer that keeps the high partials low, a quick first decay and a long second one"""
    f = hz(m); t = np.arange(round(seconds * SR)) / SR; h = np.arange(1, max(2, min(26, int(6500 / f))) + 1); fh = f * h * np.sqrt(1 + 3.2e-4 * (f / 262) ** .9 * h * h)
    a = np.abs(np.sin(np.pi * h / 8.3)) / h ** 1.05 * np.exp(-fh / (700 + 900 * vel)); k = (262 / f) ** .45; y = np.zeros(len(t))
    for i in range(len(h)):
        s = 1 + .22 * (h[i] - 1); e = .62 * np.exp(-t * s / (.42 * k)) + .38 * np.exp(-t * s / (2.6 * k))
        y += a[i] * e * sum(np.sin(2 * np.pi * fh[i] * 2 ** (c / 1200) * t) for c in (-.55, .05, .6)) / 3
    y /= np.sqrt((a ** 2).sum()); n = min(len(t), round(.10 * SR)); u = t[:n]
    y[:n] += .045 * signal.sosfilt(signal.butter(2, [120, 620], 'band', fs=SR, output='sos'), rng.normal(size=n)) * np.exp(-u / .018)                     # the hammer lands
    return vel * ends(y, .005, .14)


def mallet(m, seconds=.8):
    t = np.arange(round(seconds * SR)) / SR; f = hz(m)
    return ends(sum(a * np.sin(2 * np.pi * f * p * t) * np.exp(-t / d) for p, a, d in ((1, 1, .25), (4, .13, .12), (10, .025, .055))), .004, .06)


def pads(s, plan, gain, cutoff, release=.5):
    """plan: [(first beat, chord)]; each pad lasts to the next one"""
    for (k, c), (k2, _) in zip(plan, plan[1:]):
        a, b = max(0., s.at(k)), min(s.dur, s.at(k2))
        if b > a: s.add(a, pad([m if m >= 50 else m + 12 for m in CH[c]], min(b - a + .3, s.dur - a), s.rng, cutoff if k >= 0 else 800, release=release), gain * (1 if k >= 0 else .8), 0, .3)


def song_a(s):
    """the little music of the 13o Reel: soft pad, mallet motif, round bass, a light shaker; here on the cuts of R11"""
    dark = [(s.k(0), 'Dm'), (-4, 'Bb'), (-2, 'Asus')]; plan = [(0, 'D'), (4, 'G'), (6, 'A'), (8, 'D'), (12, 'Bm7'), (16, 'G'), (20, 'A'), (24, 'D'), (28, 'G'), (32, 'Em7'), (34, 'A'), (36, 'Dadd9')]
    pads(s, dark + plan + [(s.k(s.dur) + 1, '')], .34, 1500); chord = lambda k: [c for b, c in plan if b <= k + 1e-6][-1]
    R2, L2, D, L3 = (s.k(s.cut[x]) for x in ('R2', 'L2', 'D', 'L3'))
    for k, m in ((-7, 65), (-5.5, 62), (-4, 65), (-1, 64), (-.5, 69)): s.add(s.at(k), mallet(m), .05, .15, .5, 'mallet', m)
    motif = (74, 69, 66, 69)
    for k0, line in ((0, motif), (8, motif[::-1]), (16, (71, 67, 62, 67)), (24, motif), (28, (71, 74, 71, 67)), (32, (67, 71, 67, 64)), (36, (74, 78, 81, 86))):
        for i, m in enumerate(line): s.add(s.at(k0 + i / 2), mallet(m, 1.2 if k0 == 36 else .8), .06 if k0 < 36 else .036, -.2 + .13 * i, .5, 'mallet', m)
    shake = signal.butter(2, [2400, 7200], 'band', fs=SR, output='sos')
    for j in range(2 * s.end):
        k = j / 2; q = j % 8; t = s.at(k); doubt = R2 <= k < L2; desk = D <= k < L3
        if q in (0, 4) and not doubt:
            u = np.arange(round(.8 * SR)) / SR; m = CH[chord(k)][0]; f = hz(m); s.add(t, ends((np.sin(2 * np.pi * f * u) + .3 * np.sin(4 * np.pi * f * u) + .08 * np.sin(6 * np.pi * f * u)) * np.exp(-u / .35)), .085, 0, 0, 'bass', m)
        if not doubt and (desk or j % 2 == 0 or k >= s.end - 4):
            u = np.arange(round(.1 * SR)) / SR; s.add(t, ends(signal.sosfilt(shake, s.rng.normal(size=len(u))) * np.exp(-u / .025), .003, .025), .018 * (1 if j % 2 == 0 else .7), .3, .15)
        if k >= L2 and q in ((0, 4) if desk else (0,)):
            u = np.arange(round(.22 * SR)) / SR; s.add(t, ends(np.sin(2 * np.pi * (45 * u + 45 * .035 * (1 - np.exp(-u / .035)))) * np.exp(-u / .065)), .08)
        if desk and q in (2, 6):
            u = np.arange(round(.065 * SR)) / SR; s.add(t, ends((np.sin(2 * np.pi * 730 * u) + .35 * np.sin(2 * np.pi * 1130 * u)) * np.exp(-u / .012), .001, .012), .018, -.25, .3)
    for t, m in zip(s.steps, (74, 78, 81)): s.add(t, mallet(m), .06, .1, .5, 'mallet', m)      # one note on each of the three steps
    s.light = 6; s.room(.9)
    s.bus *= 10 ** (-4 * np.clip((np.arange(s.n) / SR - s.at(s.end) + .15) / .3, 0, 1) / 20)      # the end card: 4 dB less, as low as the other two


def strings(s, voice, events, gain, wet, ring, pan):
    """events: [(beat, string or lane, midi, velocity)]; a lane sounds until its next note, so nothing blurs"""
    ev = sorted(events); last = {}
    for i, (k, lane, m, v) in enumerate(ev):
        nxt = next((e[0] for e in ev[i + 1:] if e[1] == lane), None); t = s.at(k) + s.rng.normal(0, .004); stop = s.dur if nxt is None else s.at(nxt)
        sec = min(ring, stop - t + .05, s.dur - t); v = float(np.clip(v * (1 + s.rng.normal(0, .05)), .1, 1.2))
        if sec > .08 and t > -.02: s.add(max(0., t), voice(m, sec, v, s.rng), gain, pan(m), wet, voice.__name__, m)


def song_b(s):
    """nylon guitar: thumb on beats 1 and 3, three fingers between, one tune note on top of each half bar"""
    bar = ['D', ('G', 'A'), 'D', 'Bm7', 'G', ('Asus', 'A'), 'D', 'Bm7', 'G', 'D/F#', ('Em7', 'A')]; top = [(66, 69), (71, 69), (66, 62), (62, 66), (67, 71), (69, 64), (66, 69), (71, 66), (67, 62), (69, 66), (67, 64)]
    R2, L2, D, L3 = (s.k(s.cut[x]) for x in ('R2', 'L2', 'D', 'L3')); E = []
    for b, c in enumerate(bar):
        two = c if isinstance(c, tuple) else (c, c)
        for half in (0, 1):
            v = CH[two[half]]; bass = v[0] if half == 0 or isinstance(c, tuple) else (v[1] if v[1] < 54 else v[0]); mid = [x for x in v[1:] if 54 <= x <= 63][-2:] or v[1:3]; k = 4 * b + 2 * half; quiet = R2 <= k < L2; f = .72 if quiet else 1.
            E += [(k, 'thumb', bass, .82 * f), (k + .02, 'e', top[b][half], .80 * f)]
            if not quiet or half == 0: E += [(k + .5, 'g', mid[0], .50 * f), (k + 1, 'b', mid[-1], .58 * f), (k + 1.5, 'g', mid[0], .48 * f)]
    for i, (k, m) in enumerate(((-9, 50), (-8, 57), (-7, 65), (-6, 62), (-5, 57), (-4, 46), (-3.5, 53), (-3, 62), (-2, 45), (-1.5, 55))): E.append((k, 'thumb' if m < 54 else 'gbe'[i % 3], m, .55))      # the dark home: single notes
    E += [(-1, 'b', 62, .6), (-.5, 'e', 64, .7)]                                                                                                                                                            # the light is back: up to the first chord
    for i, m in enumerate((38 + 12, 57, 62, 66, 69, 74)): E.append((s.end + .07 * i, f'last{i}', m, .60 - .03 * i))                                                                                         # the last chord, rolled
    E.append((s.end + 1.5, 'last7', 81, .42))
    strings(s, nylon, E, .5, .22, 2.6, lambda m: (m - 60) / 60)
    pads(s, [(s.k(0), 'Dm'), (-4, 'Bb'), (-2, 'Asus')] + [(4 * b + 2 * h, (c if isinstance(c, tuple) else (c, c))[h]) for b, c in enumerate(bar) for h in ((0, 1) if isinstance(c, tuple) else (0,))] + [(s.end, 'Dadd9'), (s.k(s.dur) + 1, '')], .07, 900)
    s.room(1.0)


def song_c(s):
    """soft piano: open left hand, slow broken chords, a tune that breathes once in each bar"""
    bar = ['D', ('G', 'A'), 'D', 'Bm7', 'G', 'A', 'D', 'G', ('Em7', 'A')]; tune = [((0, 78), (3, 76)), ((0, 74), (2, 73)), ((0, 74),), ((0, 66), (2, 69)), ((0, 74), (3, 71)), ((0, 73), (2, 76)), ((0, 78), (3, 74)), ((0, 74), (2, 71)), ((0, 67), (2, 69), (3, 73))]
    R2, L2 = s.k(s.cut['R2']), s.k(s.cut['L2']); E = []
    for b, c in enumerate(bar):
        two = c if isinstance(c, tuple) else (c, c); quiet = R2 <= 4 * b + 1 < L2
        for half in (0, 1):
            v = CH[two[half]]; k = 4 * b + 2 * half; lo = v[0] if v[0] < 50 else v[0] - 12; mid = [x for x in v if 55 <= x <= 66]; f = .8 if quiet else 1.
            if half == 0 or isinstance(c, tuple): E += [(k, 'l1', lo, .62 * f), (k + .03, 'l2', lo + 7 if two[half] != 'Bm7' else 54, .42 * f)]
            for i, m in enumerate((mid[0], mid[len(mid) // 2], mid[-1])):
                if not (quiet and i == 1): E.append((k + .5 + .5 * i, f'm{i}', m, (.40 + .03 * i) * f))
        for k, m in tune[b]: E.append((4 * b + k + .015, 'top', m, .66 if not quiet else .5))
    for k, m, v in ((-7.5, 62, .42), (-6.5, 65, .42), (-5.5, 69, .46), (-4, 58, .4), (-3, 65, .42), (-2, 57, .4), (-1, 64, .46), (-.5, 69, .5)): E.append((k, 'top' if m > 60 else 'm0', m, v))
    E += [(-7.5, 'l1', 38, .4), (-4, 'l1', 46, .4), (-2, 'l1', 45, .4)]
    for i, m in enumerate((38, 50, 57, 62, 66, 74, 78)): E.append((s.end + .05 * i, f'last{i}', m, .40 - .02 * i))
    E.append((s.end + 1.5, 'last8', 81, .3))
    strings(s, felt, E, .5, .30, 4.0, lambda m: (m - 62) / 70)
    s.room(1.4)


SONGS = {'a': (song_a, 9, 1302026), 'b': (song_b, 11, 2412), 'c': (song_c, 9, 2412)}
if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[2] not in SONGS or Path(sys.argv[3]).exists(): sys.exit(__doc__)
    make, bars, seed = SONGS[sys.argv[2]]; song = Song(sys.argv[1], bars, seed); make(song); song.master(sys.argv[3])
