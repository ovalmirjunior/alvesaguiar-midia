"""levels.py: K-weighted loudness helpers (ITU-R BS.1770, 48 kHz) for the music under the voice. Run alone, it measures two references:
the Reel of the 13o whose music the OP liked (2026-11-19: "gostei da musiquinha ao fundo"), and the bed of film v02 of R11, both on full range and through a phone speaker (high-pass 400 Hz, 4th order)."""
import subprocess, sys
import numpy as np
import soundfile as sf
from scipy import signal
SR = 48000
FF = '/opt/homebrew/bin/ffmpeg'


def load(path):
    """any file -> mono float at 48 kHz"""
    r = subprocess.run([FF, '-v', 'error', '-nostdin', '-i', str(path), '-map', '0:a:0', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(float)


def kw(y):
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], y)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y)


def phone(y):
    return signal.sosfilt(signal.butter(4, 400, 'high', fs=SR, output='sos'), y)


def level(y, mask=None):
    """loudness of the marked samples (K-weighted, no gate)"""
    z = kw(y); z = z if mask is None else z[mask[:len(z)]]
    return -.691 + 10 * np.log10(max(1e-20, float(np.mean(z ** 2))))


def active(y, hop=960, floor=-30):
    """samples of the 20 ms frames within `floor` dB of the loudest frame"""
    m = len(y) // hop; r = np.sqrt((y[:m * hop].reshape(m, hop) ** 2).mean(1)); on = r > r.max() * 10 ** (floor / 20)
    return np.concatenate([np.repeat(on, hop), np.zeros(len(y) - m * hop, bool)])


if __name__ == '__main__':
    M = '/Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-11-13o-r2/out/'
    w, o, mus = load(M + 'reel13o2-v2.mp4'), load(M + 'reel13o2-sem-musica-v2.mp4'), load(M + 'music.wav')
    n = min(map(len, (w, o))); w, o = w[:n], o[:n]
    # the film without music, scaled to fit the film with music where the voice is loud
    v = active(o, floor=-18); a = float(np.dot(w[v], o[v]) / np.dot(o[v], o[v])); rest = w - a * o
    c = np.corrcoef(rest[:min(n, len(mus))], mus[:min(n, len(mus))])[0, 1]
    voice = active(o, floor=-25); quiet = ~active(o, floor=-45); tail = np.zeros(n, bool); tail[int(41.9 * SR):int(43.6 * SR)] = True
    print(f'13o Reel: scale {a:.4f}, the rest correlates {c:.3f} with music.wav')
    for name, f in (('full range', lambda x: x), ('phone 400 Hz up', phone)):
        lv, lm, lt = level(f(a * o), voice), level(f(rest), voice), level(f(rest), tail)
        print(f'  {name}: voice {lv:.1f} LUFS, music under the voice {lm:.1f} ({lm - lv:+.1f}), music alone on the end card {lt:.1f} ({lt - lv:+.1f})')
    R = '/Users/valmirjunior/dev/vision/scratch/lino-r11/'
    f2 = load(R + 'D/out/v1/v02/lino-r11-v1.mp4'); n = len(f2); tt = np.arange(n) / SR
    voice = active(f2, floor=-25)
    end = np.zeros(n, bool); end[int(33.4 * SR):int(34.7 * SR)] = True      # end card, after its pop
    for name, f in (('full range', lambda x: x), ('phone 400 Hz up', phone)):
        lv, le = level(f(f2), voice), level(f(f2), end)
        print(f'R11 v02, {name}: voice {lv:.1f} LUFS, bed and room alone on the end card {le:.1f} ({le - lv:+.1f})')
