#!/usr/bin/env python3
"""mix_r11.py <tag> <timeline-r11.json> <out.wav> <out.json> [--fall s] [--rise s] [--voice <folder>] [--music <wav> --under <LU>]: the lines at their places, a quiet bed and small effects made in code.
Port of lino-r10 mix_r10.py. It does not touch the video: final_loudness.py of the reel-mesa skill does. No output is overwritten.
--fall: the light starts to go out; --rise: it starts to come back (seconds of the Reel). Default: from the word "conta" of line r1 and the last syllable of "religar" of line r2, as in night-1224/a/p11 power.js.
--music: a soundtrack of the exact length (48 kHz stereo) in the place of the three tones of the bed; --under: how far it stands under the voice on a phone (musica/under_voice.py). The mix is stereo then. Without --music nothing changes. (STARK, 2026-12-24)"""
import argparse, json, math, sys, wave
from pathlib import Path
import numpy as np
import soundfile as sf
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import RR, FPS, LINES, cues

SR, TARGET, BED_DB = 48000, .12, 18.0
ap = argparse.ArgumentParser()
for a in ('tag', 'timeline', 'out', 'log'):
    ap.add_argument(a)
ap.add_argument('--fall', type=float); ap.add_argument('--rise', type=float); ap.add_argument('--voice'); ap.add_argument('--music'); ap.add_argument('--under', type=float, default=15.0)
A = ap.parse_args()
out, log = Path(A.out), Path(A.log)
for p in (out, log):
    if not p.is_absolute() or p.exists():
        raise SystemExit(f'new absolute path required: {p}')
q, tl = cues(A.tag), json.loads(Path(A.timeline).read_text())
if tl['durationInFrames'] != q['total'] or tl['tag'] != A.tag:
    raise SystemExit('timeline and cues differ')
S = q['shots']
n = round(q['total'] / FPS * SR)
vdir = Path(A.voice) if A.voice else RR / 'voz' / A.tag


def word(shot, line, text):
    hits = [w for w in S[shot]['words'] if w[3] == line and w[0].strip(',.!?:').lower() == text]
    if len(hits) != 1:
        raise SystemExit(f'word {text!r} of {line}: {len(hits)} hits')
    base = S[shot]['start'] / FPS
    return base + hits[0][1], base + hits[0][2]


conta, religar = word('R1', 'r1', 'conta'), word('R1', 'r2', 'religar')      # the light goes out on the first "conta" (line r1), not on the one of line r2 (repair of STARK, 2026-12-24)
fall = A.fall if A.fall is not None else (math.ceil(conta[0] * FPS) - 1) / FPS
rise = A.rise if A.rise is not None else (math.ceil((religar[0] + .42 * (religar[1] - religar[0])) * FPS) - 1) / FPS

voice, levels = np.zeros(n), {}
for k in LINES:
    y, sr = sf.read(vdir / f'{k}.wav')
    if sr != SR or y.ndim != 1:
        raise SystemExit(f'voice format {k}')
    fr_ = y[:len(y) // 960 * 960].reshape(-1, 960)                    # level over the sounding 20 ms frames only, so a pause does not raise a line
    r = np.sqrt((fr_ ** 2).mean(1)); active = fr_[r > r.max() * 10 ** (-30 / 20)]
    g = TARGET / np.sqrt(np.mean(active ** 2)); y = y * g
    peak = np.abs(y).max()
    if peak > .9:                                                     # a soft knee for the rare high peak, the level stays
        y = np.where(np.abs(y) > .6, np.sign(y) * (.6 + .3 * np.tanh((np.abs(y) - .6) / .3)), y)
    i = round(q['voice'][k] * SR)
    if i + len(y) > n:
        raise SystemExit(f'line {k} ends after the Reel')
    voice[i:i + len(y)] += y
    levels[k] = dict(at=q['voice'][k], seconds=round(len(y) / SR, 3), gain_db=round(float(20 * np.log10(g)), 2))

rng, tt = np.random.default_rng(13), np.arange(n) / SR
pad = sum(np.sin(2 * np.pi * hz * tt + ph) for hz, ph in [(130.8128, 0), (164.8138, .4), (195.9977, .8)])
bed = pad / np.sqrt(np.mean(pad ** 2)) * TARGET * 10 ** (-BED_DB / 20) * np.clip(tt / .3, 0, 1) * np.clip((n / SR - tt) / .3, 0, 1)
# the bed steps back while the home has no power, so that the fall is heard
dip = np.clip((tt - fall) / .12, 0, 1) * (1 - np.clip((tt - rise) / .12, 0, 1))
bed *= 1 - .6 * dip
music = None
if A.music:
    sys.path.insert(0, str(RR / 'musica'))
    from under_voice import bed_from
    bed, music = bed_from(A.music, voice, S, FPS, A.under)
room = np.convolve(rng.normal(0, 1, n), np.ones(64) / 64, 'same') * .004
fx, events = np.zeros(n), []


def band(seconds, lo, hi):
    m = round(seconds * SR)
    f = np.fft.rfft(rng.normal(0, 1, m)); hz = np.fft.rfftfreq(m, 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(hz, 1)) ** 4) / (1 + (hz / hi) ** 4)
    w = np.fft.irfft(f, m)
    return w / np.sqrt(np.mean(w ** 2))


