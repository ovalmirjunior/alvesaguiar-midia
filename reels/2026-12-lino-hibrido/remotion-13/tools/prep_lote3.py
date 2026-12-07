"""FACT: Batch prep, offline; reads the plan tables, never overwrites media.
Usage: python3 -I tools/prep_lote3.py rN [--no-media] [--crop sK=x:y:w:h] [--cover-source-frame N] [--timeline-out PATH]
"""
import argparse, hashlib, json, math, re, shutil, subprocess
from pathlib import Path
from PIL import ImageFont

RM = Path(__file__).resolve().parents[1]
ROOT = RM.parent
FF = '/opt/homebrew/bin/ffmpeg'
FP = '/opt/homebrew/bin/ffprobe'
FD = Path('/Users/valmirjunior/dev/alvesaguiar-midia/reels/kit/assets/fonts/f1')
FPS = 24
FONTS = ['Poppins-Bold.ttf', 'newsreader-latin-500-normal.woff2', 'newsreader-latin-400-italic.woff2', 'hanken-grotesk-latin-400-normal.woff2']

def section(text, n):
    m = re.search(r'^## ' + str(n) + r'\..*?\n(.*?)(?=^## |\Z)', text, re.M | re.S)
    if not m: raise ValueError(f'Missing section {n}')
    return m[1]

def table(text):
    return [[c.strip() for c in ln.strip().strip('|').split('|')] for ln in text.splitlines() if ln.startswith('|') and not ln.startswith('|---')]

def script_rows(text):
    return [r for r in table(section(text, 2)) if re.fullmatch(r'c\d+[njlc]', r[0])]

def width(text, size, font='Poppins-Bold.ttf'):
    return float(ImageFont.truetype(str(FD / font), size).getlength(text))

