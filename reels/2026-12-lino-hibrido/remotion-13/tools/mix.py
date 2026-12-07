# reel-13o-lino3d r3 sound and mux (assembly.md section 3, without atempo), run after `npx remotion render` (video only, muted).
# Voices: c1n (ElevenLabs brian mp3) at 0.15 s under s1; s2 to s6 the talking clips' own audio over exactly their picture segments,
# so lip sync holds by construction (s4 keeps its 0.04 s audio tail past the last video frame, for the end of "fixo.").
# Per-clip RMS match over each clip's speech window (src/talk-words.json), 10 ms edge fades, a very low room tone, a short pop on each
# overlay entry, peak 0.89, then `loudnorm=I=-14:TP=-1.5:LRA=11` and AAC 160k with the Mac ffmpeg.
# usage: python3 -I tools/mix.py      writes ../work/r3/mix.wav, ../work/r3/mix.json and ../out/reel13o3d-r3.mp4; refuses to overwrite.
import json, os, subprocess, sys
import numpy as np, soundfile as sf

H = os.path.dirname(os.path.abspath(__file__)); RM = os.path.dirname(H); R = os.path.dirname(RM)
WORK = os.path.join(R, 'work', 'r3'); OUT = os.path.join(R, 'out'); FF = '/opt/homebrew/bin/ffmpeg'; SR = 48000
TL = json.load(open(os.path.join(RM, 'src', 'timeline.json'), encoding='utf-8'))
TW = json.load(open(os.path.join(R, 'src', 'talk-words.json'), encoding='utf-8'))['clips']
def new(p):
    if os.path.exists(p): sys.exit(f'refuse: {p} exists')
    return p
def dec(f):
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout,
                         np.float32).astype(np.float64)
rms = lambda x: float(np.sqrt(np.mean(x ** 2)) + 1e-12)
def edge(y, fin=0.010, fout=0.010):
    y = y.copy(); a = int(fin * SR); b = int(fout * SR)
    if a: y[:a] *= np.linspace(0, 1, a)
    if b: y[-b:] *= np.linspace(1, 0, b)
    return y

DUR = TL['durationS']; N = int(round(DUR * SR)); mix = np.zeros(N); TARGET = 0.12; log = []
def place(y, t0):
    i = int(round(t0 * SR)); n = min(len(y), N - i); mix[i:i + n] += y[:n]

# c1n under s1: from 0.15 s to the end of the s1 segment
s1 = TL['segments'][0]; y = dec(os.path.join(R, TW['s1']['audio'])); a, b = TW['s1']['speech']
g = TARGET / rms(y[int(a * SR):int(b * SR)]); seg = y[:int(round((s1['endS'] - TL['c1nAt']) * SR))]
place(edge(seg * g, 0.0, 0.020), TL['c1nAt'])
log.append(dict(clip='c1n', file=TW['s1']['audio'], at=TL['c1nAt'], file_in=0.0, file_out=round(len(seg) / SR, 4), gain_db=round(20 * np.log10(g), 2)))
# talking clips: own audio over the picture segment
for s in TL['segments'][1:]:
    y = dec(os.path.join(R, TW[s['name']]['file'])); a, b = TW[s['name']]['speech']
    g = TARGET / rms(y[int(a * SR):int(b * SR)])
    i0 = int(round(s['inS'] * SR)); i1 = len(y) if s['name'] == 's4' else int(round(s['outS'] * SR))
    place(edge(y[i0:i1] * g, 0.010, 0.015 if s['name'] == 's4' else 0.010), s['startS'])
    log.append(dict(clip=s['name'], file=TW[s['name']]['file'], at=s['startS'], file_in=round(i0 / SR, 4), file_out=round(i1 / SR, 4), gain_db=round(20 * np.log10(g), 2)))
rng = np.random.default_rng(1); tone = np.convolve(rng.normal(0, 1, N), np.ones(64) / 64, 'same') * 0.004
def pop(t, gain=0.25):
    n = int(0.09 * SR); tt = np.arange(n) / SR; f = 500 + 900 * tt / 0.09
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.03); place(gain * y, t)
POPS = [round(p / TL['fps'], 4) for p in TL['popsFrames']]
for p in POPS: pop(p)
audio = mix + tone; peak = float(np.abs(audio).max()); audio = audio / (peak + 1e-9) * 0.89
os.makedirs(WORK, exist_ok=True)
sf.write(new(os.path.join(WORK, 'mix.wav')), audio, SR, subtype='PCM_24')
json.dump(dict(dur=DUR, sr=SR, target_rms=TARGET, clips=log, pops_s=POPS, peak_before_norm=round(peak, 4), room_tone='lowpassed noise x 0.004'),
          open(new(os.path.join(WORK, 'mix.json')), 'w'), indent=1)
final = new(os.path.join(OUT, 'reel13o3d-r3.mp4'))
subprocess.run([FF, '-v', 'error', '-i', os.path.join(WORK, 'video.mp4'), '-i', os.path.join(WORK, 'mix.wav'), '-map', '0:v', '-map', '1:a',
                '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2',
                '-t', f'{DUR:.6f}', '-movflags', '+faststart', final], check=True)
print('final', final, 'dur', DUR)