def add(name, at, w):
    i = round(at * SR)
    if not 0 <= i or i + len(w) > n:
        raise SystemExit(f'effect outside the Reel: {name} {at}')
    fx[i:i + len(w)] += w
    events.append(dict(sound=name, time=round(at, 3), seconds=round(len(w) / SR, 3), rms_under_speech_db=round(float(20 * np.log10(np.sqrt(np.mean(w ** 2)) / TARGET)), 1)))


def slide(seconds, amp):
    t = np.linspace(0, 1, round(seconds * SR))
    return band(seconds, 500, 3800) * amp * np.sin(np.pi * t ** .7) ** 2


def pen(seconds, amp):
    t = np.linspace(0, 1, round(seconds * SR))
    return band(seconds, 1800, 6500) * amp * np.clip(np.minimum(t, 1 - t) / .08, 0, 1) * (.7 + .3 * np.sin(2 * np.pi * seconds * 9 * t + .7))


def pop(amp=.13):
    t = np.arange(round(.09 * SR)) / SR
    return amp * np.sin(2 * np.pi * np.cumsum(500 + 900 * t / .09) / SR) * np.exp(-t / .03) * np.minimum(t / .002, 1)


def tap(amp, hz=170, body=.05):
    t = np.arange(round(.16 * SR)) / SR
    return amp * (np.sin(2 * np.pi * hz * t) * np.exp(-t / body) * np.minimum(t / .001, 1) + .35 * band(.16, 300, 2500) * np.exp(-t / .012))


def switch(amp=.11):          # two hard parts of a breaker, 14 ms apart
    t = np.arange(round(.06 * SR)) / SR
    one = band(.06, 900, 5500) * np.exp(-t / .004) + .8 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / .012)
    w = one.copy(); d = round(.014 * SR); w[d:] += .6 * one[:-d]
    return amp * w * np.minimum(t / .0005, 1)


def hum_fall(amp=.085, seconds=.75):      # the hum of the fridge runs down
    t = np.arange(round(seconds * SR)) / SR
    ph = 2 * np.pi * np.cumsum(120 * np.exp(-t / .5)) / SR
    return amp * (np.sin(ph) + .5 * np.sin(2 * ph) + .25 * np.sin(3 * ph)) * np.exp(-t / .28) * np.minimum(t / .01, 1) * np.clip((seconds - t) / .05, 0, 1)


def hum_rise(amp=.035, seconds=.55):
    t = np.arange(round(seconds * SR)) / SR
    ph = 2 * np.pi * np.cumsum(120 - 70 * np.exp(-t / .12)) / SR
    return amp * (np.sin(ph) + .4 * np.sin(2 * ph)) * np.minimum(t / .08, 1) * np.clip((seconds - t) / .3, 0, 1)


add('switch, light out', fall, switch()); add('hum falls', fall + .02, hum_fall())
add('switch, light back', rise, switch()); add('hum comes back', rise + .02, hum_rise())

# the desk: the times are those of D/desk/plan.js, from the words of l3
d0 = S['D']['start'] / FPS
W = {k: word('D', 'l3', k)[0] for k in ('reclame', 'dois', 'guarde')}
escrito_end = word('D', 'l3', 'escrito')[1]
add('sheet slides in', d0, slide(.40, .034))
span = max(.45, escrito_end - W['reclame'])
for i in range(3):
    add(f'pen, line {i + 1}', W['reclame'] + i * span / 3, pen(span / 3 * .75, .018))
for i, at in enumerate((W['dois'], W['dois'] + .25)):
    add(f'receipt {i + 1} slides', at - .20, slide(.20, .028))
    add(f'receipt {i + 1} lands', at, tap(.065, 200, .03))
    add(f'stamp {i + 1}', at + .12, tap(.09, 120, .04))
add('letter slides in', W['guarde'] - .05, slide(.45, .036))
for c in tl['cards']:
    if c['id'] != 'hook':
        add('pop ' + c['id'], c['from'] / FPS, pop(.09 if c['id'].startswith('passo') else .12))
add('pop end card', tl['end']['startFrame'] / FPS, pop())
mix = voice + bed + room + fx
peak = float(np.abs(mix).max())
mix *= .89 / peak
with out.open('xb') as h:
    sf.write(h, mix.T, SR, format='WAV', subtype='PCM_24')      # .T of a mono mix is the mix itself
log.write_text(json.dumps(dict(tag=A.tag, voice=str(vdir), seconds=n / SR, fall_s=fall, rise_s=rise, bed_under_speech_db=BED_DB if music is None else None, peak_before=peak, **({} if music is None else {'music': music}), lines=levels, events=events), indent=1) + '\n')
print(f'PASS MIX {out} {n / SR:.4f} s, {len(events)} effects, light out {fall:.3f} s, back {rise:.3f} s')
