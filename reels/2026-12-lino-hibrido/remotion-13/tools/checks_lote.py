"""FACT: Offline checks; python3 -I tools/checks_lote.py rN [--tag TAG] [--static-only].
Pixel diff is exhaustive over decoded render frames, including the end card.
Reports exact differences and a separate >24/255 diagnostic for H.264 noise.
"""
import argparse, hashlib, json, math, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from prep_lote import script_rows

RM=Path(__file__).resolve().parents[1]; ROOT=RM.parent
FF='/opt/homebrew/bin/ffmpeg'; FP='/opt/homebrew/bin/ffprobe'

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('reel'); ap.add_argument('--tag'); ap.add_argument('--static-only',action='store_true'); args=ap.parse_args(); rn=args.reel
    if not re.fullmatch(r'r[1-9]\d*',rn): ap.error('Expected rN')
    if args.tag is not None and not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]*',args.tag): ap.error('Expected a filename-safe tag')
    suffix=f'-{args.tag}' if args.tag is not None else ''
    rd=ROOT/rn; work=rd/'work'; tl=json.loads((RM/'src'/f'timeline-{rn}{suffix}.json').read_text()); tw=json.loads((rd/'src/talk-words.json').read_text())['clips']; failures=[]; lines=[]
    def result(name,ok,detail):
        line=f'{"PASS" if ok else "FAIL"} {name}: {detail}'; print(line,flush=True); lines.append(line)
        if not ok: failures.append(name)
    ztext=(ROOT/'r1/assembly.md').read_text().split('## 2.')[0]
    assert 'y 260 to 1700' in ztext and 'x below 886' in ztext and 'y 940 to 1846' in ztext
    def safe(box):
        x0,y0,x1,y1=box
        return 0<=x0<x1<=1080 and 260<=y0<y1<=1700 and not (y1>=940 and y0<=1846 and x1>=886)
    boxes=[(f'bubble:{i}',b['box']) for i,b in enumerate(tl.get('bubbles',[tl['bubble']]))]+[('badge',tl['badge']['box'])]+[(c['id'],c['box']) for c in tl['cards']]+[(f'caption:{i}',c['box']) for i,c in enumerate(tl['captions'])]+[(f'end:{i}',box) for i,box in enumerate(tl['end']['boxes'])]
    if tl['cross']: boxes.append(('cross',tl['cross']['box']))
    bad=[name for name,box in boxes if not safe(box)]
    result('zones-boxes',not bad,f'{len(boxes)} boxes, {len(bad)} outside Z1/Z2; {bad}')
    segs={s['name']:s for s in tl['segments']}; flat=[(n,cid,who,w,a,b) for n in tw for cid,who,ws in tw[n]['lines'] for w,a,b in ws]
    expected=' '.join(r[2] for r in script_rows((rd/'script.md').read_text())).split(); caps=tl['captions']; errors=[]
    if [c['w'] for c in caps]!=expected: errors.append('script order/spelling')
    if len(caps)!=len(flat): errors.append('word count')
    maxdelta=0
    for i,(c,x) in enumerate(zip(caps,flat)):
        n,cid,who,w,a,b=x; s=segs[n]; exact=s['startFrame']+a*tl['fps']-s['sourceInFrame']-.03*tl['fps']; delta=abs(c['from']-exact); maxdelta=max(maxdelta,delta)
        if c['w']!=w or c['clip']!=cid or c['seg']!=n or delta>.500001: errors.append(f'word {i}')
        if not c['from']<c['to']<=s['startFrame']+s['durFrames']: errors.append(f'word span {i}')
        if i and c['from']<caps[i-1]['to']: errors.append(f'overlap {i}')
    result('caption-sync',not errors,f'{len(caps)}/{len(expected)} words in script order, max rounding error {maxdelta:.6f} frames, {len(errors)} errors')
    total=sum(s['durFrames'] for s in tl['segments'])+tl['end']['durFrames']; continuous=all(s['startFrame']==sum(t['durFrames'] for t in tl['segments'][:i]) for i,s in enumerate(tl['segments']))
    result('segment-sum',total==tl['durationInFrames'] and continuous,f'{total}={tl["durationInFrames"]} frames, {total/tl["fps"]:.6f} s')
    for s in tl['segments']:
        if s['reused']:
            row=next(r for r in __import__('prep_lote').table(__import__('prep_lote').section((rd/'shots.md').read_text(),1)) if r[0]==s['name'])
            expect=(round(float(row[6])*tl['fps']),round(float(row[7])*tl['fps']))
            result('reused-cut',(s['sourceInFrame'],s['sourceOutFrame'])==expect,f'{s["name"]}: [{s["sourceInFrame"]},{s["sourceOutFrame"]}) expected [{expect[0]},{expect[1]})')
    holds=[(c['id'],c['to']-c['from'],48 if c['id']=='send-ask' else 29) for c in tl['cards']]
    result('card-holds',all(n>=minimum for _,n,minimum in holds),str(holds)+' frames')
    if args.static_only:
        return int(bool(failures))
    final=rd/'out'/f'lino-{rn}{suffix}.mp4'
    try:
        probe=json.loads(subprocess.check_output([FP,'-v','error','-show_streams','-show_format','-of','json',str(final)],stderr=subprocess.PIPE)); streams=probe['streams']; vs=[s for s in streams if s['codec_type']=='video']; aa=[s for s in streams if s['codec_type']=='audio']; dur=float(probe['format']['duration']); target=tl['durationInFrames']/tl['fps']
        ok=len(streams)==2 and len(vs)==len(aa)==1 and vs[0]['codec_name']=='h264' and (vs[0]['width'],vs[0]['height'],vs[0]['r_frame_rate'])==(1080,1920,'24/1') and aa[0]['codec_name']=='aac' and abs(dur-target)<=.10
        result('ffprobe',ok,f'{len(vs)} video/{len(aa)} audio; {[(s["codec_name"],s.get("width"),s.get("height"),s.get("r_frame_rate")) for s in streams]}; duration {dur:.6f}, target {target:.6f}, delta {abs(dur-target):.6f} s')
    except (OSError,subprocess.CalledProcessError) as e: result('ffprobe',False,str(e))
    # Decode independently; no writes to source renders. Strict count is used for PASS.
    video=work/f'video{suffix}.mp4'; base=work/f'base{suffix}.mp4'; w=1080; h=1920; bytes_per=w*h*3
    try:
        procs=[subprocess.Popen([FF,'-v','error','-i',str(p),'-an','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE) for p in (video,base)]
        outside=np.ones((h,w),dtype=bool); outside[260:1701,:]=False; outside[940:1847,886:]=True
        exact_bad=significant_bad=frames=exact_pixels=significant_pixels=0
        while True:
            buffers=[]
            for proc in procs:
                chunks=[]; remaining=bytes_per
                while remaining:
                    chunk=proc.stdout.read(remaining)
                    if not chunk: break
                    chunks.append(chunk); remaining-=len(chunk)
                buffers.append(b''.join(chunks))
            if not buffers[0] and not buffers[1]: break
            if any(len(b)!=bytes_per for b in buffers): raise ValueError(f'Unequal/partial streams at frame {frames}')
            a,b=[np.frombuffer(v,np.uint8).reshape(h,w,3) for v in buffers]; delta=np.max(np.abs(a.astype(np.int16)-b.astype(np.int16)),axis=2); changed=delta[outside]; ne=int(np.count_nonzero(changed)); ns=int(np.count_nonzero(changed>24)); exact_bad+=bool(ne); significant_bad+=bool(ns); exact_pixels+=ne; significant_pixels+=ns; frames+=1
        codes=[p.wait() for p in procs]
        result('zones-pixels',exact_bad==0 and frames==tl['durationInFrames'] and codes==[0,0],f'{frames}/{tl["durationInFrames"]} frames; outside exact {exact_bad} frames/{exact_pixels} pixels; >24/255 {significant_bad} frames/{significant_pixels} pixels')
    except (OSError,ValueError) as e: result('zones-pixels',False,str(e))
    try:
        sheetpath=work/f'sheet-1fps{suffix}.jpg'
        if sheetpath.exists(): raise FileExistsError(f'refuse to overwrite: {sheetpath}')
        count=math.ceil(tl['durationInFrames']/tl['fps']); cols=6; cellw=180; cellh=342; sheet=Image.new('RGB',(cols*cellw,math.ceil(count/cols)*(cellh+24)),'#10203a'); draw=ImageDraw.Draw(sheet)
        for second in range(count):
            data=subprocess.check_output([FF,'-v','error','-ss',str(second),'-i',str(final),'-frames:v','1','-vf',f'scale={cellw}:{cellh}','-f','rawvideo','-pix_fmt','rgb24','-']); im=Image.frombytes('RGB',(cellw,cellh),data); x=(second%cols)*cellw; y=(second//cols)*(cellh+24); sheet.paste(im,(x,y)); draw.text((x+5,y+cellh+3),f'{second}s',fill='white')
        sheet.save(sheetpath,quality=92); result('sheet-1fps',True,f'{count} frames, {sheetpath}, sha256 {hashlib.sha256(sheetpath.read_bytes()).hexdigest()}')
    except (OSError,subprocess.CalledProcessError) as e: result('sheet-1fps',False,str(e))
    report=work/f'checks{suffix}.txt'
    if report.exists(): raise FileExistsError(f'refuse to overwrite: {report}')
    report.write_text('\n'.join(lines)+'\n')
    return int(bool(failures))

if __name__=='__main__': sys.exit(main())