def new(path):
    if path.exists(): raise FileExistsError(f'refuse to overwrite: {path}')
    return path

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('reel'); ap.add_argument('--no-media', action='store_true')
    ap.add_argument('--crop', action='append', default=[]); ap.add_argument('--cover-source-frame', type=int); ap.add_argument('--timeline-out', type=Path); args = ap.parse_args()
    if not re.fullmatch(r'r[1-9]\d*', args.reel): ap.error('Expected rN')
    rn = args.reel; rd = ROOT / rn; work = rd / 'work'; static = work / 'static'
    timeline_out = new(args.timeline_out if args.timeline_out is not None else RM / 'src' / f'timeline-{rn}.json')
    crops = {}
    for crop in args.crop:
        m = re.fullmatch(r'(s\d+)=(\d+):(\d+):([1-9]\d*):([1-9]\d*)', crop)
        if not m: ap.error('Expected --crop sK=x:y:w:h with nonnegative x/y and positive w/h')
        if m[1] in crops: ap.error(f'Duplicate crop: {m[1]}')
        crops[m[1]] = list(map(int, m.groups()[1:]))
    script = (rd / 'script.md').read_text(); assembly = (rd / 'assembly.md').read_text(); shots = (rd / 'shots.md').read_text()
    tw = json.loads((rd / 'src/talk-words.json').read_text())['clips']
    rows = script_rows(script); expected = ' '.join(r[2] for r in rows).split()
    shotrows = [r for r in table(section(shots, 1)) if re.fullmatch(r's\d+', r[0])]
    assert [r[0] for r in shotrows] == list(tw), 'Shot/word file order differs'
    flat = [(n, cid, who, w, a, b) for n in tw for cid, who, ws in tw[n]['lines'] for w, a, b in ws]
    assert [x[3] for x in flat] == expected, 'Words differ from script section 2'
    for row in rows:
        assert [x[3] for x in flat if x[1] == row[0]] == row[2].split(), row[0]
    segments = []; durations = {}
    for row in shotrows:
        n = row[0]; c = tw[n]; source = Path(c['file']); source = source if source.is_absolute() else rd / source
        probe = json.loads(subprocess.check_output([FP, '-v', 'error', '-show_format', '-of', 'json', str(source)]))
        avail = math.floor(float(probe['format']['duration']) * FPS + 1e-5); durations[n] = avail
        if c.get('reused'):
            i0, i1 = round(float(row[6]) * FPS), round(float(row[7]) * FPS)
            reuse = section(shots, 4)
            m = re.search(r'In [\d.]+ s \(frame (\d+)\), out [\d.]+ s \(frame (\d+)', reuse)
            if m: i0, i1 = map(int, m.groups())
        else:
            i0 = max(0, round((c['speech'][0] - .15) * FPS)); i1 = min(avail, round((c['speech'][1] + .30) * FPS))
        assert i0 / FPS <= c['speech'][0] and i1 / FPS >= c['speech'][1], n
        segments.append(dict(name=n, src=f'{rn}/work/static/{n}.mp4', clip=str(source), kind='talk', reused=bool(c.get('reused')), sourceInFrame=i0, sourceOutFrame=i1, inFrame=0, durFrames=i1-i0))
    byname = {s['name']: s for s in segments}
    for name, crop in crops.items():
        if name not in byname: ap.error(f'Unknown crop segment: {name}')
        byname[name]['crop'] = crop
    # Plan tables supply the text and word ties, including cards across cuts.
    overlaypart = section(assembly, 4)
    has_bubble_table = bool(re.search(r'^### 4\.1 Bubbles\s*$', overlaypart, re.M))
    cardpart = overlaypart.split('### 4.2', 1)[1] if has_bubble_table else overlaypart
    cardrows = [r for r in table(cardpart) if len(r) == 5 and r[0] not in ('card', 'y')]
    def raw_word(tie):
        m = re.search(r'(?:the )?word "([^"]+)" of (c\d+[njlc])', tie)
        if not m: raise ValueError(f'Unsupported word tie: {tie}')
        hits = [x for x in flat if x[1] == m[2] and x[3] == m[1]]
        assert len(hits) == 1, (tie, hits)
        return hits[0]
    for row in cardrows:
        minimum = 2.0 if row[0] == 'send-ask' else (1.2 if 'Each law card needs at least 1.2 s' in assembly or re.search(re.escape(row[0]) + r' needs at least 1\.2 s', assembly) else 0)
        declared = re.findall(r'(?<![\w-])' + re.escape(row[0]) + r' needs at least ([\d.]+) s on screen', assembly)
        minimum = max([minimum] + [float(value) for value in declared])
        if minimum:
            w = raw_word(row[3]); s = byname[w[0]]; need = math.ceil((w[4] + minimum) * FPS - 1e-8)
            if need > s['sourceOutFrame']:
                assert not s['reused'] and need <= durations[s['name']], f'{row[0]} minimum hold exceeds source'
                s['sourceOutFrame'] = need; s['durFrames'] = need - s['sourceInFrame']
    runon = re.search(r'runs on to hold the send-ask card for at least 2\.0 s after the last word', section(assembly, 2))
    if runon:
        last = segments[-1]
        need = math.ceil((flat[-1][5] + 2.0) * FPS)
        probe = json.loads(subprocess.check_output([FP, '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'json', last['clip']]))
        available_frames = int(probe['streams'][0]['nb_read_frames'])
        assert max(last['sourceOutFrame'], need) <= available_frames, 'Send-ask run-on exceeds source frames'
        last['sourceOutFrame'] = max(last['sourceOutFrame'], need)
        last['durFrames'] = last['sourceOutFrame'] - last['sourceInFrame']
    f = 0
    for s in segments:
        s.update(startFrame=f, inS=s['sourceInFrame']/FPS, outS=s['sourceOutFrame']/FPS, startS=f/FPS); f += s['durFrames']; s['endS'] = f/FPS
    endtable = [r for r in table(section(assembly, 4)) if len(r) == 3 and re.fullmatch(r'[\d, ]+', r[0])]
    end_label = next(r[1] for r in endtable if r[0] == '600')
    headline = next(r[1].split(' / ') for r in endtable if r[0].startswith('660,'))
    endstrings = re.search(r'- End card text .*?: (.*)', section(script, 2)).group(1)
    assert f'"{end_label}"' in endstrings and f'"{" ".join(headline)}"' in endstrings, 'End card differs from script'
    end = dict(startFrame=f, durFrames=77, fadeFrames=5, label=end_label, headline=headline)
    end['headlineSize'] = 108
    while max(width(x, end['headlineSize'], 'newsreader-latin-500-normal.woff2') for x in headline) > 750: end['headlineSize'] -= 4
    nf = f + end['durFrames']
    def reel_frame(n, t): return byname[n]['startFrame'] + (t*FPS - byname[n]['sourceInFrame'])
    def wordframe(tie, edge=4):
        x = raw_word(tie); return round(reel_frame(x[0], x[edge]))
    def segend(n): return byname[n]['startFrame'] + byname[n]['durFrames']
    cards = []
    starts = {r[0]: wordframe(r[3]) for r in cardrows}
    for row in cardrows:
        key, big, small, tie, stop = row
        m = re.search(r'\((\d+) px, at y (\d+)\)', small); ss, sy = (int(m[1]), int(m[2])) if m else (34, 408)
        small = re.sub(r' \(\d+ px, at y \d+\)', '', small)
        if re.search(r'end of s\d+', stop): to = segend(re.search(r'end of (s\d+)', stop)[1])
        elif 'after the word' in stop:
            to = wordframe(stop, 5) + round(float(re.search(r'([\d.]+) s after', stop)[1])*FPS)
        else:
            target = re.search(r'(?:the )?start of (?:the )?([\w-]+)', stop)
            if not target or target[1] not in starts: raise ValueError(f'Unsupported end: {stop}')
            to = starts[target[1]]
        bs = 76
        while width(small, ss)+90 > 1000: ss -= 2
        while max(width(big, bs), width(small, ss))+90 > 1000: bs -= 4
        cw = round(max(width(big, bs), width(small, ss))+90, 2)
        cards.append(dict(id=key, big=big, small=small, bigSize=bs, smallSize=ss, smallY=sy, width=cw, box=[(1080-cw)/2,268,(1080+cw)/2,490], tie=tie, startWord=raw_word(tie)[3], **{'from':starts[key], 'to':to}))
    bubblepart = section(assembly, 4).split('### 4.2')[0]
    first = flat[0]
    def make_bubble(label, text, start, stop):
        bw = max(width(text,50), width(label,30))+68
        return dict(label=label, text=text, width=bw, box=[50,268,50+bw,428], **{'from':start,'to':stop})
    if has_bubble_table:
        bubbles = []
        for row in table(bubblepart):
            if len(row) != 5 or row[0] == 'bubble': continue
            _, label, text, tie, stop = row
            m = re.search(r'0\.10 s after the first word of (c\d+[njlc])', tie)
            if m:
                hit = next(x for x in flat if x[1] == m[1])
                start = round(reel_frame(hit[0],hit[4])+.10*FPS)
            else: start = wordframe(tie)
            m = re.search(r'end of (s\d+)', stop)
            if m: to = segend(m[1])
            else:
                m = re.search(r'the start of card ([\w-]+)', stop)
                if not m or m[1] not in starts: raise ValueError(f'Unsupported bubble end: {stop}')
                to = starts[m[1]]
            assert start < to, f'Invalid bubble span: {row[0]}'
            bubbles.append(make_bubble(label, text, start, to))
        assert bubbles, 'Empty bubble table'
    else:
        label, text = re.search(r'Text: label "([^"]+)".*?and "([^"]+)"', bubblepart).groups()
        m = re.search(r'to the start of law card ([\w-]+)', bubblepart)
        if m and m[1] not in starts: raise ValueError(f'Unknown bubble end card: {m[1]}')
        to = starts[m[1]] if m else segend(first[0])
        bubbles = [make_bubble(label, text, round(reel_frame(first[0],first[4])+.10*FPS), to)]
    bubble = bubbles[0]; bw = bubble['width']
    cross = None
    m = re.search(r'cross .*?lands on the word "([^"]+)"(?: of (c\d+[njlc]))?', bubblepart, re.I)
    if m:
        hit = raw_word(f'word "{m[1]}" of {m[2]}') if m[2] else next(x for x in flat if x[1] == first[1] and x[3] == m[1])
        cross = dict(word=m[1], color='#B4532A', box=[50+bw+4-50,268,50+bw+4+50,368], **{'from':round(reel_frame(hit[0],hit[4])), 'to':bubble['to']})
        if re.search(r'(?:cross.*?|It )needs at least 1\.0 s on screen', bubblepart, re.I | re.S):
            assert cross['to'] - cross['from'] >= FPS, 'Cross minimum hold is less than 1.0 s'
    caps = []
    for i,(n,cid,who,w,a,b) in enumerate(flat):
        size = 104
        while width(w,size)+22 > 680: size -= 4
        baseline = 1590 - ImageFont.truetype(str(FD/FONTS[0]),size).getmetrics()[1]
        a0 = reel_frame(n,a)/FPS; b0 = reel_frame(n,b)/FPS; f0 = round((a0-.03)*FPS); f1 = round(max(b0+.08,a0+.20)*FPS)
        if i+1 < len(flat): f1 = min(f1,round(reel_frame(flat[i+1][0],flat[i+1][4])-.03*FPS))
        f1 = min(f1,segend(n)); assert f1 > f0
        bb = ImageFont.truetype(str(FD/FONTS[0]),size).getbbox(w,anchor='ls'); ww=width(w,size)
        caps.append(dict(w=w,spk={'joao':'J','lino':'L','colega':'C'}[who],clip=cid,seg=n,fa=a,fb=b,a=a0,b=b0,size=size,baseline=baseline,box=[540-ww/2-11,baseline+bb[1]-11,540+ww/2+11,baseline+bb[3]+11], **{'from':f0,'to':f1}))
    coverpart = section(assembly,7); coverlines = re.search(r'"([^"]+)" in white and "([^"]+)" in YEL', coverpart).groups()
    cover_size = 112
    while max(width(x,cover_size) for x in coverlines)+100 > 1000: cover_size -= 4
    cover = dict(src=segments[0]['src'],frame=round((first[4]+.6)*FPS)-segments[0]['sourceInFrame'],lines=[[coverlines[0],'#FFFFFF'],[coverlines[1],'#F2C14E']],size=cover_size,plateY=1290,width=max(width(x,cover_size) for x in coverlines)+100)
    if args.cover_source_frame is not None:
        source_frame = args.cover_source_frame; first_segment = segments[0]
        if not first_segment['sourceInFrame'] <= source_frame < first_segment['sourceOutFrame']:
            ap.error('--cover-source-frame is outside the first segment')
        cover['frame'] = source_frame - first_segment['sourceInFrame']
    tl = dict(version='lote-v1',reel=rn,fps=FPS,width=1080,height=1920,durationInFrames=nf,durationS=nf/FPS,segments=segments,end=end,bubble=bubble,bubbles=bubbles,cross=cross,cards=cards,captions=caps,cover=cover,colors={'J':'#F2C14E','L':'#9DB4D6','C':'#F08A5D'},badge={'from':0,'to':f,'box':[60,1556,160,1656]},popsFrames=[b['from'] for b in bubbles]+([cross['from']] if cross else [])+[c['from'] for c in cards]+[f],safeZones={'textY':[260,1700],'iconY':[940,1846],'rightExclusive':886},source={p:hashlib.sha256((rd/p).read_bytes()).hexdigest() for p in ['script.md','shots.md','assembly.md','src/talk-words.json']})
    # Conservative text bounds, including entry rise and glyph descenders.
    tl['end']['boxes'] = [[110,318,860,420],[110,600,860,640]] + [[110,y,110+width(t,end['headlineSize'],'newsreader-latin-500-normal.woff2'),y+end['headlineSize']+24] for t,y in zip(headline,[660,784,908])] + [[110,1120,850,1320],[110,1370,700,1435],[110,1440,600,1480],[110,1510,650,1550]]
    targets = [static / f'{s["name"]}.mp4' for s in segments]+[static/'fonts'/fn for fn in FONTS]
    if not args.no_media:
        for target in targets: new(target)
        (static/'fonts').mkdir(parents=True,exist_ok=True)
        for s in segments:
            # Picture and audio trimmed identically. Sources are on the 24 fps grid.
            crop_filter = ''
            if 'crop' in s:
                x,y,w,h = s['crop']
                # FACT: exact=1 preserves odd source dimensions with subsampled YUV.
                crop_filter = f'crop={w}:{h}:{x}:{y}:exact=1,'
            subprocess.run([FF,'-n','-v','error','-i',s['clip'],'-vf',f'fps=24,trim=start_frame={s["sourceInFrame"]}:end_frame={s["sourceOutFrame"]},setpts=PTS-STARTPTS,{crop_filter}scale=1080:1920:flags=lanczos','-af',f'atrim=start={s["inS"]:.9f}:end={s["outS"]:.9f},asetpts=PTS-STARTPTS','-c:v','libx264','-crf','12','-preset','slow','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','192k','-movflags','+faststart',str(static/f'{s["name"]}.mp4')],check=True)
            print('FACT: scaled',s['name'],s['sourceInFrame'],s['sourceOutFrame'],flush=True)
        for fn in FONTS: shutil.copyfile(FD/fn,static/'fonts'/fn)
    timeline_out.write_text(json.dumps(tl,ensure_ascii=False,indent=1)+'\n')
    print(f'FACT: PREP {rn}: {nf} frames, {nf/FPS:.6f} s, {len(caps)} captions; hook={caps[0]["a"]:.6f} s (nearest source frame to 0.150 s)')

if __name__ == '__main__': main()
