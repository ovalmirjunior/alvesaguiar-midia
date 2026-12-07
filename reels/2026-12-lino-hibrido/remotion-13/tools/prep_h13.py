"""FACT: Offline h13 timeline preparation. All edit timing comes from EDL.json.

Run from build/: python3 -I 2026-12-lino-hibrido/remotion-13/tools/prep_h13.py
Output frame intervals are half-open; EDL overlay 'to' values are inclusive.
"""
import copy
import hashlib
import json
import re
from pathlib import Path
from PIL import ImageFont

RM = Path(__file__).resolve().parents[1]
ROOT = RM.parent
BUILD = ROOT.parent
FD = ROOT / 'r1/work/static/fonts'
# FACT: Manually measured tablet bounds in the two extracted 1080x1920 frames.
TABLETS = {110: [48, 1267, 510, 1427], 187: [250, 1040, 715, 1428]}


def section(text, number):
    return re.split(r'(?m)^## \d+\.', text.split(f'## {number}.', 1)[1], 1)[0]


def script_words(text):
    rows = [line.strip('|').split('|') for line in section(text, 2).splitlines()
            if re.match(r'^\| c\d+[a-z] \|', line)]
    return ' '.join(row[2].strip() for row in rows).split()


def font(size, name='Poppins-Bold.ttf'):
    return ImageFont.truetype(str(FD / name), size)


def width(text, size, name='Poppins-Bold.ttf'):
    return float(font(size, name).getlength(text))


def box(text, size, x, y, name='Poppins-Bold.ttf', center=False):
    f = font(size, name)
    a, b, c, d = f.getbbox(text)
    left = x - width(text, size, name) / 2 if center else x
    return [left + a, y + b, left + c, y + d]


