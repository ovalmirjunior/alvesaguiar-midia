"""FACT: Offline EDL audio mix. python3 -I tools/mix_h13.py r1 [--tag v2].
All outputs are exclusive: mix WAV, mix log and final MP4. No downloaded sounds.
"""
import argparse
import json
import re
import subprocess
from pathlib import Path
import numpy as np
import soundfile as sf

RM = Path(__file__).resolve().parents[1]
ROOT = RM.parent
BUILD = ROOT.parent
FF = '/opt/homebrew/bin/ffmpeg'
SR = 48000


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('reel', choices=['r1'])
    ap.add_argument('--tag', choices=['v2'])
    args = ap.parse_args()
    suffix = '-v2' if args.tag else ''
    rd = ROOT / args.reel
    work = rd / 'work'
    out = rd / 'out'
    video = work / f'video{suffix}.mp4'
    wav = work / f'mix-h13{suffix}.wav'
    logpath = work / f'mix-h13{suffix}.json'
    final = out / f'lino-h13{suffix}.mp4'
    for path in (wav, logpath, final):
        if path.exists():
            raise FileExistsError(f'refuse to overwrite: {path}')
    if not video.is_file():
        raise FileNotFoundError(f'Render muted video first: {video}')
    edl = json.loads((BUILD / 'EDL.json').read_text())
    tw = json.loads((rd / 'src/talk-words.json').read_text())['clips']
    tl = json.loads((RM / 'src' / f'timeline-r1{suffix}.json').read_text())
    assert tl['audio'] == edl['audio'] and tl['sound'] == edl['sound']
    assert tl['durationInFrames'] == edl['durationInFrames']
    fps = edl['fps']
    n = round(edl['durationInFrames'] / fps * SR)
    voice = np.zeros(n)
    logs = []
    decoded = {}
    target_rms = .12
    for piece in edl['audio']:
        clip = piece['clip']
        key = Path(clip).stem
        if clip not in decoded:
            source = rd / clip
            y = np.frombuffer(subprocess.check_output([FF,'-v','error','-i',str(source),'-ac','1','-ar',str(SR),'-f','f32le','-']), np.float32).astype(np.float64)
            a, b = tw[key]['speech']
            speech = y[round(a*SR):round(b*SR)]
            if not len(speech):
                raise ValueError(f'Empty speech window: {clip}')
            measured = float(np.sqrt(np.mean(speech**2)))
            if measured <= 1e-12:
                raise ValueError(f'Silent speech window: {clip}')
            decoded[clip] = (y, measured, target_rms/measured)
        y, measured, gain = decoded[clip]
        i0 = round(piece['fileIn'] / fps * SR)
        i1 = round(piece['fileOut'] / fps * SR)
        seg = y[i0:i1].copy() * gain
        assert len(seg) == i1-i0, f'Source too short: {piece}'
        edge = min(round(.01*SR), len(seg)//2)
        seg[:edge] *= np.linspace(0,1,edge)
        seg[-edge:] *= np.linspace(1,0,edge)
        at = round(piece['start'] / fps * SR)
        assert 0 <= at < at+len(seg) <= n
        voice[at:at+len(seg)] += seg
        logs.append(dict(**piece, speech_window=tw[key]['speech'], speech_rms=measured,
                         gain_db=float(20*np.log10(gain)), edge_fades_ms=10))
    rng = np.random.default_rng(13)
    tt = np.arange(n)/SR
    # FACT: Bed envelope and gain change are parsed from the EDL description.
    desc = edl['sound']['bed']
    start, stop = map(float, re.search(r'Reel ([\d.]+) to ([\d.]+) s', desc).groups())
    margin = float(re.search(r'at least ([\d.]+) dB', desc)[1])
    boost, boost_from, boost_to = map(float, re.search(r'([\d.]+) dB higher from ([\d.]+) s to ([\d.]+) s', desc).groups())
    fade = float(re.search(r'fades ([\d.]+) s', desc)[1])
    pad = sum(np.sin(2*np.pi*hz*tt + phase) for hz, phase in [(130.8128,0),(164.8138,.4),(195.9977,.8)])
    pad /= float(np.sqrt(np.mean(pad**2)))
    envelope = np.clip((tt-start)/fade,0,1) * np.clip((min(stop,n/SR)-tt)/fade,0,1)
    gains = np.full(n, target_rms * 10**(-(margin+boost)/20))
    gains[(tt >= boost_from) & (tt < boost_to)] *= 10**(boost/20)
    # FACT: Even during the raised interval, pad RMS is at least 14 dB below matched speech.
    bed = pad * gains * envelope
    room = np.convolve(rng.normal(0,1,n),np.ones(64)/64,'same')*.004
    mix = voice + bed + room
    events = []

    def add(sound, second, wave):
        at = round(second*SR)
        assert 0 <= at < n, (sound, second)
        count = min(len(wave), n-at)
        mix[at:at+count] += wave[:count]
        events.append(dict(sound=sound, time=second, samples=count))

    def tone(duration, hz, amplitude, decay):
        t = np.arange(round(duration*SR))/SR
        return amplitude*np.sin(2*np.pi*hz*t)*np.exp(-t/decay)*np.minimum(t/.002,1)

    for a, b in edl['sound']['typing']:
        # FACT: Eight seeded taps per EDL interval; the last tap ends at its boundary.
        for second in np.linspace(a,b-.025,8):
            t = np.arange(round(.025*SR))/SR
            add('typing',float(second),rng.normal(0,1,len(t))*.035*np.exp(-t/.004))
    for second in edl['sound']['check']:
        add('check',second,tone(.12,1568,.08,.035)+tone(.12,2093,.05,.045))
    for second in edl['sound']['whoosh']:
        t = np.arange(round(.14*SR))/SR
        noise = np.convolve(rng.normal(0,1,len(t)),np.ones(12)/12,'same')
        add('whoosh',second,noise*.09*np.sin(np.pi*t/.14)**2)
    pops = [c['from'] for c in edl['overlays']['cards']] + [edl['overlays']['ask']['from'],edl['overlays']['endcard']['from']]
    assert pops == tl['popsFrames']
    for frame in pops:
        t = np.arange(round(.09*SR))/SR
        hz = 500+900*t/.09
        add('pop',frame/fps,.25*np.sin(2*np.pi*np.cumsum(hz)/SR)*np.exp(-t/.03)*np.minimum(t/.002,1))
    peak = float(np.abs(mix).max())
    mix *= .89 / (peak+1e-12)
    out.mkdir(exist_ok=True)
    with wav.open('xb') as output:
        sf.write(output,mix,SR,format='WAV',subtype='PCM_24')
    with logpath.open('x') as output:
        json.dump(dict(sr=SR, durationInFrames=edl['durationInFrames'], clips=logs, events=events,
                       bed_description=desc, bed_margin_db=margin, room_tone='lowpassed seeded noise x 0.004',
                       peak_before_normalization=peak, peak_before_loudnorm=.89,
                       loudnorm='I=-14:TP=-1.5:LRA=11'),output,indent=2)
        output.write('\n')
    subprocess.run([FF,'-n','-v','error','-i',str(video),'-i',str(wav),'-map','0:v:0','-map','1:a:0',
                    '-af','loudnorm=I=-14:TP=-1.5:LRA=11','-c:v','copy','-c:a','aac','-b:a','160k',
                    '-ar',str(SR),'-ac','2','-t',f'{n/SR:.9f}','-movflags','+faststart',str(final)],check=True)
    print(f'FACT: MIX {final}: {n/SR:.6f} s, {len(logs)} EDL voice pieces, {len(pops)} pops')


if __name__ == '__main__':
    main()
