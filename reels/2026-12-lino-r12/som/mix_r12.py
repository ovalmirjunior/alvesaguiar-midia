#!/usr/bin/env python3
"""mix_r12.py <tag> <timeline-r12.json> <out.wav> <out.json> [--voice <folder>] [--music <wav> --under <LU>].
Mix existing voices, optional supplied music and small procedural sound effects. Never overwrite an output.
Without --music the bed is silent. The refusal alert is a nonmusical till sound."""
import argparse, json, sys
from pathlib import Path
import numpy as np
import soundfile as sf
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import RR, FPS, LINES, cues

SR, TARGET = 48000, .12
ap = argparse.ArgumentParser()
for a in ('tag', 'timeline', 'out', 'log'):
    ap.add_argument(a)
ap.add_argument('--voice'); ap.add_argument('--music'); ap.add_argument('--under', type=float, default=15.0)
A = ap.parse_args()
out, log = Path(A.out), Path(A.log)
for p in (out, log):
    if p.exists():
        raise SystemExit(f'new path required: {p}')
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

rng = np.random.default_rng(13)
bed = np.zeros(n)
music = None
if A.music:
    sys.path.insert(0, str(RR / 'musica'))
    from under_voice import bed_from
    bed, music = bed_from(A.music, voice, S, FPS, A.under)
    bed = bed.T  # bed_from returns channels first; soundfile uses samples first.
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


def pop(amp=.13):
    t = np.arange(round(.09 * SR)) / SR
    return amp * np.sin(2 * np.pi * np.cumsum(500 + 900 * t / .09) / SR) * np.exp(-t / .03) * np.minimum(t / .002, 1)


def tap(amp, hz=170, body=.05):
    t = np.arange(round(.16 * SR)) / SR
    return amp * (np.sin(2 * np.pi * hz * t) * np.exp(-t / body) * np.minimum(t / .001, 1) + .35 * band(.16, 300, 2500) * np.exp(-t / .012))


def refusal():
    # A soft two-pulse till alert: peak and RMS stay below half of pop().
    t = np.arange(round(.09 * SR)) / SR
    envelope = np.minimum(t / .008, 1) * np.minimum((.09 - t) / .012, 1)
    pulses = [np.sin(2 * np.pi * hz * t) * envelope for hz in (330, 262)]
    w = np.concatenate((pulses[0], np.zeros(round(.05 * SR)), pulses[1]))
    reference = pop()
    gain = min(.5 * np.abs(reference).max() / np.abs(w).max(),
               .5 * np.sqrt(np.mean(reference ** 2)) / np.sqrt(np.mean(w ** 2)))
    return w * gain


add('till refusal', S['R1']['start'] / FPS, refusal())
# Desk effects follow the same words and motion durations as desk/p02/main.js.
d0 = S['D']['start'] / FPS
W = {k: word('D', 'l3', k)[0] for k in ('nome', 'prova', 'envio', 'guarde')}
report_slide = min(.40, word('D', 'l3', 'consulte')[1] - d0)
envelope_slide = min(.20, W['prova'] - d0)
add('report slides in', d0, slide(report_slide, .034))
add('report stamp', W['nome'], tap(.09, 120, .04))
add('envelope slides in', W['prova'] - envelope_slide, slide(envelope_slide, .028))
add('envelope lands', W['prova'], tap(.065, 200, .03))
add('envelope stamp', W['envio'], tap(.09, 120, .04))
add('letter slides in', W['guarde'] - .05, slide(.45, .036))
for c in tl['cards']:
    if c['id'] != 'hook':
        add('pop ' + c['id'], c['from'] / FPS, pop(.09 if c['id'].startswith('passo') else .12))
add('pop end card', tl['end']['startFrame'] / FPS, pop())
dry = voice + room + fx
mix = dry[:, None] + bed if bed.ndim == 2 else dry + bed
peak = float(np.abs(mix).max())
mix *= .89 / peak
with out.open('xb') as h:
    sf.write(h, mix, SR, format='WAV', subtype='PCM_24')
log.write_text(json.dumps(dict(tag=A.tag, voice=str(vdir), seconds=n / SR, bed_under_speech_db=None if music is None else A.under, peak_before=peak, **({} if music is None else {'music': music}), lines=levels, events=events), indent=1) + '\n')
print(f'PASS MIX {out} {n / SR:.4f} s, {len(events)} effects')