def main():
    edl = json.loads((BUILD / 'EDL.json').read_text())
    tw = json.loads((ROOT / 'r1/src/talk-words.json').read_text())['clips']
    assembly = (ROOT / 'assembly.md').read_text()
    fps = edl['fps']
    flat = [(n, cid, who, w, a, b) for n, clip in tw.items()
            for cid, who, words in clip['lines'] for w, a, b in words]
    assert [x[3] for x in flat] == script_words((ROOT / 'script.md').read_text())
    assert len(flat) == 28
    segments = []
    cursor = 0
    for p in edl['picture']:
        assert p['start'] == cursor, f'EDL gap/overlap: {p}'
        s = dict(name=p['name'], kind=p['src'], startFrame=p['start'], durFrames=p['dur'], people=p['people'])
        if p['src'] != 'endcard':
            assert p['srcOut'] - p['srcIn'] == p['dur'], f'EDL source duration: {p}'
            s.update(src=f"r1/work/static/{p['src']}.mp4", sourceInFrame=p['srcIn'], sourceOutFrame=p['srcOut'])
        for key in ('zoomIn', 'zoomOut'):
            if key not in p:
                continue
            z = copy.deepcopy(p[key])
            origin = z.pop('origin')
            if isinstance(origin, str):
                frame = int(re.search(r'frame (\d+)', origin)[1])
                x0, y0, x1, y1 = TABLETS[frame]
                origin = [(x0 + x1) / 2, (y0 + y1) / 2]
                z['measuredSourceFrame'] = frame
                z['measuredTabletBox'] = TABLETS[frame]
            z.update(originX=origin[0], originY=origin[1])
            if key == 'zoomOut':
                z['from'] -= p['start']
                z['to'] -= p['start']
                assert 0 <= z['from'] < z['to'] < p['dur'], f'EDL zoom interval: {p}'
            else:
                assert 1 < z['frames'] <= p['dur']
            s[key] = z
        segments.append(s)
        cursor += p['dur']
    assert cursor == edl['durationInFrames'] == 565
    ov = edl['overlays']
    cards = []
    for key, c in [('hook', ov['hook'])] + [(c['id'], c) for c in ov['cards']] + [('ask', ov['ask'])]:
        out = dict(id=key, big=c.get('big', ''), small=c.get('small', ''), bigSize=76,
                   smallSize=34, smallY=408, **{'from': c['from'], 'to': c['to'] + 1})
        if 'lines' in c:
            bounds = c.get('box', [60, 268, 1020, 530])
            x0, y0, x1, y1 = bounds
            size = c.get('size', 64)
            if key == 'C':
                lines = [(text, '#F2C14E', size, y) for text, y in zip(c['lines'], [276, 352])]
                lines.append((c['small'], '#F2F4F7', 34, 446))
            else:
                ys = [284, 400] if key == 'hook' else [288, 396]
                lines = [(text, color, size, y) for (text, color), y in zip(c['lines'], ys)]
            assert all(width(t, sz) <= x1 - x0 for t, _, sz, _ in lines)
            out.update(x=x0, top=y0, width=x1-x0, height=y1-y0, lines=lines,
                       box=[x0, y0, x1, y1+12], noEnter=c.get('noEnter', False),
                       textBoxes=[box(t, sz, (x0+x1)/2, y, center=True) for t, _, sz, y in lines])
        else:
            if key == 'D':
                out['bigSize'] = 64
            while max(width(c['big'], out['bigSize']), width(c['small'], out['smallSize'])) + 90 > 1000:
                out['bigSize'] -= 4
                assert out['bigSize'] >= 34
            cw = round(max(width(c['big'], out['bigSize']), width(c['small'], 34)) + 90, 2)
            out.update(width=cw, box=[(1080-cw)/2, 268, (1080+cw)/2, 490],
                       textBoxes=[box(c['big'], out['bigSize'], 540, 290, center=True),
                                  box(c['small'], 34, 540, 408, center=True)])
        cards.append(out)
    captions = []
    # FACT: Derive the two caption offsets from the continuous EDL voice pieces.
    offsets = {}
    for a in edl['audio']:
        n = Path(a['clip']).stem
        if (a['fileOut'] / fps) > tw[n]['speech'][0] and (a['fileIn'] / fps) < tw[n]['speech'][1]:
            offset = a['start'] - a['fileIn']
            assert n not in offsets or offsets[n] == offset
            offsets[n] = offset
    for i, (n, cid, who, w, a, b) in enumerate(flat):
        start = a * fps + offsets[n]
        stop = b * fps + offsets[n]
        f0 = round(start - .03 * fps)
        f1 = round(max(stop + .08 * fps, start + .20 * fps))
        if i + 1 < len(flat):
            nn, _, _, _, aa, _ = flat[i+1]
            f1 = min(f1, round(aa * fps + offsets[nn] - .03 * fps))
        audio = next(x for x in edl['audio'] if Path(x['clip']).stem == n
                     and x['fileIn']/fps <= a < b <= x['fileOut']/fps)
        f0 = max(f0, audio['start'])
        f1 = min(f1, audio['start'] + audio['fileOut'] - audio['fileIn'])
        assert f0 < f1
        size = 104
        while width(w, size) + 22 > 680:
            size -= 4
        baseline = 1553
        bb = font(size).getbbox(w, anchor='ls')
        ww = width(w, size)
        captions.append(dict(w=w, spk={'joao':'J', 'lino':'L'}[who], clip=cid, seg=n,
                             fa=a, fb=b, a=start/fps, b=stop/fps, size=size, baseline=baseline,
                             box=[540-ww/2-11, baseline+bb[1]-11, 540+ww/2+11, baseline+bb[3]+11],
                             **{'from':f0, 'to':f1}))
    endrows = [line.strip('|').split('|') for line in assembly.split('### 4.6', 1)[1].split('## 5.', 1)[0].splitlines() if line.startswith('| ')]
    endtext = {r[0].strip():r[1].strip() for r in endrows}
    headline = endtext['660, 784, 908'].split(' / ')
    size = 108
    # FACT: Conservative Poppins widths also bound the Newsreader rendering.
    while max(width(t, size) for t in headline) > 750:
        size -= 4
    endsegment = segments[-1]
    end = dict(startFrame=endsegment['startFrame'], durFrames=endsegment['durFrames'], fadeFrames=5,
               label=endtext['600'], headline=headline, headlineSize=size)
    end['boxes'] = [[110,318,860,420], [110,600,860,640]] + [box(t, size, 110, y, 'newsreader-latin-500-normal.woff2') for t,y in zip(headline,[660,784,908])] + [[110,1120,850,1320],[110,1370,700,1435],[110,1440,600,1480],[110,1510,650,1550]]
    end['poppinsHeadlineBoxes'] = [box(t, size, 110, y) for t,y in zip(headline,[660,784,908])]
    assert end['startFrame'] == ov['endcard']['from'] and end['startFrame'] + end['durFrames'] == ov['endcard']['to'] + 1
    coverlines = [[ov['hook']['lines'][0][0], '#F2F4F7'], [ov['hook']['lines'][1][0], '#F2C14E']]
    cover = dict(src='r1/work/static/s1.mp4', frame=36, lines=coverlines, size=108, plateY=1290,
                 width=round(max(width(t,108) for t,_ in coverlines)+100,2))
    cover['box'] = [(1080-cover['width'])/2,1290,(1080+cover['width'])/2,1610]
    cover['textBoxes'] = [box(t,108,540,1310+i*136,center=True) for i,(t,_) in enumerate(coverlines)]
    tl = dict(id='h13', reel='r1', fps=fps, width=1080, height=1920, durationInFrames=cursor,
              durationS=cursor/fps, segments=segments, audio=edl['audio'], sound=edl['sound'], cards=cards,
              end=end, captions=captions, cover=cover, colors={'J':'#F2C14E','L':'#9DB4D6'},
              bubbles=[], cross=None, badge={'from':ov['badge']['from'],'to':ov['badge']['to']+1,'box':[60,1556,160,1656]},
              popsFrames=[c['from'] for c in ov['cards']]+[ov['ask']['from'],ov['endcard']['from']],
              safeZones={'textY':[260,1700],'iconY':[940,1846],'rightExclusive':886},
              source={str(p.relative_to(BUILD)):hashlib.sha256(p.read_bytes()).hexdigest() for p in
                      [BUILD/'EDL.json', ROOT/'r1/src/talk-words.json', ROOT/'script.md', ROOT/'assembly.md']})
    for suffix, identity in [('', 'h13'), ('-v2', 'h13b')]:
        variant = copy.deepcopy(tl)
        variant['id'] = identity
        if suffix:
            for seg in variant['segments']:
                if seg['kind'] == 's2':
                    seg['src'] = 'r1/work/static/s2c.mp4'
        target = RM/'src'/f'timeline-r1{suffix}.json'
        with target.open('x') as output:
            output.write(json.dumps(variant, ensure_ascii=False, indent=2)+'\n')
        print(f'FACT: PREP {target}: id={identity}, durationInFrames={cursor}, captions={len(captions)}')
    for f, bounds in TABLETS.items():
        print(f'FACT: tablet source frame {f}: bounds={bounds}, centre={[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2]}')


if __name__ == '__main__':
    main()
