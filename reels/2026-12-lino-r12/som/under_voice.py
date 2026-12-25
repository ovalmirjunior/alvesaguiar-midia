"""under_voice.py: puts a finished soundtrack under the voice. bed_from() gives the track at its place in the mix: it steps back while a line is spoken and comes up a little in the pauses and on the end card.
The level is set by what a phone plays (K-weighted, high-pass 400 Hz): under the words the music stands `under` LU below the voice."""
import hashlib, sys
from pathlib import Path
import numpy as np
import soundfile as sf
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from levels import SR, active, level, phone


def steps(n, spans, up=3.0, attack=.25, release=.55):
    """gain in dB over time: 0 while a line is spoken, `up` in the open, with round ramps: down before the first word, up after the last one"""
    t, soft = np.arange(n) / SR, lambda x: (1 - np.cos(np.pi * np.clip(x, 0, 1))) / 2
    g = np.full(n, up)
    for a, b in spans:
        g = np.minimum(g, up * (1 - soft((t - (a - attack)) / (attack - .03)) * (1 - soft((t - b - .05) / release))))
    return g


def bed_from(path, voice, shots, fps, under, up=3.0):
    m, sr = sf.read(path, always_2d=True)
    if sr != SR or m.shape != (len(voice), 2): raise SystemExit(f'music {path}: {sr} Hz {m.shape}, wanted {SR} Hz and {len(voice)} x 2')
    lines = {}
    for s in shots.values():
        for w in s.get('words', []):
            a, b = s['start'] / fps + w[1], s['start'] / fps + w[2]; x = lines.get(w[3]); lines[w[3]] = (a, b) if x is None else (min(a, x[0]), max(b, x[1]))
    y = m.T * 10 ** (steps(len(voice), lines.values(), up) / 20); mono = y.mean(0); on = active(voice, floor=-25)
    full = lambda x: x
    gain = level(phone(voice), on) - under - level(phone(mono), on); y = y * 10 ** (gain / 20); mono = y.mean(0)
    open_ = np.ones(len(voice), bool)
    for a, b in lines.values(): open_[max(0, int((a - .25) * SR)):int((b + .6) * SR)] = False
    say = lambda f, k: round(level(f(mono), k) - level(f(voice), on), 1)
    return y, dict(file=str(path), sha256=hashlib.sha256(Path(path).read_bytes()).hexdigest(), under_voice_phone_lu=say(phone, on), under_voice_full_lu=say(full, on), in_the_open_phone_lu=say(phone, open_), in_the_open_full_lu=say(full, open_), step_up_db=up)
