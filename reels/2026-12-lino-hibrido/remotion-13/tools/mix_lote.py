"""FACT: Offline own-voice mix; usage: python3 -I tools/mix_lote.py rN [--tag TAG].
Writes rN/out/lino-rN.mp4, refusing every existing output.
"""
import argparse, json, re, subprocess
from pathlib import Path
import numpy as np
import soundfile as sf

RM = Path(__file__).resolve().parents[1]; ROOT = RM.parent
FF = '/opt/homebrew/bin/ffmpeg'; SR = 48000

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('reel'); ap.add_argument('--tag'); args=ap.parse_args(); rn=args.reel
    if not re.fullmatch(r'r[1-9]\d*',rn): ap.error('Expected rN')
    if args.tag is not None and not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]*',args.tag): ap.error('Expected a filename-safe tag')
    suffix=f'-{args.tag}' if args.tag is not None else ''
    rd=ROOT/rn; work=rd/'work'; out=rd/'out'; out.mkdir(exist_ok=True)
    tl=json.loads((RM/'src'/f'timeline-{rn}{suffix}.json').read_text()); tw=json.loads((rd/'src/talk-words.json').read_text())['clips']
    wav=work/f'mix{suffix}.wav'; logpath=work/f'mix{suffix}.json'; final=out/f'lino-{rn}{suffix}.mp4'
    for p in (wav,logpath,final):
        if p.exists(): raise FileExistsError(f'refuse to overwrite: {p}')
    video=work/f'video{suffix}.mp4'
    assert video.is_file(), 'Render muted video first'
    n=round(tl['durationInFrames']/tl['fps']*SR); mix=np.zeros(n); logs=[]
    for s in tl['segments']:
        source=s['clip']
        y=np.frombuffer(subprocess.check_output([FF,'-v','error','-i',source,'-ac','1','-ar',str(SR),'-f','f32le','-']),np.float32).astype(np.float64)
        a,b=tw[s['name']]['speech']; measured=float(np.sqrt(np.mean(y[round(a*SR):round(b*SR)]**2))+1e-12); gain=.12/measured
        i0=round(s['sourceInFrame']/tl['fps']*SR); count=round(s['durFrames']/tl['fps']*SR)
        seg=y[i0:i0+count]*gain
        assert len(seg)==count, s['name']
        edge=min(round(.01*SR),len(seg)//2); seg[:edge]*=np.linspace(0,1,edge); seg[-edge:]*=np.linspace(1,0,edge)
        at=round(s['startFrame']/tl['fps']*SR); mix[at:at+count]+=seg
        logs.append(dict(clip=s['name'],file=source,file_in=i0/SR,file_out=(i0+count)/SR,at=at/SR,speech_rms=measured,gain_db=float(20*np.log10(gain)),audio_picture_offset_ms=0))
    rng=np.random.default_rng(1); mix+=np.convolve(rng.normal(0,1,n),np.ones(64)/64,'same')*.004
    for frame in tl['popsFrames']:
        count=round(.09*SR); tt=np.arange(count)/SR; hz=500+900*tt/.09; pop=.25*np.sin(2*np.pi*np.cumsum(hz)/SR)*np.exp(-tt/.03)
        at=round(frame/tl['fps']*SR); count=min(count,n-at); mix[at:at+count]+=pop[:count]
    peak=float(np.abs(mix).max()); mix*=.89/(peak+1e-12)
    sf.write(wav,mix,SR,subtype='PCM_24')
    logpath.write_text(json.dumps(dict(sr=SR,clips=logs,popsFrames=tl['popsFrames'],peak_before_normalization=peak,peak_before_loudnorm=.89,room_tone='lowpassed seeded noise x 0.004',edge_fades_ms=10,loudnorm='I=-14:TP=-1.5:LRA=11'),indent=1)+'\n')
    subprocess.run([FF,'-n','-v','error','-i',str(video),'-i',str(wav),'-map','0:v:0','-map','1:a:0','-af','loudnorm=I=-14:TP=-1.5:LRA=11','-c:v','copy','-c:a','aac','-b:a','160k','-ar',str(SR),'-ac','2','-t',f'{n/SR:.9f}','-movflags','+faststart',str(final)],check=True)
    print(f'FACT: MIX {final}: {n/SR:.6f} s, {len(logs)} own-voice segments, {len(tl["popsFrames"])} pops')

if __name__=='__main__': main()
