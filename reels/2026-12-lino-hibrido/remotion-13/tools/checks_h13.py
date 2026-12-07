"""FACT: python3 -I tools/checks_h13.py final.mp4 timeline.json base.mp4 out.json.
Exact all-minus-base pixel check follows checks_lote.py. Every output is exclusive.
"""
import argparse
import hashlib
import json
import math
import re
import subprocess
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
FF = '/opt/homebrew/bin/ffmpeg'
FP = '/opt/homebrew/bin/ffprobe'


def expected_words():
    text = (ROOT / 'script.md').read_text().split('## 2.',1)[1].split('## 3.',1)[0]
    rows = [line.strip('|').split('|') for line in text.splitlines() if re.match(r'^\| c\d+[a-z] \|',line)]
    return ' '.join(row[2].strip() for row in rows).split()


def read_frame(proc, count):
    chunks = []
    remaining = count
    while remaining:
        data = proc.stdout.read(remaining)
        if not data:
            break
        chunks.append(data)
        remaining -= len(data)
    return b''.join(chunks)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    for name in ('final','timeline','base','out'):
        ap.add_argument(name,type=Path)
    args = ap.parse_args()
    sheetpath = args.out.parent / f'{args.final.stem}-sheet.jpg'
    for p in (args.out,sheetpath):
        if p.exists():
            raise FileExistsError(f'refuse to overwrite: {p}')
    tl = json.loads(args.timeline.read_text())
    checks = []

    def result(name, ok, detail):
        checks.append(dict(check=name, status='PASS' if ok else 'FAIL', detail=detail))
        print(f'{"PASS" if ok else "FAIL"} {name}: {json.dumps(detail,ensure_ascii=False)}',flush=True)

    try:
        probe = json.loads(subprocess.check_output([FP,'-v','error','-count_frames','-show_streams','-of','json',str(args.final)],stderr=subprocess.PIPE))
        streams = probe['streams']
        vs = [s for s in streams if s['codec_type']=='video']
        aa = [s for s in streams if s['codec_type']=='audio']
        ok = len(streams)==2 and len(vs)==len(aa)==1
        if ok:
            v = vs[0]
            ok = (v['codec_name'],v['width'],v['height'],v.get('r_frame_rate'),v.get('nb_read_frames')) == ('h264',1080,1920,'24/1','565') and aa[0]['codec_name']=='aac'
        result('C1',ok,[{k:s.get(k) for k in ('codec_type','codec_name','width','height','r_frame_rate','nb_read_frames')} for s in streams])
    except (OSError,ValueError,KeyError,subprocess.CalledProcessError) as e:
        result('C1',False,str(e))
    try:
        segs = tl['segments']
        runs = []
        run = []
        coverage = []
        for frame in range(0,tl['durationInFrames'],tl['fps']):
            matches = [s for s in segs if s['startFrame']<=frame<s['startFrame']+s['durFrames']]
            if len(matches)!=1:
                coverage.append(frame)
            if len(matches)==1 and not matches[0]['people']:
                run.append(dict(frame=frame,segment=matches[0]['name']))
            elif run:
                runs.append(run)
                run = []
        if run:
            runs.append(run)
        long = [(s['name'],s['durFrames']) for s in segs if not s['people'] and s['durFrames']>72]
        result('C2',not coverage and not long and all(len(r)<=3 for r in runs),dict(runs=runs,long_segments=long,uncovered_samples=coverage))
    except (ValueError,KeyError,TypeError) as e:
        result('C2',False,str(e))
    try:
        caps = tl['captions']
        expected = expected_words()
        errors = []
        if len(caps)!=28 or len(expected)!=28 or [c['w'] for c in caps]!=expected:
            errors.append('28 words / script section 2 order or spelling')
        tw = json.loads((ROOT/'r1/src/talk-words.json').read_text())['clips']
        flat = [(n,cid,who,w,a,b) for n,clip in tw.items() for cid,who,words in clip['lines'] for w,a,b in words]
        edl = json.loads((ROOT.parent/'EDL.json').read_text())
        if tl['audio']!=edl['audio']:
            errors.append('timeline audio differs from EDL')
        for i,c in enumerate(caps):
            pieces = [p for p in edl['audio'] if Path(p['clip']).stem==c['seg'] and
                      p['start']<=c['from']<c['to']<=p['start']+p['fileOut']-p['fileIn']]
            if len(pieces)!=1:
                errors.append(f'caption {i} outside voice piece')
                continue
            n,cid,who,w,a,b = flat[i]
            p = pieces[0]
            exact = p['start']+a*tl['fps']-p['fileIn']-.03*tl['fps']
            if (c['seg'],c['clip'],c['w'],c['fa'],c['fb'])!=(n,cid,w,a,b) or abs(c['from']-exact)>.500001:
                errors.append(f'caption {i} timestamp/provenance')
            if i and c['from']<caps[i-1]['to']:
                errors.append(f'caption {i} overlaps previous word')
        result('C4',not errors,dict(captions=len(caps),script_words=len(expected),errors=errors))
    except (OSError,ValueError,KeyError,IndexError,TypeError) as e:
        result('C4',False,str(e))
    # FACT: Decode both streams exhaustively, rather than sampling the zone test.
    procs = []
    try:
        w,h = tl['width'],tl['height']
        assert (w,h)==(1080,1920), 'Expected 1080x1920 timeline'
        for path in (args.final,args.base):
            procs.append(subprocess.Popen([FF,'-v','error','-i',str(path),'-an','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE))
        z = tl['safeZones']
        outside = np.ones((h,w),dtype=bool)
        outside[z['textY'][0]:z['textY'][1]+1,:] = False
        outside[z['iconY'][0]:z['iconY'][1]+1,z['rightExclusive']:] = True
        firsts = {s['startFrame'] for s in tl['segments']}
        maximum, maxframe, frames = -1., -1, 0
        white_breaks, first_ratios, zone_breaks = [], [], []
        while True:
            buffers = [read_frame(p,w*h*3) for p in procs]
            if not any(buffers):
                break
            if any(len(b)!=w*h*3 for b in buffers):
                raise ValueError(f'Unequal or partial video frames at frame {frames}')
            a,b = [np.frombuffer(data,np.uint8).reshape(h,w,3) for data in buffers]
            # FACT: Full-range Rec.709 luma calculated from decoded RGB.
            luma = .2126*a[:,:,0]+.7152*a[:,:,1]+.0722*a[:,:,2]
            ratio = float(np.count_nonzero(luma>=235)/(w*h))
            if ratio>maximum:
                maximum,maxframe = ratio,frames
            if frames in firsts:
                first_ratios.append(dict(frame=frames,share=ratio))
            if ratio>=.20 or (frames in firsts and ratio>=.05):
                white_breaks.append(dict(frame=frames,share=ratio))
            delta = np.max(np.abs(a.astype(np.int16)-b.astype(np.int16)),axis=2)[outside]
            count = int(np.count_nonzero(delta))
            if count:
                zone_breaks.append(dict(frame=frames,exact_pixels=count,over24_pixels=int(np.count_nonzero(delta>24))))
            frames += 1
        codes = [p.wait() for p in procs]
        complete = frames==tl['durationInFrames']==565 and codes==[0,0]
        result('C3',complete and not white_breaks,dict(frames=frames,maximum=maximum,frame=maxframe,first_frames=first_ratios,breaks=white_breaks,decoder_codes=codes))
        result('C5',complete and not zone_breaks,dict(frames=frames,safeZones=z,breaks=zone_breaks,decoder_codes=codes))
    except (OSError,ValueError,KeyError,AssertionError) as e:
        result('C3',False,str(e))
        result('C5',False,str(e))
    finally:
        for p in procs:
            if p.poll() is None:
                p.terminate()
            if p.stdout:
                p.stdout.close()
            p.wait()
    try:
        count = math.ceil(tl['durationInFrames']/tl['fps'])
        cols,cellw,cellh = 6,180,320
        sheet = Image.new('RGB',(cols*cellw,math.ceil(count/cols)*(cellh+24)),'#10203a')
        draw = ImageDraw.Draw(sheet)
        for second in range(count):
            data = subprocess.check_output([FF,'-v','error','-ss',str(second),'-i',str(args.final),'-frames:v','1','-vf',f'scale={cellw}:{cellh}','-f','rawvideo','-pix_fmt','rgb24','-'])
            im = Image.frombytes('RGB',(cellw,cellh),data)
            x,y = (second%cols)*cellw,(second//cols)*(cellh+24)
            sheet.paste(im,(x,y))
            draw.text((x+5,y+cellh+3),f'{second}s',fill='white')
        with sheetpath.open('xb') as output:
            sheet.save(output,format='JPEG',quality=92)
        result('C6',True,dict(frames=count,path=str(sheetpath.resolve()),sha256=hashlib.sha256(sheetpath.read_bytes()).hexdigest()))
    except (OSError,ValueError,KeyError,subprocess.CalledProcessError) as e:
        result('C6',False,str(e))
    with args.out.open('x') as output:
        json.dump(dict(final=str(args.final.resolve()),timeline=str(args.timeline.resolve()),base=str(args.base.resolve()),checks=checks),output,indent=2,ensure_ascii=False)
        output.write('\n')
    return int(any(c['status']=='FAIL' for c in checks))


if __name__ == '__main__':
    sys.exit(main())
